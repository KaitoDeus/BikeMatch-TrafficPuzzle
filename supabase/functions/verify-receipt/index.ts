// Supabase Edge Function: verify-receipt
// Verifies IAP receipts server-side against Google Play Developer API v3,
// Apple App Store Server API v1, or Stripe API before granting entitlements.
// Fails closed (HTTP 501) unless provider credentials are configured
// or ALLOW_MOCK_RECEIPTS=true is explicitly set for local development.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

interface VerifyReceiptPayload {
  platform: 'android' | 'ios' | 'web_stripe';
  productId: string;
  transactionToken: string;
}

const PRODUCT_GRANTS: Record<string, { coins?: number; noAds?: boolean; tourPass?: boolean }> = {
  'com.bikematch.coins_small': { coins: 1000 },
  'com.bikematch.coins_medium': { coins: 2800 },
  'com.bikematch.coins_large': { coins: 6500 },
  'com.bikematch.no_ads': { noAds: true, coins: 300 },
  'com.bikematch.tour_pass': { tourPass: true, coins: 1200 },
};

const ALLOWED_ORIGINS = new Set([
  'https://bikematch-trafficpuzzle.vercel.app',
  'https://kaitodeus.github.io',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
]);

function corsHeadersFor(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin') ?? '';
  return {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.has(origin)
      ? origin
      : 'https://bikematch-trafficpuzzle.vercel.app',
    Vary: 'Origin',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
}

function jsonResponse(body: unknown, status = 200, req?: Request): Response {
  const headers = req
    ? corsHeadersFor(req)
    : { 'Access-Control-Allow-Origin': 'https://bikematch-trafficpuzzle.vercel.app' };
  return Response.json(body, { status, headers });
}

function isProviderConfigured(platform: VerifyReceiptPayload['platform']): boolean {
  if (platform === 'android') {
    return Boolean(
      Deno.env.get('GOOGLE_PLAY_ACCESS_TOKEN') || Deno.env.get('GOOGLE_PLAY_SERVICE_ACCOUNT')
    );
  }
  if (platform === 'ios') {
    return Boolean(
      Deno.env.get('ASC_KEY_ID') &&
        Deno.env.get('ASC_ISSUER_ID') &&
        Deno.env.get('ASC_PRIVATE_KEY')
    );
  }
  if (platform === 'web_stripe') {
    return Boolean(Deno.env.get('STRIPE_SECRET_KEY'));
  }
  return false;
}

function base64UrlEncode(input: Uint8Array | string): string {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const clean = pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const raw = atob(clean);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out.buffer;
}

async function signJwt(
  header: Record<string, string>,
  payload: Record<string, unknown>,
  pem: string,
  algo: 'RSASSA-PKCS1-v1_5' | 'ECDSA'
): Promise<string> {
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToArrayBuffer(pem),
    algo === 'RSASSA-PKCS1-v1_5'
      ? { name: algo, hash: 'SHA-256' }
      : { name: algo, namedCurve: 'P-256' },
    false,
    ['sign']
  );
  const signingInput = `${base64UrlEncode(JSON.stringify(header))}.${base64UrlEncode(JSON.stringify(payload))}`;
  const sig = await crypto.subtle.sign(
    algo === 'RSASSA-PKCS1-v1_5' ? algo : { name: algo, hash: 'SHA-256' },
    key,
    new TextEncoder().encode(signingInput)
  );
  return `${signingInput}.${base64UrlEncode(new Uint8Array(sig))}`;
}

async function verifyStripeReceipt(
  productId: string,
  token: string
): Promise<{ valid: boolean; reason?: string }> {
  const secretKey = Deno.env.get('STRIPE_SECRET_KEY') ?? '';
  const isCheckout = token.startsWith('cs_');
  const isIntent = token.startsWith('pi_');
  if (!isCheckout && !isIntent) {
    return { valid: false, reason: 'Malformed Stripe transaction token' };
  }
  const url = isCheckout
    ? `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(token)}`
    : `https://api.stripe.com/v1/payment_intents/${encodeURIComponent(token)}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${secretKey}` },
  });
  if (!res.ok) return { valid: false, reason: `Stripe API returned ${res.status}` };
  const data = (await res.json()) as {
    status?: string;
    payment_status?: string;
    metadata?: Record<string, string>;
  };
  const paid = isCheckout ? data.payment_status === 'paid' : data.status === 'succeeded';
  if (!paid) return { valid: false, reason: 'Stripe payment not settled' };
  if (data.metadata?.product_id && data.metadata.product_id !== productId) {
    return { valid: false, reason: 'Stripe product mismatch' };
  }
  return { valid: true };
}

async function getGooglePlayAccessToken(): Promise<string | null> {
  const direct = Deno.env.get('GOOGLE_PLAY_ACCESS_TOKEN');
  if (direct) return direct;
  const rawJson = Deno.env.get('GOOGLE_PLAY_SERVICE_ACCOUNT');
  if (!rawJson) return null;
  const sa = JSON.parse(rawJson) as { client_email: string; private_key: string; token_uri?: string };
  const now = Math.floor(Date.now() / 1000);
  const assertion = await signJwt(
    { alg: 'RS256', typ: 'JWT' },
    {
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/androidpublisher',
      aud: sa.token_uri ?? 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    },
    sa.private_key,
    'RSASSA-PKCS1-v1_5'
  );
  const res = await fetch(sa.token_uri ?? 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });
  if (!res.ok) return null;
  const out = (await res.json()) as { access_token?: string };
  return out.access_token ?? null;
}

async function verifyGooglePlayReceipt(
  productId: string,
  purchaseToken: string
): Promise<{ valid: boolean; reason?: string }> {
  const packageName = Deno.env.get('ANDROID_PACKAGE_NAME') ?? 'com.bikematch.trafficpuzzle';
  const accessToken = await getGooglePlayAccessToken();
  if (!accessToken) return { valid: false, reason: 'Google Play OAuth token unavailable' };
  const url =
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/` +
    `${encodeURIComponent(packageName)}/purchases/products/${encodeURIComponent(productId)}` +
    `/tokens/${encodeURIComponent(purchaseToken)}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (!res.ok) return { valid: false, reason: `Google Play API returned ${res.status}` };
  const data = (await res.json()) as { purchaseState?: number };
  // purchaseState: 0 = Purchased, 1 = Canceled, 2 = Pending
  return data.purchaseState === 0
    ? { valid: true }
    : { valid: false, reason: `Invalid purchaseState=${data.purchaseState}` };
}

async function verifyAppleReceipt(
  productId: string,
  transactionId: string
): Promise<{ valid: boolean; reason?: string }> {
  const keyId = Deno.env.get('ASC_KEY_ID') ?? '';
  const issuerId = Deno.env.get('ASC_ISSUER_ID') ?? '';
  const privateKey = (Deno.env.get('ASC_PRIVATE_KEY') ?? '').replace(/\\n/g, '\n');
  const bundleId = Deno.env.get('APPLE_BUNDLE_ID') ?? 'com.bikematch.trafficpuzzle';
  const isSandbox = Deno.env.get('APPLE_SANDBOX') === 'true';
  const now = Math.floor(Date.now() / 1000);
  const jwt = await signJwt(
    { alg: 'ES256', kid: keyId, typ: 'JWT' },
    { iss: issuerId, iat: now, exp: now + 300, aud: 'appstoreconnect-v1', bid: bundleId },
    privateKey,
    'ECDSA'
  );
  const host = isSandbox
    ? 'https://api.storekit-sandbox.itunes.apple.com'
    : 'https://api.storekit.itunes.apple.com';
  const res = await fetch(`${host}/inApps/v1/transactions/${encodeURIComponent(transactionId)}`, {
    headers: { Authorization: `Bearer ${jwt}` },
  });
  if (!res.ok) return { valid: false, reason: `App Store API returned ${res.status}` };
  const body = (await res.json()) as { signedTransactionInfo?: string };
  if (!body.signedTransactionInfo) return { valid: false, reason: 'Missing signedTransactionInfo' };
  const parts = body.signedTransactionInfo.split('.');
  if (parts.length !== 3) return { valid: false, reason: 'Malformed JWS payload' };
  const info = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'))) as {
    productId?: string;
    bundleId?: string;
    revocationDate?: number;
  };
  if (info.bundleId !== bundleId || info.productId !== productId) {
    return { valid: false, reason: 'Apple product/bundle mismatch' };
  }
  if (info.revocationDate) {
    return { valid: false, reason: 'Apple transaction revoked' };
  }
  return { valid: true };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeadersFor(req) });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const authHeader = req.headers.get('Authorization') ?? '';
    if (!authHeader.startsWith('Bearer ')) {
      return jsonResponse({ error: 'Unauthorized' }, 401);
    }

    // 1. Auth client strictly scoped to caller JWT
    const authClient = createClient(supabaseUrl, anonKey || serviceRoleKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: authErr } = await authClient.auth.getUser();
    if (authErr || !userData?.user) {
      return jsonResponse({ error: 'Unauthorized' }, 401);
    }

    const body = (await req.json()) as VerifyReceiptPayload;
    const grant = PRODUCT_GRANTS[body.productId];
    if (!grant || !body.transactionToken || !body.platform) {
      return jsonResponse({ error: 'Unknown product or missing token' }, 400);
    }

    const allowMock = Deno.env.get('ALLOW_MOCK_RECEIPTS') === 'true';
    const providerReady = isProviderConfigured(body.platform);

    if (!allowMock && !providerReady) {
      return jsonResponse(
        { error: 'Receipt verification provider not configured', verified: false },
        501
      );
    }

    let isVerified = allowMock;
    if (!allowMock && providerReady) {
      const check =
        body.platform === 'web_stripe'
          ? await verifyStripeReceipt(body.productId, body.transactionToken)
          : body.platform === 'android'
            ? await verifyGooglePlayReceipt(body.productId, body.transactionToken)
            : await verifyAppleReceipt(body.productId, body.transactionToken);
      if (!check.valid) {
        return jsonResponse({ error: check.reason ?? 'Receipt rejected', verified: false }, 402);
      }
      isVerified = true;
    }

    // 2. Admin client: pure service-role client (no user Authorization override)
    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    const { error: insertErr } = await adminClient.from('iap_receipts').insert({
      user_id: userData.user.id,
      platform: body.platform,
      product_id: body.productId,
      transaction_token: body.transactionToken,
      verified: isVerified,
    });

    if (insertErr) {
      return jsonResponse({ error: 'Duplicate or invalid receipt' }, 409);
    }

    if (grant.coins) {
      await adminClient.from('transactions').insert({
        user_id: userData.user.id,
        kind: 'iap',
        coin_delta: grant.coins,
        metadata: { productId: body.productId, platform: body.platform, mock: allowMock },
      });
    }

    return jsonResponse({ verified: isVerified, grant });
  } catch (err) {
    console.error('verify-receipt error:', err instanceof Error ? err.message : err);
    return jsonResponse({ error: 'Internal server error' }, 500, req);
  }
});

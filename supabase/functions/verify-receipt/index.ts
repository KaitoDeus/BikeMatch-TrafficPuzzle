// Supabase Edge Function: verify-receipt
// Verifies IAP receipts (Google Play / Apple StoreKit / Web Stripe) before granting entitlements.
// Fails closed (HTTP 501) unless provider verification credentials are configured
// or ALLOW_MOCK_RECEIPTS=true is explicitly enabled for local development.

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

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: CORS_HEADERS });
}

function isProviderConfigured(platform: VerifyReceiptPayload['platform']): boolean {
  if (platform === 'android') return Boolean(Deno.env.get('GOOGLE_PLAY_SERVICE_ACCOUNT'));
  if (platform === 'ios') return Boolean(Deno.env.get('APPLE_SHARED_SECRET') || Deno.env.get('ASC_KEY'));
  if (platform === 'web_stripe') return Boolean(Deno.env.get('STRIPE_SECRET_KEY'));
  return false;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const authHeader = req.headers.get('Authorization') ?? '';
    if (!authHeader.startsWith('Bearer ')) {
      return jsonResponse({ error: 'Unauthorized' }, 401);
    }

    // 1. Auth client scoped strictly to caller JWT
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

    // Fail closed until real store/Stripe server-side verification is wired and configured
    if (!allowMock && !providerReady) {
      return jsonResponse(
        { error: 'Receipt verification provider not configured', verified: false },
        501
      );
    }

    if (!allowMock && providerReady) {
      // Real provider verification endpoints must be invoked here once store keys are provisioned.
      return jsonResponse(
        { error: 'Live receipt verifier adapter pending provider activation', verified: false },
        501
      );
    }

    // 2. Admin client: pure service-role client (no user Authorization header override!)
    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    const { error: insertErr } = await adminClient.from('iap_receipts').insert({
      user_id: userData.user.id,
      platform: body.platform,
      product_id: body.productId,
      transaction_token: body.transactionToken,
      verified: allowMock,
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

    return jsonResponse({ verified: allowMock, grant });
  } catch (err) {
    return jsonResponse({ error: String(err) }, 500);
  }
});

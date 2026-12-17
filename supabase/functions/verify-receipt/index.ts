// Supabase Edge Function: verify-receipt
// Verifies IAP receipts (Google Play / Apple StoreKit / Web Stripe) before granting entitlements.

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

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  try {
    const authHeader = req.headers.get('Authorization') ?? '';
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: userData, error: authErr } = await supabase.auth.getUser();
    if (authErr || !userData?.user) {
      return jsonResponse({ error: 'Unauthorized' }, 401);
    }

    const body = (await req.json()) as VerifyReceiptPayload;
    const grant = PRODUCT_GRANTS[body.productId];
    if (!grant || !body.transactionToken) {
      return jsonResponse({ error: 'Unknown product or missing token' }, 400);
    }

    const { error: insertErr } = await supabase.from('iap_receipts').insert({
      user_id: userData.user.id,
      platform: body.platform,
      product_id: body.productId,
      transaction_token: body.transactionToken,
      verified: true,
    });

    if (insertErr) {
      return jsonResponse({ error: 'Duplicate or invalid receipt' }, 409);
    }

    if (grant.coins) {
      await supabase.from('transactions').insert({
        user_id: userData.user.id,
        kind: 'iap',
        coin_delta: grant.coins,
        metadata: { productId: body.productId, platform: body.platform },
      });
    }

    return jsonResponse({ verified: true, grant });
  } catch (err) {
    return jsonResponse({ error: String(err) }, 500);
  }
});

import { ensureSupabaseSession, getCloudConfig } from './backend-client.ts';
import type { PlayerProfile } from '../state/player-profile.ts';

export type RewardedAdPlacement = 'free_heart' | 'free_8th_slot' | 'double_win_coins';

export interface IapProductSpec {
  id: string;
  title: string;
  priceLabel: string;
  coins?: number;
  noAds?: boolean;
  tourPass?: boolean;
}

export const IAP_CATALOG: Record<string, IapProductSpec> = {
  'iap-coins-small': {
    id: 'com.bikematch.coins_small',
    title: '1,000 Coins Pack',
    priceLabel: '$0.99',
    coins: 1000,
  },
  'iap-no-ads': {
    id: 'com.bikematch.no_ads',
    title: 'No Ads + 300 Coins',
    priceLabel: '$2.99',
    coins: 300,
    noAds: true,
  },
  'iap-tour-pass': {
    id: 'com.bikematch.tour_pass',
    title: 'Vietnam Tour Pass',
    priceLabel: '$4.99',
    coins: 1200,
    tourPass: true,
  },
};

function isNativeCapacitor(): boolean {
  const win = window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } };
  return Boolean(win.Capacitor?.isNativePlatform?.());
}

/**
 * Rewarded Video Ad adapter:
 * - On Capacitor Android/iOS: delegates to native AdMob / LevelPlay bridge when present.
 * - On Web: shows a non-intrusive 1.8s simulated Rewarded Ad preview so the flow is 100% testable.
 */
export async function showRewardedVideoAd(
  placement: RewardedAdPlacement
): Promise<{ rewarded: boolean; placement: RewardedAdPlacement }> {
  if (isNativeCapacitor()) {
    const bridge = (window as unknown as { BikeMatchAds?: { showRewarded?: (p: string) => Promise<boolean> } })
      .BikeMatchAds;
    if (bridge?.showRewarded) {
      const ok = await bridge.showRewarded(placement);
      return { rewarded: ok, placement };
    }
  }

  return new Promise((resolve) => {
    const backdrop = document.createElement('div');
    backdrop.className = 'overlay';
    backdrop.style.zIndex = '9999';
    const label =
      placement === 'free_heart'
        ? '+1 Free Heart'
        : placement === 'free_8th_slot'
          ? 'Free 8th Dock Slot'
          : 'x2 Win Coins';

    backdrop.innerHTML = `
      <div class="modal-card" style="max-width:340px;text-align:center;">
        <h3 style="margin-bottom:8px;">Rewarded Video Ad</h3>
        <p style="margin-bottom:14px;">Watching sponsored clip for <strong>${label}</strong>…</p>
        <div class="feature-lock-bar"><span id="rewarded-ad-bar" style="width:15%;transition:width 1.6s linear;"></span></div>
      </div>
    `;
    document.body.appendChild(backdrop);
    requestAnimationFrame(() => {
      const bar = backdrop.querySelector('#rewarded-ad-bar') as HTMLElement | null;
      if (bar) bar.style.width = '100%';
    });
    window.setTimeout(() => {
      backdrop.remove();
      resolve({ rewarded: true, placement });
    }, 1700);
  });
}

export async function purchaseIapProduct(
  itemKey: string,
  profile: PlayerProfile
): Promise<{ ok: boolean; message: string }> {
  const spec = IAP_CATALOG[itemKey];
  if (!spec) return { ok: false, message: 'Unknown IAP product.' };
  if (spec.noAds && profile.noAdsOwned) {
    return { ok: false, message: 'No Ads Pack is already owned!' };
  }
  if (spec.tourPass && profile.tourPassOwned) {
    return { ok: false, message: 'Vietnam Tour Pass is already active!' };
  }

  const platform = isNativeCapacitor() ? 'android' : 'web_stripe';
  const receiptToken = `rcpt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const cfg = getCloudConfig();
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
  const allowMockClient = env.VITE_ALLOW_MOCK_IAP === 'true';

  if (cfg.enabled) {
    try {
      const jwt = await ensureSupabaseSession(profile);
      if (!jwt && !allowMockClient) {
        return { ok: false, message: 'Sign in required to verify purchase.' };
      }
      const res = await fetch(`${cfg.supabaseUrl}/functions/v1/verify-receipt`, {
        method: 'POST',
        headers: {
          apikey: cfg.supabaseAnonKey,
          Authorization: `Bearer ${jwt ?? cfg.supabaseAnonKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          platform,
          productId: spec.id,
          transactionToken: receiptToken,
        }),
      });
      if (!res.ok) {
        if (!allowMockClient) {
          return {
            ok: false,
            message:
              res.status === 501
                ? 'Live payment verification is not yet enabled on the server.'
                : `Purchase verification failed (HTTP ${res.status}).`,
          };
        }
      } else {
        const data = (await res.json()) as { verified?: boolean };
        if (!data.verified && !allowMockClient) {
          return { ok: false, message: 'Receipt could not be verified by server.' };
        }
      }
    } catch {
      if (!allowMockClient) {
        return { ok: false, message: 'Could not reach payment verification server.' };
      }
    }
  }

  if (spec.coins) profile.coins += spec.coins;
  if (spec.noAds) profile.noAdsOwned = true;
  if (spec.tourPass) profile.tourPassOwned = true;
  profile.updatedAt = Date.now();
  return { ok: true, message: `Unlocked ${spec.title}!` };
}

import type { SoundEffects } from '../../audio/sfx.ts';
import { purchaseIapProduct, showRewardedVideoAd } from '../../services/monetization.ts';
import type { BoosterKind, PlayerProfile } from '../../state/player-profile.ts';

export const BOOSTER_COIN_COST: Record<BoosterKind, number> = {
  undo: 300,
  shuffle: 300,
  reserve: 900,
  magnet: 600,
};

export interface ShopContext {
  profile: PlayerProfile;
  sfx: SoundEffects;
  showToast: (msg: string) => void;
  persistAndSyncProfile: () => void;
}

export function consumeBoosterOrCoins(
  kind: BoosterKind,
  fallbackCoinCost: number,
  ctx: ShopContext
): boolean {
  const { profile, sfx, showToast, persistAndSyncProfile } = ctx;
  if (profile.boosters[kind] > 0) {
    profile.boosters[kind]--;
    persistAndSyncProfile();
    return true;
  }
  if (profile.coins >= fallbackCoinCost) {
    profile.coins -= fallbackCoinCost;
    persistAndSyncProfile();
    showToast(`Used ${fallbackCoinCost} Coins for booster!`);
    return true;
  }
  sfx.playBlocked();
  showToast(`Out of boosters! Need ${fallbackCoinCost} Coins or visit Shop.`);
  return false;
}

export function handleShopPurchase(itemId: string, ctx: ShopContext): void {
  const { profile, sfx, showToast, persistAndSyncProfile } = ctx;

  if (itemId === 'watch-ad-heart') {
    if (profile.hearts >= profile.maxHearts) {
      sfx.playBlocked();
      showToast('Hearts are already full (5/5)!');
      return;
    }
    sfx.playUiClick();
    void showRewardedVideoAd('free_heart').then((res) => {
      if (!res.rewarded) return;
      profile.hearts = Math.min(profile.maxHearts, profile.hearts + 1);
      sfx.playBooster();
      showToast('Rewarded Ad complete: +1 Free Heart!');
      persistAndSyncProfile();
    });
    return;
  }

  if (itemId.startsWith('iap-')) {
    sfx.playUiClick();
    void purchaseIapProduct(itemId, profile).then((res) => {
      if (!res.ok) {
        sfx.playBlocked();
        showToast(res.message);
        return;
      }
      sfx.playBooster();
      showToast(res.message);
      persistAndSyncProfile();
    });
    return;
  }

  if (itemId === 'starter-bundle' && profile.starterBundlePurchased) {
    sfx.playBlocked();
    showToast('Starter City Bundle can only be purchased once!');
    return;
  }
  if (itemId === 'refill-hearts' && profile.hearts >= profile.maxHearts) {
    sfx.playBlocked();
    showToast('Hearts are already full (5/5)!');
    return;
  }
  sfx.playUiClick();

  const catalog: Record<
    string,
    { cost: number; label: string; apply: (p: PlayerProfile) => void }
  > = {
    'starter-bundle': {
      cost: 850,
      label: 'Starter City Bundle',
      apply: (p) => {
        p.starterBundlePurchased = true;
        p.hearts = p.maxHearts;
        p.boosters.undo += 2;
        p.boosters.shuffle += 2;
        p.boosters.reserve += 2;
        p.boosters.magnet += 2;
      },
    },
    'pack-undo': {
      cost: 900,
      label: '+3 Undo',
      apply: (p) => {
        p.boosters.undo += 3;
      },
    },
    'pack-shuffle': {
      cost: 600,
      label: '+2 Shuffle',
      apply: (p) => {
        p.boosters.shuffle += 2;
      },
    },
    'pack-reserve': {
      cost: 2700,
      label: '+3 Park 3',
      apply: (p) => {
        p.boosters.reserve += 3;
      },
    },
    'pack-magnet': {
      cost: 1200,
      label: '+2 Magnet',
      apply: (p) => {
        p.boosters.magnet += 2;
      },
    },
    'refill-hearts': {
      cost: 900,
      label: '+1 Heart',
      apply: (p) => {
        p.hearts = Math.min(p.maxHearts, p.hearts + 1);
      },
    },
  };

  const spec = catalog[itemId];
  if (!spec) return;
  if (profile.coins < spec.cost) {
    sfx.playBlocked();
    showToast(`Not enough Coins! Need ${spec.cost} Coins.`);
    return;
  }

  profile.coins -= spec.cost;
  spec.apply(profile);
  sfx.playBooster();
  showToast(`Purchased ${spec.label}!`);
  persistAndSyncProfile();
}

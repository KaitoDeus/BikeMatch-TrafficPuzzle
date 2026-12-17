import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

// Minimal localStorage + window mocks for Node.js headless testing
const store = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => void store.clear(),
  },
  configurable: true,
});

Object.defineProperty(globalThis, 'window', {
  value: {
    open: () => null,
  },
  configurable: true,
});

import {
  ensureSupabaseSession,
  fetchClansFromDatabase,
  fetchGlobalLeaderboard,
  linkAccountProvider,
  resolveProfileConflict,
  syncProfileToCloud,
  verifyLevelWinWithServer,
} from '../../src/services/backend-client.ts';
import { purchaseIapProduct } from '../../src/services/monetization.ts';
import { loadProfile, type PlayerProfile } from '../../src/state/player-profile.ts';

function makeProfile(overrides: Partial<PlayerProfile> = {}): PlayerProfile {
  return {
    ...loadProfile(),
    ...overrides,
  };
}

describe('Backend Client & Monetization', () => {
  beforeEach(() => {
    store.clear();
  });

  it('resolveProfileConflict prefers higher clearedFiles count, then newer updatedAt', () => {
    const local = makeProfile({ clearedFiles: ['level-1.json'], updatedAt: 2000 });
    const remoteMore = makeProfile({
      clearedFiles: ['level-1.json', 'level-2.json'],
      updatedAt: 1000,
    });
    assert.equal(resolveProfileConflict(local, remoteMore).source, 'remote');

    const remoteTieNewer = makeProfile({ clearedFiles: ['level-1.json'], updatedAt: 3000 });
    assert.equal(resolveProfileConflict(local, remoteTieNewer).source, 'remote');

    const remoteTieOlder = makeProfile({ clearedFiles: ['level-1.json'], updatedAt: 1500 });
    assert.equal(resolveProfileConflict(local, remoteTieOlder).source, 'local');
  });

  it('syncProfileToCloud falls back to local cloud mirror when Supabase env is unset', async () => {
    const profile = makeProfile({ playerName: 'Tester', coins: 600 });
    const result = await syncProfileToCloud(profile);
    assert.equal(result.status, 'synced_local');
    assert.ok(store.get('bike_match_cloud_save_mirror_v1'));
    assert.ok(profile.lastSyncedAt !== null);
  });

  it('verifyLevelWinWithServer validates positive moves locally when offline', async () => {
    const ok = await verifyLevelWinWithServer({
      levelFile: 'level-1.json',
      levelIndex: 0,
      moves: 9,
      durationSec: 27,
      firstTry: true,
    });
    assert.equal(ok.verified, true);
    assert.equal(ok.source, 'local');

    const bad = await verifyLevelWinWithServer({
      levelFile: 'level-1.json',
      levelIndex: 0,
      moves: 0,
      durationSec: 1,
      firstTry: true,
    });
    assert.equal(bad.verified, false);
  });

  it('ensureSupabaseSession returns null cleanly when cloud config is not enabled', async () => {
    const profile = makeProfile();
    const token = await ensureSupabaseSession(profile);
    assert.equal(token, null);
  });

  it('purchaseIapProduct grants entitlements once and blocks duplicate No Ads / Tour Pass', async () => {
    const profile = makeProfile({ coins: 100, noAdsOwned: false, tourPassOwned: false });

    const first = await purchaseIapProduct('iap-no-ads', profile);
    assert.equal(first.ok, true);
    assert.equal(profile.noAdsOwned, true);
    assert.equal(profile.coins, 400);

    const duplicate = await purchaseIapProduct('iap-no-ads', profile);
    assert.equal(duplicate.ok, false);
    assert.equal(profile.coins, 400);

    const pass = await purchaseIapProduct('iap-tour-pass', profile);
    assert.equal(pass.ok, true);
    assert.equal(profile.tourPassOwned, true);
    assert.equal(profile.coins, 1600);
  });

  it('fetchGlobalLeaderboard returns real player entry without fake bots when offline', async () => {
    const profile = makeProfile({ playerName: 'RealRider', score: 95 });
    const res = await fetchGlobalLeaderboard(profile, 50);
    assert.equal(res.isLive, false);
    assert.equal(res.entries.length, 1);
    assert.equal(res.entries[0]?.name, 'RealRider');
    assert.equal(res.entries[0]?.isMe, true);
  });

  it('linkAccountProvider supports google linking', async () => {
    const profile = makeProfile({ playerName: 'RiderVN' });
    const g = await linkAccountProvider(profile, 'google');
    assert.equal(g.ok, true);
    assert.equal(profile.authProvider, 'google');
  });

  it('fetchClansFromDatabase returns real member counts without inflated fake numbers', async () => {
    const profile = makeProfile({ teamId: 'saigon-scooters', score: 12 });
    const clans = await fetchClansFromDatabase(profile);
    assert.ok(clans.length >= 6);
    const joined = clans.find((c) => c.id === 'saigon-scooters');
    const other = clans.find((c) => c.id === 'hanoi-riders');
    assert.equal(joined?.memberCount, 1);
    assert.equal(other?.memberCount, 0);
  });
});

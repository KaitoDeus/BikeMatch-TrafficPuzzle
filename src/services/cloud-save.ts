import type { PlayerProfile } from '../state/player-profile.ts';
import { ensureSupabaseSession, getCloudConfig } from './supabase-auth.ts';

const CLOUD_SNAPSHOT_KEY = 'bike_match_cloud_save_mirror_v1';

export interface SyncResult {
  status: 'synced_cloud' | 'synced_local' | 'conflict_resolved_cloud' | 'offline';
  syncedAt: number;
  message: string;
}

/**
 * Conflict resolution rule: prefer whichever snapshot has more cleared levels;
 * break ties by newer updatedAt.
 */
export function resolveProfileConflict(
  local: PlayerProfile,
  remote: PlayerProfile
): { winner: PlayerProfile; source: 'local' | 'remote' } {
  if (remote.clearedFiles.length > local.clearedFiles.length) {
    return { winner: remote, source: 'remote' };
  }
  if (remote.clearedFiles.length === local.clearedFiles.length && remote.updatedAt > local.updatedAt) {
    return { winner: remote, source: 'remote' };
  }
  return { winner: local, source: 'local' };
}

export async function syncProfileToCloud(profile: PlayerProfile): Promise<SyncResult> {
  const now = Date.now();
  profile.updatedAt = now;
  const cfg = getCloudConfig();

  if (cfg.enabled) {
    try {
      const token = await ensureSupabaseSession(profile);
      if (token) {
        const headers = {
          apikey: cfg.supabaseAnonKey,
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates',
        };

        const profileRes = await fetch(`${cfg.supabaseUrl}/rest/v1/player_profiles`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            id: profile.userId,
            player_name: profile.playerName,
            avatar_id: profile.avatarUrl ?? 'guest',
            auth_provider: profile.authProvider,
            coins: profile.coins,
            hearts: profile.hearts,
            max_hearts: profile.maxHearts,
            next_heart_at: profile.nextHeartAt ? new Date(profile.nextHeartAt).toISOString() : null,
            score: profile.score,
            streak: profile.streak,
            best_streak: profile.bestStreak,
            total_wins: profile.totalWins,
            first_try_wins: profile.firstTryWins,
            equipped_scooter: profile.equippedScooter,
            home_backdrop: profile.homeBackdrop,
            no_ads_owned: profile.noAdsOwned,
            tour_pass_owned: profile.tourPassOwned,
            tutorial_completed: profile.tutorialCompleted,
            updated_at: new Date(now).toISOString(),
          }),
        });

        if (profileRes.ok) {
          const saveRes = await fetch(`${cfg.supabaseUrl}/rest/v1/player_saves`, {
            method: 'POST',
            headers,
            body: JSON.stringify({
              user_id: profile.userId,
              schema_version: 1,
              cleared_files: profile.clearedFiles,
              failed_files: profile.failedFiles,
              boosters: profile.boosters,
              claimed_streak_tiers: profile.claimedStreakTiers,
              seen_tips: profile.seenTips,
              snapshot: profile,
              updated_at: new Date(now).toISOString(),
            }),
          });
          if (saveRes.ok) {
            profile.lastSyncedAt = now;
            return { status: 'synced_cloud', syncedAt: now, message: 'Synced to Supabase Cloud' };
          }
        }
      }
    } catch {
      // Fall through to local cloud-mirror fallback when offline
    }
  }

  try {
    const existingRaw = localStorage.getItem(CLOUD_SNAPSHOT_KEY);
    if (existingRaw) {
      const remote = JSON.parse(existingRaw) as PlayerProfile;
      if (remote.userId === profile.userId) {
        const { winner, source } = resolveProfileConflict(profile, remote);
        if (source === 'remote') {
          Object.assign(profile, winner);
          profile.lastSyncedAt = now;
          return {
            status: 'conflict_resolved_cloud',
            syncedAt: now,
            message: 'Restored newer Cloud Save',
          };
        }
      }
    }
    profile.lastSyncedAt = now;
    localStorage.setItem(CLOUD_SNAPSHOT_KEY, JSON.stringify(profile));
    return {
      status: 'synced_local',
      syncedAt: now,
      message: cfg.enabled ? 'Offline · Saved locally' : 'Local-First Cloud Mirror synced',
    };
  } catch {
    return { status: 'offline', syncedAt: now, message: 'Local save only' };
  }
}

export async function verifyLevelWinWithServer(
  payload: {
    levelFile: string;
    levelIndex: number;
    moves: number;
    durationSec: number;
    moveTraceHash?: string;
    firstTry: boolean;
  },
  profile?: PlayerProfile
): Promise<{ verified: boolean; source: 'server' | 'local' }> {
  const cfg = getCloudConfig();
  if (!cfg.enabled) {
    return { verified: payload.moves > 0, source: 'local' };
  }
  try {
    const token = await ensureSupabaseSession(profile);
    const res = await fetch(`${cfg.supabaseUrl}/functions/v1/verify-win`, {
      method: 'POST',
      headers: {
        apikey: cfg.supabaseAnonKey,
        Authorization: `Bearer ${token ?? cfg.supabaseAnonKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      return { verified: true, source: 'server' };
    }
  } catch {
    // Graceful offline-first fallback
  }
  return { verified: payload.moves > 0, source: 'local' };
}

/**
 * Lightweight, non-blocking level outcome telemetry for Ops Console drop-off analytics.
 * Silently no-ops when offline or cloud backend is disabled.
 */
export async function recordLevelAttempt(
  payload: {
    levelFile: string;
    outcome: 'win' | 'fail' | 'abandon';
    moves: number;
    durationSec: number;
  },
  profile?: PlayerProfile,
): Promise<void> {
  const cfg = getCloudConfig();
  if (!cfg.enabled || !/^level-[0-9]{1,3}\.json$/.test(payload.levelFile)) return;
  try {
    const token = await ensureSupabaseSession(profile);
    if (!token || !profile?.userId) return;
    await fetch(`${cfg.supabaseUrl}/rest/v1/level_attempts`, {
      method: 'POST',
      headers: {
        apikey: cfg.supabaseAnonKey,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({
        user_id: profile.userId,
        level_file: payload.levelFile,
        outcome: payload.outcome,
        moves: Math.max(0, Math.min(5000, Math.floor(payload.moves))),
        duration_sec: Math.max(0, Math.min(86400, Math.floor(payload.durationSec))),
      }),
    });
  } catch {
    // Non-fatal telemetry failure
  }
}

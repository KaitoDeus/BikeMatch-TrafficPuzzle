import type { AuthProvider, PlayerProfile } from '../state/player-profile.ts';
import { resolveProfileConflict, syncProfileToCloud } from './cloud-save.ts';
import {
  captureOAuthSessionFromUrl as captureOAuthRaw,
  linkAccountProvider as linkProviderRaw,
} from './supabase-auth.ts';

export {
  ensureSupabaseSession,
  getCloudConfig,
  type CloudConfig,
} from './supabase-auth.ts';

export {
  recordLevelAttempt,
  resolveProfileConflict,
  syncProfileToCloud,
  verifyLevelWinWithServer,
  type SyncResult,
} from './cloud-save.ts';

export {
  createClanHeartRequestLive,
  createClanInDatabase,
  createCustomClan,
  donateClanHeartLive,
  fetchClanHeartRequestsLive,
  fetchClanQuickChatsLive,
  fetchClansFromDatabase,
  fetchDailyLeaderboard,
  fetchGlobalLeaderboard,
  fetchStreakRivals,
  getAllClans,
  getClanHeartRequests,
  getClanQuickChats,
  joinClanInDatabase,
  postClanQuickChat,
  postClanQuickChatLive,
  saveClanHeartRequests,
  submitDailyChallengeScore,
  subscribeLeaderboardRealtime,
  type ClanChatMessage,
  type DailyLeaderboardEntry,
  type HeartRequestItem,
  type LeaderboardEntry,
  type LiveClanRecord,
  type StreakRivalEntry,
} from './clans-api.ts';

export function linkAccountProvider(
  profile: PlayerProfile,
  provider: Exclude<AuthProvider, 'guest'>,
  emailHint?: string
): Promise<{ ok: boolean; message: string }> {
  return linkProviderRaw(profile, provider, emailHint, syncProfileToCloud);
}

export function captureOAuthSessionFromUrl(profile: PlayerProfile): Promise<boolean> {
  return captureOAuthRaw(profile, resolveProfileConflict, syncProfileToCloud);
}

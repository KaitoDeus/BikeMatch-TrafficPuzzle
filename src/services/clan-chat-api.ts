import type { PlayerProfile } from '../state/player-profile.ts';
import { ensureSupabaseSession, getCloudConfig } from './supabase-auth.ts';

const CLAN_CHAT_KEY = 'bike_match_clan_quick_chat_v1';

export interface ClanChatMessage {
  id: string;
  sender: string;
  text: string;
  timeLabel: string;
}

export function getClanQuickChats(clanId: string): ClanChatMessage[] {
  try {
    const raw = localStorage.getItem(CLAN_CHAT_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, ClanChatMessage[]>) : {};
    if (Array.isArray(map[clanId]) && map[clanId].length > 0) {
      return map[clanId];
    }
  } catch {
    // Seed below
  }
  return [
    { id: 'c1', sender: 'Minh Vespa', text: 'Need hearts for Level 6! 🛵', timeLabel: '2m ago' },
    { id: 'c2', sender: 'Lan Scooter', text: 'Weekend Clan Chest almost ready! 🏆', timeLabel: 'Just now' },
  ];
}

export async function fetchClanQuickChatsLive(
  clanId: string,
  profile: PlayerProfile
): Promise<ClanChatMessage[]> {
  const cfg = getCloudConfig();
  if (cfg.enabled) {
    try {
      const token = await ensureSupabaseSession(profile);
      if (token) {
        const res = await fetch(
          `${cfg.supabaseUrl}/rest/v1/clan_quick_chats?clan_id=eq.${encodeURIComponent(clanId)}&order=created_at.desc&limit=6`,
          {
            headers: {
              apikey: cfg.supabaseAnonKey,
              Authorization: `Bearer ${token}`,
            },
          }
        );
        if (res.ok) {
          const rows = (await res.json()) as Array<{
            id: string;
            sender_name: string;
            message: string;
            created_at: string;
          }>;
          if (rows.length > 0) {
            return rows.map((r) => ({
              id: r.id,
              sender: r.sender_name || 'Rider',
              text: r.message,
              timeLabel: 'Live',
            }));
          }
        }
      }
    } catch {
      // Offline fallback below
    }
  }
  return getClanQuickChats(clanId);
}

export async function postClanQuickChatLive(
  clanId: string,
  profile: PlayerProfile,
  text: string
): Promise<ClanChatMessage[]> {
  const cleanText = text.trim().slice(0, 120);
  const cfg = getCloudConfig();
  if (cfg.enabled && cleanText) {
    try {
      const token = await ensureSupabaseSession(profile);
      if (token) {
        const res = await fetch(`${cfg.supabaseUrl}/rest/v1/clan_quick_chats`, {
          method: 'POST',
          headers: {
            apikey: cfg.supabaseAnonKey,
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            clan_id: clanId,
            sender_id: profile.userId,
            sender_name: profile.playerName.slice(0, 32) || 'Rider',
            message: cleanText,
          }),
        });
        if (res.ok) {
          return fetchClanQuickChatsLive(clanId, profile);
        }
      }
    } catch {
      // Fall back to local cache
    }
  }
  return postClanQuickChat(clanId, profile.playerName, cleanText);
}

export function postClanQuickChat(clanId: string, sender: string, text: string): ClanChatMessage[] {
  const list = getClanQuickChats(clanId);
  const next: ClanChatMessage[] = [
    { id: `msg-${Date.now().toString(36)}`, sender, text, timeLabel: 'Just now' },
    ...list,
  ].slice(0, 6);
  try {
    const raw = localStorage.getItem(CLAN_CHAT_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, ClanChatMessage[]>) : {};
    map[clanId] = next;
    localStorage.setItem(CLAN_CHAT_KEY, JSON.stringify(map));
  } catch {
    // Ignore
  }
  return next;
}

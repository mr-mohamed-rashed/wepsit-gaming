/**
 * 🎯 Room System — Quick Match
 *
 * Real-time matchmaking queue for 1v1 games.
 * Pairs two online players looking for the same gameKey + stake into a shared room.
 * Moved from platformRealtime.ts — no changes needed, just cleaner location.
 */

import { getRoomClient } from './roomClient';
import type { GameKey, QuickMatchResult } from './types';

export type QuickMatchStatus = 'connecting' | 'searching' | 'matched' | 'offline';

export function joinQuickMatchQueue(params: {
  gameKey: GameKey;
  stake: number;
  self: { id: string; username: string; avatar: string };
  onMatched: (match: QuickMatchResult) => void;
  onStatusChange?: (status: QuickMatchStatus) => void;
}): { cancel: () => void } {
  const client = getRoomClient();

  if (!client) {
    params.onStatusChange?.('offline');
    return { cancel: () => {} };
  }

  params.onStatusChange?.('connecting');
  const queueChannel = client.channel(`quick-match:${params.gameKey}:${params.stake}`, {
    config: {
      presence: { key: params.self.id },
      broadcast: { self: false },
    },
  });

  let matched = false;
  const joinedAt = Date.now();

  queueChannel
    .on('presence', { event: 'sync' }, () => {
      if (matched) return;
      const state = queueChannel.presenceState() as Record<string, any[]>;
      const waiters: Array<{ id: string; username: string; avatar: string; joinedAt: number }> = [];
      Object.values(state).forEach((arr) => {
        const entry = arr[0];
        if (entry && entry.id && entry.id !== params.self.id && !entry.matched) {
          waiters.push(entry);
        }
      });

      if (waiters.length > 0) {
        waiters.sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0));
        const opponent = waiters[0];
        // Deterministic pairing: lexicographically smaller ID creates the room
        if (params.self.id < opponent.id) {
          matched = true;
          const pairIds = [params.self.id, opponent.id].sort();
          const roomId = `qm-${params.gameKey}-${pairIds[0].slice(0, 6)}-${pairIds[1].slice(0, 6)}-${Math.floor(Date.now() / 10000)}`;
          void queueChannel.send({
            type: 'broadcast',
            event: 'match_found',
            payload: {
              roomId,
              hostId: params.self.id,
              guestId: opponent.id,
              hostInfo: params.self,
              guestInfo: opponent,
            },
          });
          params.onStatusChange?.('matched');
          params.onMatched({
            roomId,
            opponent: { id: opponent.id, username: opponent.username, avatar: opponent.avatar },
            isHost: true,
          });
        }
      }
    })
    .on('broadcast', { event: 'match_found' }, ({ payload }) => {
      if (matched || !payload) return;
      if (payload.guestId === params.self.id) {
        matched = true;
        params.onStatusChange?.('matched');
        params.onMatched({
          roomId: payload.roomId,
          opponent: {
            id: payload.hostInfo.id,
            username: payload.hostInfo.username,
            avatar: payload.hostInfo.avatar,
          },
          isHost: false,
        });
      }
    })
    .subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        params.onStatusChange?.('searching');
        await queueChannel.track({
          id: params.self.id,
          username: params.self.username,
          avatar: params.self.avatar,
          joinedAt,
          matched: false,
        });
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        params.onStatusChange?.('offline');
      }
    });

  return {
    cancel: () => {
      matched = true;
      try {
        void queueChannel.untrack();
        client.removeChannel(queueChannel);
      } catch {
        // Ignore cleanup errors
      }
    },
  };
}

export interface MatchmakingPlayer {
  id: string;
  username: string;
  avatar: string;
  isBot: boolean;
}

export const REALISTIC_BOT_PROFILES: Array<{ username: string; avatar: string }> = [
  { username: 'أحمد_المصري', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Ahmed99' },
  { username: 'سارة_كامل', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Sara77' },
  { username: 'كريم_نجم', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Karim55' },
  { username: 'نور_الهدى', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Nour44' },
  { username: 'يوسف_عادل', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Youssef33' },
  { username: 'مريم_طارق', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Mariam22' },
  { username: 'عمر_فارس', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Omar11' },
  { username: 'ليلى_حسن', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Laila88' },
];

export function pickRealisticBots(count: number, excludeName?: string): MatchmakingPlayer[] {
  const pool = REALISTIC_BOT_PROFILES.filter((b) => b.username !== excludeName);
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, Math.max(0, count)).map((b, idx) => ({
    id: `npc-${Date.now().toString(36)}-${idx}`,
    username: b.username,
    avatar: b.avatar,
    isBot: true,
  }));
}

/**
 * Multi-player random matchmaking queue (supports 2 or 4 players across all cafe games).
 * Matches real searching players in the same queue; fills remaining seats with realistic bots after timeout.
 */
export function joinCafeMatchmakingQueue(params: {
  gameKey: GameKey;
  maxPlayers: number;
  stake: number;
  self: { id: string; username: string; avatar: string };
  searchTimeoutMs?: number;
  onProgress?: (foundCount: number, maxPlayers: number) => void;
  onMatched: (result: { roomId: string; isHost: boolean; players: MatchmakingPlayer[] }) => void;
}): { cancel: () => void } {
  const maxPlayers = Math.max(2, params.maxPlayers || 4);
  const timeoutMs = params.searchTimeoutMs ?? 5500;
  const client = getRoomClient();

  if (!client) {
    const bots = pickRealisticBots(maxPlayers - 1, params.self.username);
    const players: MatchmakingPlayer[] = [
      { id: params.self.id, username: params.self.username, avatar: params.self.avatar, isBot: false },
      ...bots,
    ];
    const t = setTimeout(() => {
      params.onMatched({
        roomId: `mm-${params.gameKey}-${Date.now().toString(36)}`,
        isHost: true,
        players,
      });
    }, 1800);
    return { cancel: () => clearTimeout(t) };
  }

  const queueChannel = client.channel(`cafe-mm:${params.gameKey}:${maxPlayers}:${params.stake}`, {
    config: {
      presence: { key: params.self.id },
      broadcast: { self: false },
    },
  });

  let settled = false;
  const joinedAt = Date.now();
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  const cleanup = () => {
    if (timeoutId) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }
    try {
      void queueChannel.untrack();
      void client.removeChannel(queueChannel);
    } catch {}
  };

  const getWaiters = () => {
    const state = queueChannel.presenceState() as Record<string, any[]>;
    const list: Array<{ id: string; username: string; avatar: string; joinedAt: number }> = [];
    Object.values(state).forEach((arr) => {
      const entry = arr?.[0];
      if (entry && entry.id && !entry.matched) {
        list.push({
          id: String(entry.id),
          username: String(entry.username || 'Player'),
          avatar: String(entry.avatar || ''),
          joinedAt: Number(entry.joinedAt || 0),
        });
      }
    });
    list.sort((a, b) => a.joinedAt - b.joinedAt || a.id.localeCompare(b.id));
    return list;
  };

  const finalizeAsLeader = (waiters: Array<{ id: string; username: string; avatar: string }>) => {
    if (settled) return;
    settled = true;
    const realSlice = waiters.slice(0, maxPlayers);
    if (!realSlice.some((w) => w.id === params.self.id)) {
      realSlice.unshift({ id: params.self.id, username: params.self.username, avatar: params.self.avatar });
    }
    const realPlayers: MatchmakingPlayer[] = realSlice.slice(0, maxPlayers).map((w) => ({
      id: w.id,
      username: w.username,
      avatar: w.avatar,
      isBot: false,
    }));
    const botsNeeded = Math.max(0, maxPlayers - realPlayers.length);
    const bots = pickRealisticBots(botsNeeded, params.self.username);
    const allPlayers = [...realPlayers, ...bots];
    const roomId = `mm-${params.gameKey}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const targetIds = realPlayers.map((p) => p.id);

    void queueChannel.send({
      type: 'broadcast',
      event: 'mm_match_ready',
      payload: { roomId, hostId: params.self.id, targetIds, players: allPlayers },
    });

    cleanup();
    params.onMatched({ roomId, isHost: true, players: allPlayers });
  };

  queueChannel
    .on('presence', { event: 'sync' }, () => {
      if (settled) return;
      const waiters = getWaiters();
      params.onProgress?.(Math.min(Math.max(1, waiters.length), maxPlayers), maxPlayers);
      if (waiters.length >= maxPlayers) {
        const group = waiters.slice(0, maxPlayers);
        if (group[0]?.id === params.self.id) {
          finalizeAsLeader(group);
        }
      }
    })
    .on('broadcast', { event: 'mm_match_ready' }, ({ payload }) => {
      if (settled || !payload) return;
      const targets: string[] = Array.isArray(payload.targetIds) ? payload.targetIds : [];
      if (targets.includes(params.self.id)) {
        settled = true;
        cleanup();
        params.onMatched({
          roomId: String(payload.roomId),
          isHost: payload.hostId === params.self.id,
          players: Array.isArray(payload.players) ? payload.players : [],
        });
      }
    })
    .subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        await queueChannel.track({
          id: params.self.id,
          username: params.self.username,
          avatar: params.self.avatar,
          joinedAt,
          matched: false,
        });
        params.onProgress?.(1, maxPlayers);
        timeoutId = setTimeout(() => {
          if (settled) return;
          const waiters = getWaiters();
          const leader = waiters[0];
          if (!leader || leader.id === params.self.id) {
            finalizeAsLeader(waiters);
          } else {
            setTimeout(() => {
              if (!settled) finalizeAsLeader([{ id: params.self.id, username: params.self.username, avatar: params.self.avatar }]);
            }, 900);
          }
        }, timeoutMs);
      }
    });

  return {
    cancel: () => {
      settled = true;
      cleanup();
    },
  };
}

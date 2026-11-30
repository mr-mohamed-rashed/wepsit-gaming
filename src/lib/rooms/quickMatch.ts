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

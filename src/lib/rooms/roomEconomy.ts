/**
 * 💰 Room System — Economy & Leveling
 *
 * Room level calculation and coin/match result synchronization with Supabase.
 * Extracted from ludoRealtime.ts — generic across all games.
 */

import { getRoomClient } from './roomClient';
import type { EconomySyncParams } from './types';

// ─── Room Level Calculation ───────────────────────────────────
export function calculateRoomLevel(totalXp: number): {
  level: number;
  currentXp: number;
  nextXpRequired: number;
} {
  let level = 1;
  let required = 100;
  let xp = Math.max(0, totalXp);
  while (xp >= required) {
    xp -= required;
    level += 1;
    required = Math.round(required * 1.5);
  }
  return { level, currentXp: xp, nextXpRequired: required };
}

// ─── Coin & Match Sync ────────────────────────────────────────
export async function syncEconomyToServer(params: EconomySyncParams): Promise<void> {
  // Notify parent window if embedded in an iframe
  if (typeof window !== 'undefined' && window.parent && window.parent !== window) {
    window.parent.postMessage(
      {
        type: 'LUDO_COINS_SYNC',
        newCoins: params.newCoins,
        deltaCoins: params.deltaCoins || 0,
        matchResult: params.matchResult || null,
      },
      '*'
    );
  }

  const client = getRoomClient();
  const isUuid =
    params.userId &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(params.userId);
  if (!client || !isUuid || !params.userId) return;

  try {
    if (params.matchResult) {
      await client.rpc('ludo_settle_match', {
        p_user_id: params.userId,
        p_room_id: params.matchResult.roomId,
        p_is_winner: params.matchResult.isWinner,
        p_delta_coins:
          params.deltaCoins ?? (params.matchResult.isWinner ? params.matchResult.reward : 0),
      });
    } else if (typeof params.deltaCoins === 'number' && params.deltaCoins !== 0) {
      await client.rpc('ludo_adjust_coins', {
        p_user_id: params.userId,
        p_delta: params.deltaCoins,
      });
    }
  } catch {
    // Fallback gracefully if RPC isn't installed yet or user plays offline
  }
}

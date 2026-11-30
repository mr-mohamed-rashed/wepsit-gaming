/**
 * 💾 Room System — Room Persistence
 *
 * Save/load room metadata locally (localStorage) and remotely (Supabase DB).
 * Extracted from ludoRealtime.ts — now generic for any game.
 */

import { getRoomClient } from './roomClient';
import type { GameKey, PersistentRoom } from './types';

// ─── Owner Room ID ────────────────────────────────────────────
export function getOwnerRoomId(ownerId: string, gameKey: GameKey = 'ludo'): string {
  const safeId = (ownerId || 'guest').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'guest';
  return `room-${gameKey}-owner-${safeId}`;
}

// ─── Local Storage ────────────────────────────────────────────
export function loadRoomLocal(ownerId: string, gameKey: GameKey = 'ludo'): PersistentRoom | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(`room_owner_${gameKey}_${ownerId}`);
    // Fallback to legacy key
    if (!raw && gameKey === 'ludo') {
      const legacy = localStorage.getItem(`ludo_owner_room_${ownerId}`);
      return legacy ? (JSON.parse(legacy) as PersistentRoom) : null;
    }
    return raw ? (JSON.parse(raw) as PersistentRoom) : null;
  } catch {
    return null;
  }
}

export function saveRoomLocal(room: PersistentRoom) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(`room_owner_${room.gameKey}_${room.hostId}`, JSON.stringify(room));
    localStorage.setItem(
      `room_meta_${room.id}`,
      JSON.stringify({
        isOpen: room.isOpen,
        roomLevel: room.roomLevel,
        roomXp: room.roomXp,
        roomMatches: room.roomMatches,
        bannedIds: room.bannedIds,
        backgroundId: room.backgroundId,
        announcement: room.announcement,
      })
    );
  } catch {
    // Ignore storage errors
  }
}

// ─── Remote (Supabase DB) ─────────────────────────────────────
export async function fetchRoomFromServer(
  roomId: string,
  gameKey: GameKey = 'ludo'
): Promise<Partial<PersistentRoom> | null> {
  // Try local first
  const localRaw =
    typeof window !== 'undefined'
      ? (() => {
          try {
            const s = localStorage.getItem(`room_meta_${roomId}`);
            return s ? JSON.parse(s) : null;
          } catch {
            return null;
          }
        })()
      : null;

  const client = getRoomClient();
  if (!client) return localRaw;

  try {
    // Try unified table first
    let result = await client.from('game_rooms').select('*').eq('id', roomId).maybeSingle();

    // Fallback to legacy ludo_rooms
    if (result.error && gameKey === 'ludo') {
      result = await client.from('ludo_rooms').select('*').eq('id', roomId).maybeSingle();
    }

    if (!result.error && result.data) {
      const data = result.data;
      return {
        id: String(data.id),
        gameKey,
        name: data.name,
        hostId: String(data.host_id),
        hostName: data.host_name,
        hostAvatar: data.host_avatar || '',
        stake: Number(data.stake || 50),
        maxPlayers: Number(data.max_players || 4),
        isOpen: data.is_open !== false,
        roomLevel: Number(data.room_level || 1),
        roomXp: Number(data.room_xp || 0),
        roomMatches: Number(data.room_matches || 0),
        bannedIds: Array.isArray(data.banned_ids) ? data.banned_ids : [],
        backgroundId: data.background_id || localRaw?.backgroundId,
        announcement: data.announcement || localRaw?.announcement,
      };
    }
  } catch {
    // Fallback to local
  }
  return localRaw;
}

export async function saveRoomToServer(room: PersistentRoom) {
  saveRoomLocal(room);
  const client = getRoomClient();
  if (!client) return;

  const row = {
    id: room.id,
    game_key: room.gameKey,
    name: room.name,
    host_id: room.hostId,
    host_name: room.hostName,
    host_avatar: room.hostAvatar,
    stake: room.stake,
    max_players: room.maxPlayers,
    status: room.isOpen ? 'waiting' : 'in_game',
    current_players: 1,
    is_open: room.isOpen,
    room_level: room.roomLevel,
    room_xp: room.roomXp,
    room_matches: room.roomMatches,
    banned_ids: room.bannedIds,
    background_id: room.backgroundId,
    announcement: room.announcement,
    updated_at: new Date().toISOString(),
  };

  try {
    await client.from('game_rooms').upsert(row);
  } catch {
    // Fallback to legacy table
    if (room.gameKey === 'ludo') {
      try {
        await client.from('ludo_rooms').upsert(row);
      } catch {
        // Ignore — optional DB persistence
      }
    }
  }
}

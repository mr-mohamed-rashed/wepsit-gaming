/**
 * 💾 Room System — Room Persistence
 *
 * Save/load room metadata locally (localStorage) and remotely (Supabase DB).
 * Extracted from ludoRealtime.ts — now generic for any game.
 */

import { getRoomClient } from './roomClient';
import type { GameKey, PersistentRoom } from './types';

const SHORT_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Generate a short 5-character uppercase alphanumeric room code (e.g. A7X9K). */
export function generateShortRoomCode(): string {
  let code = '';
  for (let i = 0; i < 5; i += 1) {
    code += SHORT_CODE_CHARS.charAt(Math.floor(Math.random() * SHORT_CODE_CHARS.length));
  }
  return code;
}

const GAME_INVITE_STYLES: Record<string, { icon: string; nameAr: string; nameEn: string }> = {
  ludo: { icon: '🎲', nameAr: 'لودو اسبارك', nameEn: 'Ludo Spark' },
  domino: { icon: '🁣', nameAr: 'دومينو', nameEn: 'Domino' },
  backgammon: { icon: '🪵', nameAr: 'طاولة', nameEn: 'Backgammon' },
  chess: { icon: '♟️', nameAr: 'شطرنج', nameEn: 'Chess' },
  uno: { icon: '🃏', nameAr: 'أونو', nameEn: 'UNO' },
  estimation: { icon: '🂡', nameAr: 'استيميشن', nameEn: 'Estimation' },
  billiards: { icon: '🎱', nameAr: 'بلياردو', nameEn: 'Billiards' },
  'cyber-arena': { icon: '⚔️', nameAr: 'سايبر أرينا', nameEn: 'Cyber Arena' },
  fighter: { icon: '🥊', nameAr: 'قتال الأبطال', nameEn: 'Hero Fighter' },
};

/** Build a short, game-specific invite message with room code and clean link. */
export function formatGameInviteMessage(
  gameKey: string,
  roomCode: string,
  shareUrl: string,
  lang: 'ar' | 'en' = 'ar',
  hostName?: string
): string {
  const style = GAME_INVITE_STYLES[gameKey] || { icon: '🎮', nameAr: gameKey, nameEn: gameKey };
  if (hostName) {
    return lang === 'ar'
      ? `${style.icon} ${hostName} يدعوك للعب ${style.nameAr}! كود الغرفة: ${roomCode}\n${shareUrl}`
      : `${style.icon} ${hostName} invited you to ${style.nameEn}! Room Code: ${roomCode}\n${shareUrl}`;
  }
  return lang === 'ar'
    ? `${style.icon} تعال العب معايا ${style.nameAr}! كود الغرفة: ${roomCode}\n${shareUrl}`
    : `${style.icon} Join me in ${style.nameEn}! Room Code: ${roomCode}\n${shareUrl}`;
}

export function buildInvitePayload(opts: {
  origin: string;
  roomId: string;
  gameKey: string;
  roomName: string;
  hostName: string;
  hostAvatar?: string | null;
  stake?: number;
  lang?: 'ar' | 'en';
}) {
  const { origin, roomId, gameKey, roomName, hostName, hostAvatar, stake = 50, lang = 'ar' } = opts;
  const cleanAvatar = (hostAvatar || '').trim();
  const shareUrl = `${origin}/?r=${encodeURIComponent(roomId)}`;
  const cardImageUrl = '';
  const shareText = formatGameInviteMessage(gameKey, roomId, shareUrl, lang, hostName);

  return {
    roomId,
    gameKey,
    roomName,
    hostName,
    hostAvatar: cleanAvatar,
    stake,
    shareUrl,
    shareText,
    cardImageUrl,
  };
}

export async function saveInviteToServer(opts: {
  code: string;
  roomId?: string;
  gameKey: string;
  roomName: string;
  hostId: string;
  hostName: string;
  hostAvatar?: string | null;
  stake?: number;
  maxPlayers?: number;
}): Promise<boolean> {
  const client = getRoomClient();
  if (!client) return false;
  const roomId = opts.roomId || opts.code;
  const stake = opts.stake ?? 50;
  const maxPlayers = opts.maxPlayers ?? 4;
  const hostAvatar = opts.hostAvatar || '';
  let ok = false;

  try {
    const { error } = await client.from('game_invites').upsert({
      code: opts.code,
      room_id: roomId,
      game_key: opts.gameKey,
      room_name: opts.roomName,
      host_id: opts.hostId,
      host_name: opts.hostName,
      host_avatar: hostAvatar,
      stake,
      max_players: maxPlayers,
      status: 'active',
      expires_at: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString(),
    });
    if (!error) ok = true;
  } catch {}

  try {
    const { error } = await client.from('game_rooms').upsert({
      id: roomId,
      game_key: opts.gameKey,
      name: opts.roomName,
      host_id: opts.hostId,
      host_name: opts.hostName,
      host_avatar: hostAvatar,
      stake,
      max_players: maxPlayers,
      status: 'waiting',
      current_players: 1,
      is_open: true,
      updated_at: new Date().toISOString(),
    });
    if (!error) ok = true;
  } catch {}

  return ok;
}

// ─── Owner Room ID (Unified: 1 personal room per user across all devices & modes) ───
export function getOwnerRoomId(ownerId: string, _gameKey: GameKey = 'voice_chat'): string {
  const safeId = (ownerId || 'guest').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'guest';
  return `room-owner-${safeId}`;
}

// ─── Local Storage ────────────────────────────────────────────
export function loadRoomLocal(ownerId: string, gameKey: GameKey = 'voice_chat'): PersistentRoom | null {
  if (typeof window === 'undefined') return null;
  try {
    const unified = localStorage.getItem(`room_owner_unified_${ownerId}`);
    if (unified) return JSON.parse(unified) as PersistentRoom;
    const raw = localStorage.getItem(`room_owner_${gameKey}_${ownerId}`);
    if (raw) return JSON.parse(raw) as PersistentRoom;
    if (gameKey === 'ludo') {
      const legacy = localStorage.getItem(`ludo_owner_room_${ownerId}`);
      return legacy ? (JSON.parse(legacy) as PersistentRoom) : null;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveRoomLocal(room: PersistentRoom) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(`room_owner_unified_${room.hostId}`, JSON.stringify(room));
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

export async function fetchRoomByCode(roomCode: string): Promise<{
  id: string;
  gameKey: GameKey;
  name?: string;
  hostId?: string;
  hostName?: string;
  hostAvatar?: string;
  stake?: number;
  maxPlayers?: number;
  currentPlayers?: number;
  isOpen?: boolean;
  winRule?: 'first' | 'all';
} | null> {
  const client = getRoomClient();
  if (!client) return null;
  try {
    const invRes = await client.from('game_invites').select('*').eq('code', roomCode).maybeSingle();
    if (!invRes.error && invRes.data) {
      const d = invRes.data;
      return {
        id: String(d.room_id || d.code),
        gameKey: (d.game_key || 'ludo') as GameKey,
        name: d.room_name,
        hostId: String(d.host_id || ''),
        hostName: d.host_name,
        hostAvatar: d.host_avatar || '',
        stake: Number(d.stake || 50),
        maxPlayers: Number(d.max_players || 4),
        currentPlayers: 1,
        isOpen: d.status !== 'ended',
        winRule: 'all',
      };
    }
    const res = await client.from('game_rooms').select('*').eq('id', roomCode).maybeSingle();
    if (!res.error && res.data) {
      const d = res.data;
      return {
        id: String(d.id),
        gameKey: (d.game_key || 'ludo') as GameKey,
        name: d.name,
        hostId: String(d.host_id || ''),
        hostName: d.host_name,
        hostAvatar: d.host_avatar || '',
        stake: Number(d.stake || 50),
        maxPlayers: Number(d.max_players || 4),
        currentPlayers: Number(d.current_players || 1),
        isOpen: d.is_open !== false,
        winRule: d.win_rule === 'first' ? 'first' : 'all',
      };
    }
    const ludoRes = await client.from('ludo_rooms').select('*').eq('id', roomCode).maybeSingle();
    if (!ludoRes.error && ludoRes.data) {
      const d = ludoRes.data;
      return {
        id: String(d.id),
        gameKey: 'ludo',
        name: d.name,
        hostId: String(d.host_id || ''),
        hostName: d.host_name,
        hostAvatar: d.host_avatar || '',
        stake: Number(d.stake || 50),
        maxPlayers: Number(d.max_players || 4),
        currentPlayers: Number(d.current_players || 1),
        isOpen: d.is_open !== false,
        winRule: d.win_rule === 'first' ? 'first' : 'all',
      };
    }
  } catch {
    // Ignore
  }
  return null;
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

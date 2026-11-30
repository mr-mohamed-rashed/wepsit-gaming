/**
 * 🏢 Room System — Lobby
 *
 * Unified lobby subscription for ALL games.
 * Merged from subscribeLudoLobby + subscribeCafeLobby — single implementation.
 * Uses Supabase Presence + Broadcast for real-time room discovery,
 * with optional DB persistence fallback.
 */

import type { SupabaseClient, RealtimeChannel } from '@supabase/supabase-js';
import { getRoomClient } from './roomClient';
import type { GameKey, LobbyRoom } from './types';

// ─── Lobby Handle ─────────────────────────────────────────────
export interface LobbyHandle {
  /** Publish or update your hosted room (pass null to remove it) */
  publishRoom: (room: LobbyRoom | null) => Promise<void>;
  /** Unsubscribe from lobby updates */
  unsubscribe: () => void;
}

// ─── DB Row → LobbyRoom mapper ───────────────────────────────
function rowToLobbyRoom(row: any, gameKey: GameKey): LobbyRoom {
  return {
    id: String(row.id),
    gameKey,
    name: row.name || 'Room',
    hostId: String(row.host_id || ''),
    hostName: row.host_name || 'Host',
    hostAvatar: row.host_avatar || '',
    stake: Number(row.stake || 50),
    maxPlayers: Number(row.max_players || 4),
    status: row.status === 'in_game' ? 'in_game' : 'waiting',
    currentPlayers: Number(row.current_players || 1),
    isOpen: row.is_open !== false,
    roomLevel: Number(row.room_level || 1),
    roomXp: Number(row.room_xp || 0),
    roomMatches: Number(row.room_matches || 0),
    bannedIds: Array.isArray(row.banned_ids) ? row.banned_ids : [],
    backgroundId: row.background_id,
    announcement: row.announcement,
    gameMeta: row.game_meta || undefined,
    updatedAt: row.updated_at ? new Date(row.updated_at).getTime() : Date.now(),
  };
}

// ─── LobbyRoom → DB Row mapper ───────────────────────────────
function lobbyRoomToRow(room: LobbyRoom) {
  return {
    id: room.id,
    game_key: room.gameKey,
    name: room.name,
    host_id: room.hostId,
    host_name: room.hostName,
    host_avatar: room.hostAvatar,
    stake: room.stake,
    max_players: room.maxPlayers,
    status: room.status,
    current_players: room.currentPlayers,
    is_open: room.isOpen !== false,
    room_level: room.roomLevel || 1,
    room_xp: room.roomXp || 0,
    room_matches: room.roomMatches || 0,
    banned_ids: room.bannedIds || [],
    background_id: room.backgroundId,
    announcement: room.announcement,
    updated_at: new Date().toISOString(),
  };
}

// ─── Subscribe to Lobby ───────────────────────────────────────
export function subscribeLobby(
  gameKey: GameKey,
  myInfo: { id: string; username: string; avatar: string },
  onRoomsChange: (rooms: LobbyRoom[]) => void
): LobbyHandle {
  const client = getRoomClient();

  if (!client) {
    onRoomsChange([]);
    return {
      publishRoom: async () => {},
      unsubscribe: () => {},
    };
  }

  let dbRooms: LobbyRoom[] = [];
  let presenceRooms: LobbyRoom[] = [];
  let currentHostedRoom: LobbyRoom | null = null;

  // Merge DB + Presence rooms, deduplicated by ID (presence wins if newer)
  const emitMerged = () => {
    const byId = new Map<string, LobbyRoom>();
    for (const r of dbRooms) byId.set(r.id, r);
    for (const r of presenceRooms) {
      const prev = byId.get(r.id);
      if (!prev || (r.updatedAt || 0) >= (prev.updatedAt || 0)) {
        byId.set(r.id, r);
      }
    }
    if (currentHostedRoom) byId.set(currentHostedRoom.id, currentHostedRoom);
    onRoomsChange(
      Array.from(byId.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
    );
  };

  // Try loading rooms from DB (optional — works without the table)
  void (async () => {
    try {
      // Try the unified game_rooms table first
      let result = await client
        .from('game_rooms')
        .select('*')
        .eq('game_key', gameKey)
        .order('updated_at', { ascending: false })
        .limit(30);

      // Fallback to legacy ludo_rooms table for Ludo
      if (result.error && gameKey === 'ludo') {
        result = await client
          .from('ludo_rooms')
          .select('*')
          .order('updated_at', { ascending: false })
          .limit(20);
      }

      if (!result.error && Array.isArray(result.data)) {
        dbRooms = result.data.map((row: any) => rowToLobbyRoom(row, gameKey));
        emitMerged();
      }
    } catch {
      // DB table not installed yet — Presence + Broadcast still works!
    }
  })();

  // Realtime channel — unified naming
  const channelName = gameKey === 'ludo' ? 'ludo-lobby' : `cafe-lobby-${gameKey}`;
  const instanceKey =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);

  const channel: RealtimeChannel = client.channel(channelName, {
    config: {
      presence: { key: `${myInfo.id}-${instanceKey}` },
      broadcast: { self: false },
    },
  });

  channel
    .on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState() as Record<string, any[]>;
      const next: LobbyRoom[] = [];
      for (const entries of Object.values(state)) {
        for (const item of entries) {
          if (item?.hostedRoom) {
            next.push(item.hostedRoom as LobbyRoom);
          }
        }
      }
      presenceRooms = next;
      emitMerged();
    })
    .on('broadcast', { event: 'lobby_room_upsert' }, ({ payload }) => {
      if (payload?.room) {
        const incoming = payload.room as LobbyRoom;
        presenceRooms = [incoming, ...presenceRooms.filter((r) => r.id !== incoming.id)];
        emitMerged();
      }
    })
    .on('broadcast', { event: 'lobby_room_remove' }, ({ payload }) => {
      if (payload?.roomId) {
        presenceRooms = presenceRooms.filter((r) => r.id !== payload.roomId);
        dbRooms = dbRooms.filter((r) => r.id !== payload.roomId);
        emitMerged();
      }
    })
    .subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        await channel.track({
          userId: myInfo.id,
          username: myInfo.username,
          avatar: myInfo.avatar,
          hostedRoom: currentHostedRoom,
          ts: Date.now(),
        });
      }
    });

  return {
    publishRoom: async (room: LobbyRoom | null) => {
      const prevId = currentHostedRoom?.id;
      currentHostedRoom = room;
      emitMerged();

      try {
        // Update presence
        await channel.track({
          userId: myInfo.id,
          username: myInfo.username,
          avatar: myInfo.avatar,
          hostedRoom: room ? { ...room, updatedAt: Date.now() } : null,
          ts: Date.now(),
        });

        if (room) {
          // Broadcast upsert
          await channel.send({
            type: 'broadcast',
            event: 'lobby_room_upsert',
            payload: { room: { ...room, updatedAt: Date.now() } },
          });
          // Persist to DB (try unified table first, fallback to legacy)
          try {
            await client.from('game_rooms').upsert(lobbyRoomToRow(room));
          } catch {
            if (gameKey === 'ludo') {
              await client.from('ludo_rooms').upsert(lobbyRoomToRow(room));
            }
          }
        } else if (prevId) {
          // Broadcast removal
          await channel.send({
            type: 'broadcast',
            event: 'lobby_room_remove',
            payload: { roomId: prevId },
          });
          // Delete from DB
          try {
            await client.from('game_rooms').delete().eq('id', prevId);
          } catch {
            if (gameKey === 'ludo') {
              await client.from('ludo_rooms').delete().eq('id', prevId);
            }
          }
        }
      } catch {
        // Ignore transient channel errors — realtime broadcast still operated
      }
    },
    unsubscribe: () => {
      try {
        void channel.untrack();
        client.removeChannel(channel);
      } catch {
        // Ignore cleanup errors
      }
    },
  };
}

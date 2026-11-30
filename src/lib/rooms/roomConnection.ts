/**
 * 🚪 Room System — Room Connection
 *
 * Unified room joining for ALL games.
 * Merged from joinLudoRoomRealtime + joinGameRoomRealtime — single implementation.
 * Handles Presence sync, event broadcasting, and WebRTC voice signaling.
 */

import type { RealtimeChannel } from '@supabase/supabase-js';
import { getRoomClient } from './roomClient';
import { VoiceManager, type VoiceStatus } from './voiceManager';
import type { GameKey, RoomPeer, RoomEvent, RoomHandle, RtcSignalPayload } from './types';

// ─── Join a Room ──────────────────────────────────────────────
export function joinRoom(params: {
  gameKey: GameKey;
  roomId: string;
  self: RoomPeer;
  onPresenceSync: (peers: RoomPeer[]) => void;
  onEvent: (ev: RoomEvent) => void;
  onConnectionChange?: (connected: boolean) => void;
  onVoiceStatus?: (status: VoiceStatus) => void;
}): RoomHandle {
  const client = getRoomClient();
  let currentSelf: RoomPeer = { ...params.self };

  let channel: RealtimeChannel | null = null;
  let connected = false;

  // Create voice manager with signal forwarding through the room channel
  const voice = new VoiceManager(
    params.self.id,
    (signal: RtcSignalPayload) => {
      if (!channel) return;
      void channel.send({
        type: 'broadcast',
        event: 'rtc_signal',
        payload: signal,
      });
    },
    params.onVoiceStatus
  );

  // No Supabase? Return offline handle
  if (!client) {
    params.onConnectionChange?.(false);
    return {
      isConnected: false,
      sendEvent: async () => {},
      updatePresence: async () => {},
      voice,
      leave: () => voice.destroy(),
    };
  }

  // Create channel — unified naming: game-room:{gameKey}:{roomId}
  channel = client.channel(`game-room:${params.gameKey}:${params.roomId}`, {
    config: {
      presence: { key: params.self.id },
      broadcast: { self: false },
    },
  });

  channel
    // Presence sync — merge all peers and sort by join time
    .on('presence', { event: 'sync' }, () => {
      if (!channel) return;
      const state = channel.presenceState() as Record<string, any[]>;
      const peers: RoomPeer[] = [];
      for (const list of Object.values(state)) {
        for (const raw of list) {
          if (raw?.id) peers.push(raw as RoomPeer);
        }
      }
      peers.sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0));
      params.onPresenceSync(peers);
      voice.syncPeers(peers.map((p) => p.id));
    })
    // Game events
    .on('broadcast', { event: 'room_event' }, ({ payload }) => {
      if (payload) params.onEvent(payload as RoomEvent);
    })
    // Legacy event names (backward compatibility with existing rooms)
    .on('broadcast', { event: 'ludo_event' }, ({ payload }) => {
      if (payload) params.onEvent(payload as RoomEvent);
    })
    .on('broadcast', { event: 'game_event' }, ({ payload }) => {
      if (payload) params.onEvent(payload as RoomEvent);
    })
    // WebRTC signaling
    .on('broadcast', { event: 'rtc_signal' }, ({ payload }) => {
      if (payload) void voice.handleSignal(payload as RtcSignalPayload);
    })
    .subscribe(async (status) => {
      connected = status === 'SUBSCRIBED';
      params.onConnectionChange?.(connected);
      if (connected && channel) {
        await channel.track(currentSelf);
      }
    });

  return {
    get isConnected() {
      return connected;
    },
    sendEvent: async (ev: RoomEvent) => {
      if (!channel || !connected) return;
      await channel.send({
        type: 'broadcast',
        event: 'room_event',
        payload: ev,
      });
    },
    updatePresence: async (patch: Partial<RoomPeer>) => {
      currentSelf = { ...currentSelf, ...patch };
      if (!channel || !connected) return;
      await channel.track(currentSelf);
    },
    voice,
    leave: () => {
      voice.destroy();
      if (channel) {
        try {
          void channel.untrack();
          client.removeChannel(channel);
        } catch {
          // Ignore cleanup errors
        }
        channel = null;
      }
    },
  };
}

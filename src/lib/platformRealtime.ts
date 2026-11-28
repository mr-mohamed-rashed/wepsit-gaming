'use client';

import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabaseClient } from './supabase';

export type PlatformGameKey =
  | 'ludo'
  | 'domino'
  | 'backgammon'
  | 'chess'
  | 'uno'
  | 'estimation'
  | 'billiards'
  | 'cyber-arena'
  | 'fighter';

export interface CafeLobbyRoom {
  id: string;
  gameKey: PlatformGameKey;
  name: string;
  hostId: string;
  hostName: string;
  hostAvatar: string;
  stake: number;
  maxPlayers: number;
  status: 'waiting' | 'in_game';
  currentPlayers: number;
  spectatorsCount?: number;
  backgroundId?: string;
  announcement?: string;
  isOpen?: boolean;
  roomLevel?: number;
  updatedAt: number;
}

export interface RoomPeerPresence {
  id: string;
  username: string;
  avatar: string;
  isHost: boolean;
  isMuted: boolean;
  role?: 'player' | 'spectator';
  joinedAt: number;
}

export type PlatformRoomEvent =
  | { type: 'chat_msg'; senderId: string; senderName: string; text: string; ts: number }
  | { type: 'voice_seat'; senderId: string; username: string; avatar: string; seatIndex: number; isMuted: boolean }
  | { type: 'gift_sent'; senderId: string; senderName: string; targetId: string; giftId: string; emoji: string; label: string; price: number }
  | { type: 'mic_request'; senderId: string; username: string; avatar: string; slotIndex: number }
  | { type: 'mic_response'; targetId: string; approved: boolean; slotIndex: number }
  | { type: 'game_action'; senderId: string; gameKey: PlatformGameKey; action: string; payload: any; seq: number }
  | { type: 'room_sync_request'; senderId: string }
  | { type: 'room_sync_state'; senderId: string; state: any };

export type RtcSignalPayload = {
  from: string;
  to: string;
  kind: 'offer' | 'answer' | 'ice';
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
};

function getIceServers(): RTCIceServer[] {
  const servers: RTCIceServer[] = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ];
  const turnUrl = process.env.NEXT_PUBLIC_TURN_URL;
  if (turnUrl) {
    servers.push({
      urls: turnUrl,
      username: process.env.NEXT_PUBLIC_TURN_USER || undefined,
      credential: process.env.NEXT_PUBLIC_TURN_PASS || undefined,
    });
  }
  return servers;
}

/**
 * WebRTC mesh voice manager usable by any Cafe Room or 1v1 game room.
 */
export class PlatformVoiceManager {
  private selfId: string;
  private localStream: MediaStream | null = null;
  private peers = new Map<string, RTCPeerConnection>();
  private audioElements = new Map<string, HTMLAudioElement>();
  private sendSignal: (payload: RtcSignalPayload) => void;
  private onStatus?: (status: string) => void;
  private micEnabled = false;

  constructor(
    selfId: string,
    sendSignal: (payload: RtcSignalPayload) => void,
    onStatus?: (status: string) => void
  ) {
    this.selfId = selfId;
    this.sendSignal = sendSignal;
    this.onStatus = onStatus;
  }

  async enableMic(): Promise<boolean> {
    if (typeof window === 'undefined' || !navigator?.mediaDevices?.getUserMedia) {
      this.onStatus?.('Mic not supported in this browser');
      return false;
    }
    try {
      if (!this.localStream) {
        this.localStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      }
      this.micEnabled = true;
      this.localStream.getAudioTracks().forEach((t) => {
        t.enabled = true;
      });
      this.peers.forEach((pc) => {
        if (!this.localStream) return;
        const senders = pc.getSenders();
        this.localStream.getTracks().forEach((track) => {
          if (!senders.some((s) => s.track?.id === track.id)) {
            pc.addTrack(track, this.localStream!);
          }
        });
      });
      this.onStatus?.('Mic live');
      return true;
    } catch {
      this.onStatus?.('Mic permission denied');
      return false;
    }
  }

  setMuted(muted: boolean) {
    this.micEnabled = !muted;
    this.localStream?.getAudioTracks().forEach((t) => {
      t.enabled = !muted;
    });
  }

  isMicEnabled() {
    return this.micEnabled;
  }

  async syncPeers(peerIds: string[]) {
    const others = peerIds.filter((id) => id && id !== this.selfId);
    for (const [id, pc] of this.peers.entries()) {
      if (!others.includes(id)) {
        pc.close();
        this.peers.delete(id);
        const el = this.audioElements.get(id);
        if (el) {
          el.srcObject = null;
          el.remove();
          this.audioElements.delete(id);
        }
      }
    }
    for (const peerId of others) {
      if (!this.peers.has(peerId)) {
        const shouldOffer = this.selfId < peerId;
        await this.ensurePeerConnection(peerId, shouldOffer);
      }
    }
  }

  private async ensurePeerConnection(peerId: string, createOffer: boolean): Promise<RTCPeerConnection> {
    const existing = this.peers.get(peerId);
    if (existing) return existing;

    const pc = new RTCPeerConnection({ iceServers: getIceServers() });
    this.peers.set(peerId, pc);

    if (this.localStream) {
      this.localStream.getTracks().forEach((t) => pc.addTrack(t, this.localStream!));
    }

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        this.sendSignal({
          from: this.selfId,
          to: peerId,
          kind: 'ice',
          candidate: ev.candidate.toJSON(),
        });
      }
    };

    pc.ontrack = (ev) => {
      const [stream] = ev.streams;
      if (!stream || typeof document === 'undefined') return;
      let audio = this.audioElements.get(peerId);
      if (!audio) {
        audio = document.createElement('audio');
        audio.autoplay = true;
        audio.setAttribute('playsinline', 'true');
        audio.style.display = 'none';
        document.body.appendChild(audio);
        this.audioElements.set(peerId, audio);
      }
      audio.srcObject = stream;
      void audio.play().catch(() => {});
    };

    if (createOffer) {
      try {
        const offer = await pc.createOffer({ offerToReceiveAudio: true });
        await pc.setLocalDescription(offer);
        this.sendSignal({
          from: this.selfId,
          to: peerId,
          kind: 'offer',
          sdp: offer,
        });
      } catch {
        // Ignore transient WebRTC negotiation errors
      }
    }

    return pc;
  }

  async handleSignal(signal: RtcSignalPayload) {
    if (signal.to !== this.selfId || !signal.from) return;
    const pc = await this.ensurePeerConnection(signal.from, false);
    try {
      if (signal.kind === 'offer' && signal.sdp) {
        await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        this.sendSignal({
          from: this.selfId,
          to: signal.from,
          kind: 'answer',
          sdp: answer,
        });
      } else if (signal.kind === 'answer' && signal.sdp) {
        await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
      } else if (signal.kind === 'ice' && signal.candidate) {
        await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
      }
    } catch {
      // Ignore signaling race errors
    }
  }

  destroy() {
    this.peers.forEach((pc) => pc.close());
    this.peers.clear();
    this.audioElements.forEach((el) => {
      el.srcObject = null;
      el.remove();
    });
    this.audioElements.clear();
    this.localStream?.getTracks().forEach((t) => t.stop());
    this.localStream = null;
    this.micEnabled = false;
  }
}

/**
 * Subscribe to the live Cafe Lobby for any gameKey so rooms created by hosts appear immediately for everyone.
 */
export function subscribeCafeLobby(
  gameKey: PlatformGameKey,
  myInfo: { id: string; username: string; avatar: string },
  onRoomsChange: (rooms: CafeLobbyRoom[]) => void
): {
  publishRoom: (room: CafeLobbyRoom | null) => Promise<void>;
  unsubscribe: () => void;
} {
  if (!supabaseClient) {
    onRoomsChange([]);
    return {
      publishRoom: async () => {},
      unsubscribe: () => {},
    };
  }

  const channelName = gameKey === 'ludo' ? 'ludo-lobby' : `cafe-lobby-${gameKey}`;
  const channel = supabaseClient.channel(channelName, {
    config: {
      presence: { key: myInfo.id },
      broadcast: { self: false },
    },
  });

  let presenceRooms: CafeLobbyRoom[] = [];
  let dbRooms: CafeLobbyRoom[] = [];
  let currentHostedRoom: CafeLobbyRoom | null = null;

  const emitMerged = () => {
    const map = new Map<string, CafeLobbyRoom>();
    dbRooms.forEach((r) => map.set(r.id, r));
    presenceRooms.forEach((r) => map.set(r.id, r));
    if (currentHostedRoom) map.set(currentHostedRoom.id, currentHostedRoom);
    onRoomsChange(Array.from(map.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)));
  };

  void (async () => {
    try {
      const { data } = await supabaseClient
        .from('game_rooms')
        .select('*')
        .eq('game_key', gameKey)
        .order('updated_at', { ascending: false })
        .limit(30);
      if (data && Array.isArray(data)) {
        dbRooms = data.map((row: any) => ({
          id: row.id,
          gameKey,
          name: row.name,
          hostId: row.host_id,
          hostName: row.host_name || 'Host',
          hostAvatar: row.host_avatar || '/laugh_emote.png',
          stake: row.stake ?? 50,
          maxPlayers: row.max_players ?? 4,
          status: row.status === 'in_game' ? 'in_game' : 'waiting',
          currentPlayers: row.current_players ?? 1,
          backgroundId: row.background_id || 'royal_gold',
          announcement: row.announcement || '',
          isOpen: row.is_open !== false,
          roomLevel: row.room_level ?? 1,
          updatedAt: row.updated_at ? new Date(row.updated_at).getTime() : Date.now(),
        }));
        emitMerged();
      }
    } catch {
      // Optional DB table may not exist yet; realtime Presence + Broadcast still works!
    }
  })();

  channel
    .on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState() as Record<string, any[]>;
      const list: CafeLobbyRoom[] = [];
      Object.values(state).forEach((entries) => {
        entries.forEach((e) => {
          if (e?.hostedRoom) {
            list.push(e.hostedRoom as CafeLobbyRoom);
          }
        });
      });
      presenceRooms = list;
      emitMerged();
    })
    .on('broadcast', { event: 'cafe_room_upsert' }, ({ payload }) => {
      if (payload?.room) {
        const incoming = payload.room as CafeLobbyRoom;
        presenceRooms = [incoming, ...presenceRooms.filter((r) => r.id !== incoming.id)];
        emitMerged();
      }
    })
    .on('broadcast', { event: 'cafe_room_remove' }, ({ payload }) => {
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
        });
      }
    });

  return {
    publishRoom: async (room: CafeLobbyRoom | null) => {
      const prevId = currentHostedRoom?.id;
      currentHostedRoom = room;
      emitMerged();
      try {
        await channel.track({
          userId: myInfo.id,
          username: myInfo.username,
          avatar: myInfo.avatar,
          hostedRoom: room,
        });
        if (room) {
          await channel.send({
            type: 'broadcast',
            event: 'cafe_room_upsert',
            payload: { room: { ...room, updatedAt: Date.now() } },
          });
        } else if (prevId) {
          await channel.send({
            type: 'broadcast',
            event: 'cafe_room_remove',
            payload: { roomId: prevId },
          });
        }
      } catch {
        // Ignore transient channel errors
      }
    },
    unsubscribe: () => {
      try {
        void channel.untrack();
        supabaseClient?.removeChannel(channel);
      } catch {
        // Ignore cleanup errors
      }
    },
  };
}

/**
 * Join a live game room (supports Realtime events + Presence + WebRTC Voice).
 */
export function joinGameRoomRealtime(params: {
  gameKey: PlatformGameKey;
  roomId: string;
  self: RoomPeerPresence;
  onPresenceSync: (peers: RoomPeerPresence[]) => void;
  onEvent: (ev: PlatformRoomEvent) => void;
  onConnectionChange?: (connected: boolean) => void;
  onVoiceStatus?: (status: string) => void;
}): {
  isConnected: boolean;
  sendEvent: (ev: PlatformRoomEvent) => Promise<void>;
  updatePresence: (patch: Partial<RoomPeerPresence>) => Promise<void>;
  voice: PlatformVoiceManager;
  leave: () => void;
} {
  let currentSelf: RoomPeerPresence = { ...params.self };
  let channel: RealtimeChannel | null = null;
  let connected = false;

  const voice = new PlatformVoiceManager(
    params.self.id,
    (signal) => {
      if (!channel) return;
      void channel.send({
        type: 'broadcast',
        event: 'rtc_signal',
        payload: signal,
      });
    },
    params.onVoiceStatus
  );

  if (!supabaseClient) {
    params.onConnectionChange?.(false);
    return {
      isConnected: false,
      sendEvent: async () => {},
      updatePresence: async () => {},
      voice,
      leave: () => voice.destroy(),
    };
  }

  channel = supabaseClient.channel(`game-room:${params.gameKey}:${params.roomId}`, {
    config: {
      presence: { key: params.self.id },
      broadcast: { self: false },
    },
  });

  channel
    .on('presence', { event: 'sync' }, () => {
      if (!channel) return;
      const state = channel.presenceState() as Record<string, RoomPeerPresence[]>;
      const peers: RoomPeerPresence[] = [];
      Object.values(state).forEach((arr) => {
        if (arr[0]) peers.push(arr[0]);
      });
      peers.sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0));
      params.onPresenceSync(peers);
      void voice.syncPeers(peers.map((p) => p.id));
    })
    .on('broadcast', { event: 'game_event' }, ({ payload }) => {
      if (payload) params.onEvent(payload as PlatformRoomEvent);
    })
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
    sendEvent: async (ev: PlatformRoomEvent) => {
      if (!channel || !connected) return;
      await channel.send({
        type: 'broadcast',
        event: 'game_event',
        payload: ev,
      });
    },
    updatePresence: async (patch: Partial<RoomPeerPresence>) => {
      currentSelf = { ...currentSelf, ...patch };
      if (channel && connected) {
        await channel.track(currentSelf);
      }
    },
    voice,
    leave: () => {
      voice.destroy();
      if (channel) {
        try {
          void channel.untrack();
          supabaseClient?.removeChannel(channel);
        } catch {
          // Ignore cleanup errors
        }
      }
    },
  };
}

/**
 * Real-time Random Matchmaking Queue for 1v1 Quick Match games (Billiards, Cyber Arena, Fighter).
 * Pairs two online players looking for the same gameKey + stake into a shared deterministic roomId.
 */
export function joinQuickMatchQueue(params: {
  gameKey: PlatformGameKey;
  stake: number;
  self: { id: string; username: string; avatar: string };
  onMatched: (match: {
    roomId: string;
    opponent: { id: string; username: string; avatar: string };
    isHost: boolean;
  }) => void;
  onStatusChange?: (status: 'connecting' | 'searching' | 'matched' | 'offline') => void;
}): { cancel: () => void } {
  if (!supabaseClient) {
    params.onStatusChange?.('offline');
    return { cancel: () => {} };
  }

  params.onStatusChange?.('connecting');
  const queueChannel = supabaseClient.channel(`quick-match:${params.gameKey}:${params.stake}`, {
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
        // Deterministic pairing: lexicographically smaller ID creates the room and notifies opponent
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
        supabaseClient?.removeChannel(queueChannel);
      } catch {
        // Ignore cleanup errors
      }
    },
  };
}

/**
 * 🏠 Room System — Unified Types
 *
 * All shared types for the room system: lobby rooms, presence, events, voice, and economy.
 * Every game imports from here — no game-specific types in this file.
 */

// ─── Game Keys ────────────────────────────────────────────────
export type GameKey =
  | 'voice_chat'
  | 'ludo'
  | 'domino'
  | 'backgammon'
  | 'chess'
  | 'uno'
  | 'estimation'
  | 'billiards'
  | 'cyber-arena'
  | 'fighter';

// ─── Lobby Room (visible in room list) ────────────────────────
export interface LobbyRoom {
  id: string;
  gameKey: GameKey;
  name: string;
  hostId: string;
  hostName: string;
  hostAvatar: string;
  stake: number;
  maxPlayers: number;
  status: 'waiting' | 'in_game';
  currentPlayers: number;
  spectatorsCount?: number;
  isOpen?: boolean;
  roomLevel?: number;
  roomXp?: number;
  roomMatches?: number;
  bannedIds?: string[];
  backgroundId?: string;
  announcement?: string;
  /** Game-specific metadata (e.g., piecesCount, winRule for Ludo) */
  gameMeta?: Record<string, unknown>;
  updatedAt?: number;
}

// ─── Room Peer Presence ───────────────────────────────────────
export interface RoomPeer {
  id: string;
  username: string;
  avatar: string;
  isHost?: boolean;
  isDeputy?: boolean;
  isMuted?: boolean;
  role?: 'player' | 'spectator';
  /** Game-specific color seat (e.g., 'red' | 'blue' for Ludo) */
  seatColor?: string;
  micSeat?: number | null;
  joinedAt: number;
}

// ─── Room Events ──────────────────────────────────────────────
export type RoomEvent =
  // Chat
  | { type: 'chat_msg'; senderId: string; senderName: string; text: string; ts: number }
  // Voice Seats
  | {
      type: 'voice_seat';
      senderId: string;
      username: string;
      avatar: string;
      seatColor?: string;
      seatIndex: number;
      isMuted: boolean;
    }
  // Gifts
  | {
      type: 'gift_sent';
      senderId: string;
      senderName: string;
      targetId?: string;
      senderColor?: string;
      targetColor?: string;
      giftId?: string;
      emoji: string;
      label: string;
      price: number;
      mode?: 'peace' | 'war';
    }
  // Mic Requests
  | { type: 'mic_request'; senderId: string; username: string; avatar: string; slotIndex: number }
  | {
      type: 'mic_response';
      senderId: string;
      targetId: string;
      targetName?: string;
      targetAvatar?: string;
      approved: boolean;
      slotIndex: number;
    }
  // Moderation
  | {
      type: 'moderation_action';
      senderId: string;
      targetId: string;
      targetName?: string;
      action:
        | 'chat_mute'
        | 'chat_unmute'
        | 'mic_mute'
        | 'mic_unmute'
        | 'mic_kick'
        | 'grant_admin'
        | 'revoke_admin'
        | 'kick'
        | 'ban';
    }
  // Seat Management
  | {
      type: 'seat_sync';
      senderId: string;
      seats: Record<string, { id: string; name: string; avatar: string; isBot: boolean; isHost?: boolean; isDeputy?: boolean } | null>;
    }
  | { type: 'seat_kick'; senderId: string; targetId: string; seatColor: string }
  // Room State
  | {
      type: 'room_state';
      senderId: string;
      isLocked: boolean;
      micMode: 'approval' | 'all' | 'admins_only';
      roomLevel: number;
      roomXp: number;
      deputyIds: string[];
    }
  | { type: 'room_config'; senderId: string; boardSkin?: string; playerCount: number; [key: string]: unknown }
  | { type: 'room_sync_request'; senderId: string }
  | { type: 'room_sync_state'; senderId: string; state: unknown }
  // Match Lifecycle
  | {
      type: 'match_start';
      senderId: string;
      playerCount: number;
      activeColors?: string[];
      seatAssignments?: Record<string, { id: string; username: string; avatar: string; isHuman: boolean }>;
      [key: string]: unknown;
    }
  | { type: 'match_end'; senderId: string; [key: string]: unknown }
  // Game Actions (generic — each game defines its own payloads)
  | { type: 'game_action'; senderId: string; gameKey: GameKey; action: string; payload: unknown; seq: number };

// ─── WebRTC Signaling ─────────────────────────────────────────
export type RtcSignalPayload =
  | { type: 'rtc_offer'; fromId: string; toId: string; sdp: RTCSessionDescriptionInit }
  | { type: 'rtc_answer'; fromId: string; toId: string; sdp: RTCSessionDescriptionInit }
  | { type: 'rtc_ice'; fromId: string; toId: string; candidate: RTCIceCandidateInit };

// ─── Room Handle (returned when joining a room) ───────────────
export interface RoomHandle {
  isConnected: boolean;
  sendEvent: (ev: RoomEvent) => Promise<void>;
  updatePresence: (patch: Partial<RoomPeer>) => Promise<void>;
  voice: VoiceManagerInterface;
  leave: () => void;
}

// ─── Voice Manager Interface ──────────────────────────────────
export interface VoiceManagerInterface {
  setMicEnabled(enabled: boolean): Promise<boolean>;
  setSpeakerMuted(muted: boolean): void;
  syncPeers(peerIds: string[]): void;
  handleSignal(signal: RtcSignalPayload): Promise<void>;
  destroy(): void;
}

// ─── Room Persistence ─────────────────────────────────────────
export interface PersistentRoom {
  id: string;
  gameKey: GameKey;
  name: string;
  hostId: string;
  hostName: string;
  hostAvatar: string;
  stake: number;
  maxPlayers: number;
  isOpen: boolean;
  roomLevel: number;
  roomXp: number;
  roomMatches: number;
  bannedIds: string[];
  backgroundId?: string;
  announcement?: string;
  updatedAt: number;
}

// ─── Quick Match ──────────────────────────────────────────────
export interface QuickMatchResult {
  roomId: string;
  opponent: { id: string; username: string; avatar: string };
  isHost: boolean;
}

// ─── Economy Sync ─────────────────────────────────────────────
export interface EconomySyncParams {
  userId?: string | null;
  newCoins: number;
  deltaCoins?: number;
  matchResult?: {
    roomId: string;
    isWinner: boolean;
    stake: number;
    reward: number;
  };
}

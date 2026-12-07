/**
 * 🏠 Room System — Public Barrel Export
 *
 * Single entry point for all room, lobby, voice, quick-match, and persistence utilities.
 */

export * from './types';
export { getRoomClient, isRealtimeConfigured } from './roomClient';
export { VoiceManager, type VoiceStatus } from './voiceManager';
export { subscribeLobby, type LobbyHandle } from './lobby';
export { joinRoom } from './roomConnection';
export {
  joinQuickMatchQueue,
  joinCafeMatchmakingQueue,
  pickRealisticBots,
  REALISTIC_BOT_PROFILES,
  type QuickMatchStatus,
  type MatchmakingPlayer,
} from './quickMatch';
export {
  getOwnerRoomId,
  generateShortRoomCode,
  formatGameInviteMessage,
  buildInvitePayload,
  saveInviteToServer,
  loadRoomLocal,
  saveRoomLocal,
  fetchRoomFromServer,
  fetchRoomByCode,
  saveRoomToServer,
} from './roomPersistence';
export { calculateRoomLevel, syncEconomyToServer } from './roomEconomy';

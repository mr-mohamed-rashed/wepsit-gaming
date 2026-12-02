'use client';

import React from 'react';
import { RoomPeer, GameKey } from '@/lib/rooms';
import { getPlayerAvatar } from '@/lib/avatars';

interface RoomHeaderBarProps {
  roomId: string;
  roomName: string;
  hostName: string;
  hostAvatar: string;
  wallpaperImage: string;
  realtimeReady: boolean;
  isConnected: boolean;
  peers: RoomPeer[];
  totalDiamonds: number;
  rocketProgress: number;
  activeMode: GameKey;
  isHost: boolean;
  onSwitchToChat: () => void;
  onOpenGames: () => void;
  onOpenInfo: () => void;
  onExit: () => void;
  lang: 'ar' | 'en';
}

export function RoomHeaderBar({
  roomId,
  roomName,
  hostName,
  hostAvatar,
  wallpaperImage,
  realtimeReady,
  isConnected,
  peers,
  totalDiamonds,
  rocketProgress,
  activeMode,
  isHost,
  onSwitchToChat,
  onOpenGames,
  onOpenInfo,
  onExit,
  lang,
}: RoomHeaderBarProps) {
  return (
    <div className="relative z-10 px-3 pt-3 pb-2 space-y-2">
      <div className="flex items-center justify-between gap-2">
        {/* Right side (RTL): Room Cover + Name + ID */}
        <button
          onClick={onOpenInfo}
          className="flex items-center gap-2 rounded-full bg-black/40 backdrop-blur-md border border-white/10 pl-3 pr-1.5 py-1 hover:bg-black/55 transition max-w-[55%]"
        >
          <img
            src={getPlayerAvatar(hostName, hostAvatar) || wallpaperImage}
            alt={roomName}
            className="h-9 w-9 rounded-xl object-cover border border-amber-400/60 shrink-0"
          />
          <div className="text-right min-w-0">
            <div className="text-xs font-extrabold text-white truncate">{roomName}</div>
            <div className="text-[10px] text-slate-300 font-mono flex items-center gap-1">
              <span
                className={`inline-block h-1.5 w-1.5 rounded-full ${
                  !realtimeReady
                    ? 'bg-red-500'
                    : isConnected
                      ? 'bg-emerald-400'
                      : 'bg-amber-400 animate-pulse'
                }`}
              />
              <span>
                {!realtimeReady
                  ? lang === 'ar'
                    ? 'أوفلاين'
                    : 'Offline'
                  : isConnected
                    ? `ID ${roomId.slice(-6)}`
                    : lang === 'ar'
                      ? 'جاري الاتصال...'
                      : 'Connecting...'}
              </span>
            </div>
          </div>
        </button>

        {/* Center: Top Supporters / Crown Avatars */}
        <div className="flex items-center -space-x-2 space-x-reverse">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="relative h-7 w-7 rounded-full bg-slate-800/80 border border-amber-400/50 flex items-center justify-center text-[10px]"
            >
              <span className="absolute -top-2 text-[10px]">👑</span>
              {peers[i] ? (
                <img
                  src={getPlayerAvatar(peers[i].username, peers[i].avatar)}
                  alt={peers[i].username}
                  className="h-full w-full rounded-full object-cover"
                />
              ) : (
                <span className="text-white/40">•</span>
              )}
            </div>
          ))}
        </div>

        {/* Left side (RTL): More & Power Exit */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={onOpenInfo}
            className="h-8 w-8 rounded-full bg-black/40 border border-white/10 text-white flex items-center justify-center text-sm hover:bg-black/60"
            title={lang === 'ar' ? 'إعدادات الغرفة' : 'Room Settings'}
          >
            •••
          </button>
          <button
            onClick={onExit}
            className="h-8 w-8 rounded-full bg-black/40 border border-white/10 text-white flex items-center justify-center text-sm hover:bg-red-500/70 transition"
            title={lang === 'ar' ? 'مغادرة الغرفة' : 'Leave Room'}
          >
            ⏻
          </button>
        </div>
      </div>

      {/* Sub-header: Trophy / Diamonds / Mode Pill / Rocket Progress */}
      <div className="flex items-center justify-between gap-1.5 text-[11px]">
        <div className="flex items-center gap-1.5">
          <span className="px-2 py-0.5 rounded-full bg-black/40 border border-white/10 text-amber-300 font-bold">
            🏆 {totalDiamonds}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-black/40 border border-white/10 text-cyan-300 font-bold">
            👥 {Math.max(1, peers.length)}
          </span>
          {isHost ? (
            <button
              type="button"
              onClick={activeMode === 'voice_chat' ? onOpenGames : onSwitchToChat}
              className={`px-2.5 py-0.5 rounded-full border font-bold transition flex items-center gap-1 cursor-pointer ${
                activeMode === 'voice_chat'
                  ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200 hover:bg-emerald-500/35'
                  : 'bg-purple-500/25 border-purple-400/50 text-purple-200 hover:bg-purple-500/40'
              }`}
              title={
                activeMode === 'voice_chat'
                  ? lang === 'ar'
                    ? 'اضغط للتحويل لمود اللعب'
                    : 'Switch to Game Mode'
                  : lang === 'ar'
                    ? 'اضغط للرجوع لمود الدردشة'
                    : 'Switch back to Chat Mode'
              }
            >
              {activeMode === 'voice_chat'
                ? lang === 'ar'
                  ? '🎙️ دردشة ⇄'
                  : '🎙️ Chat ⇄'
                : lang === 'ar'
                  ? `🎮 لعب (${activeMode}) ⇄`
                  : `🎮 ${activeMode} ⇄`}
            </button>
          ) : (
            <span className="px-2 py-0.5 rounded-full bg-black/40 border border-white/10 text-slate-200 font-bold">
              {activeMode === 'voice_chat'
                ? lang === 'ar'
                  ? '🎙️ دردشة'
                  : '🎙️ Chat'
                : `🎮 ${activeMode}`}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/40 border border-white/10">
          <span className="text-xs">🚀</span>
          <div className="w-16 h-1.5 rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-pink-500 to-amber-400 transition-all duration-300"
              style={{ width: `${rocketProgress}%` }}
            />
          </div>
          <span className="text-[10px] font-bold text-white/80">{rocketProgress}%</span>
        </div>
      </div>
    </div>
  );
}

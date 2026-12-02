'use client';

import React from 'react';
import { getPlayerAvatar } from '@/lib/avatars';

export interface MicSeatOccupant {
  id: string;
  username: string;
  avatar: string;
  isMuted: boolean;
}

interface MicSeatsGridProps {
  micSeats: Record<number, MicSeatOccupant | null>;
  sessionPeerId: string;
  compactMicBar: boolean;
  onToggleCompact: () => void;
  onSeatClick: (slotIndex: number) => void;
  peersCount: number;
  isHost: boolean;
  micMode: 'all' | 'approval';
  onToggleMicMode: () => void;
  lang: 'ar' | 'en';
}

export function MicSeatsGrid({
  micSeats,
  sessionPeerId,
  compactMicBar,
  onToggleCompact,
  onSeatClick,
  peersCount,
  isHost,
  micMode,
  onToggleMicMode,
  lang,
}: MicSeatsGridProps) {
  const renderMicSlot = (slotIndex: number, size: 'lg' | 'md' | 'sm') => {
    const occupant = micSeats[slotIndex];
    const isMe = occupant?.id === sessionPeerId;
    const dim = size === 'lg' ? 'h-16 w-16' : size === 'md' ? 'h-14 w-14' : 'h-9 w-9';

    return (
      <button
        key={slotIndex}
        onClick={() => onSeatClick(slotIndex)}
        className="flex flex-col items-center gap-1 group focus:outline-none"
      >
        <div
          className={`relative ${dim} rounded-full flex items-center justify-center transition-all ${
            occupant
              ? isMe
                ? 'ring-2 ring-emerald-400 shadow-[0_0_15px_rgba(52,211,153,0.5)]'
                : 'ring-2 ring-amber-400/70'
              : 'bg-slate-900/55 border border-white/15 hover:bg-white/15'
          }`}
        >
          {occupant ? (
            <>
              <img
                src={getPlayerAvatar(occupant.username, occupant.avatar)}
                alt={occupant.username}
                className="h-full w-full rounded-full object-cover"
              />
              <span
                className={`absolute -bottom-0.5 -right-0.5 h-4 w-4 rounded-full flex items-center justify-center text-[9px] border border-slate-900 ${
                  occupant.isMuted ? 'bg-red-500 text-white' : 'bg-emerald-500 text-white'
                }`}
              >
                {occupant.isMuted ? '🔇' : '🎙️'}
              </span>
            </>
          ) : (
            <span className={`${size === 'sm' ? 'text-xs' : 'text-lg'} text-white/60 font-light`}>
              +
            </span>
          )}
        </div>
        <span className="text-[10px] text-white/75 font-semibold max-w-[54px] truncate">
          {occupant ? occupant.username : slotIndex}
        </span>
      </button>
    );
  };

  return (
    <div className="relative z-10 px-3 pt-1 pb-2">
      {compactMicBar ? (
        <div className="flex items-center justify-between gap-1 rounded-2xl bg-black/35 backdrop-blur-md border border-white/10 px-2 py-1.5 overflow-x-auto">
          {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((idx) => renderMicSlot(idx, 'sm'))}
        </div>
      ) : (
        <div className="space-y-2.5 py-1">
          <div className="flex justify-center">{renderMicSlot(0, 'lg')}</div>
          <div className="grid grid-cols-4 gap-2">
            {[1, 2, 3, 4].map((idx) => renderMicSlot(idx, 'md'))}
          </div>
          <div className="grid grid-cols-4 gap-2">
            {[5, 6, 7, 8].map((idx) => renderMicSlot(idx, 'md'))}
          </div>
        </div>
      )}

      {/* Online Strip + Expand/Collapse Mic Bar Toggle */}
      <div className="mt-2 flex items-center justify-between rounded-xl bg-black/35 backdrop-blur-sm border border-white/10 px-2.5 py-1.5">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded-lg bg-emerald-500/20 text-emerald-300 text-[11px] font-bold">
            👤 {Math.max(1, peersCount)}
          </span>
          {isHost && (
            <button
              onClick={onToggleMicMode}
              className="px-2 py-0.5 rounded-lg bg-white/10 text-[10px] font-bold text-slate-200 hover:bg-white/20"
            >
              {micMode === 'all'
                ? lang === 'ar'
                  ? '🎙️ مايك حر'
                  : '🎙️ Open Mic'
                : lang === 'ar'
                  ? '✋ بموافقة'
                  : '✋ Approval'}
            </button>
          )}
        </div>

        <button
          onClick={onToggleCompact}
          className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-xs font-bold transition"
          title={
            compactMicBar
              ? lang === 'ar'
                ? 'توسيع المايكات'
                : 'Expand Mics'
              : lang === 'ar'
                ? 'تصغير المايكات'
                : 'Collapse Mics'
          }
        >
          {compactMicBar ? '⤢' : '⤡'}
        </button>
      </div>
    </div>
  );
}

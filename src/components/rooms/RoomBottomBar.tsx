'use client';

import React from 'react';
import { PlayStationIcon } from './PlayStationIcon';

const QUICK_EMOJIS = ['😂', '🔥', '❤️', '👏', '🎉', '👑', '😎', '🥳'];

interface RoomBottomBarProps {
  chatInput: string;
  onChangeChatInput: (val: string) => void;
  onSendChat: (e?: React.FormEvent) => void;
  showEmojiPicker: boolean;
  onToggleEmojiPicker: () => void;
  onPickEmoji: (emoji: string) => void;
  isMicLive: boolean;
  onToggleMic: () => void;
  onOpenGames: () => void;
  onOpenGifts: () => void;
  lang: 'ar' | 'en';
}

export function RoomBottomBar({
  chatInput,
  onChangeChatInput,
  onSendChat,
  showEmojiPicker,
  onToggleEmojiPicker,
  onPickEmoji,
  isMicLive,
  onToggleMic,
  onOpenGames,
  onOpenGifts,
  lang,
}: RoomBottomBarProps) {
  return (
    <>
      {showEmojiPicker && (
        <div className="relative z-20 mx-3 mb-2 p-2 rounded-2xl bg-slate-900/95 border border-white/15 flex items-center justify-around">
          {QUICK_EMOJIS.map((em) => (
            <button
              key={em}
              onClick={() => onPickEmoji(em)}
              className="text-xl hover:scale-125 transition"
            >
              {em}
            </button>
          ))}
        </div>
      )}

      <div className="relative z-10 px-3 pb-4 pt-2 bg-gradient-to-t from-black/85 via-black/55 to-transparent">
        <div className="flex items-center gap-2">
          <form onSubmit={onSendChat} className="flex-1 min-w-0">
            <input
              value={chatInput}
              onChange={(e) => onChangeChatInput(e.target.value)}
              placeholder={lang === 'ar' ? 'قل شيئاً...' : 'Say something...'}
              className="w-full rounded-full bg-white/15 border border-white/15 px-3.5 py-2 text-xs text-white placeholder:text-white/60 focus:outline-none focus:border-purple-400"
            />
          </form>

          <button
            type="button"
            onClick={onToggleEmojiPicker}
            className="h-10 w-10 shrink-0 rounded-full bg-white/15 border border-white/10 flex items-center justify-center text-lg hover:bg-white/25 transition"
            title="Emoji"
          >
            😄
          </button>

          <button
            type="button"
            onClick={onToggleMic}
            className={`h-10 w-10 shrink-0 rounded-full border flex items-center justify-center text-lg transition ${
              isMicLive
                ? 'bg-emerald-500 border-emerald-300 text-white shadow-[0_0_15px_rgba(16,185,129,0.6)]'
                : 'bg-white/15 border-white/10 text-white hover:bg-white/25'
            }`}
            title={lang === 'ar' ? 'المايك' : 'Microphone'}
          >
            {isMicLive ? '🎙️' : '🔇'}
          </button>

          <button
            type="button"
            onClick={onOpenGames}
            className="h-11 w-11 shrink-0 rounded-full bg-gradient-to-br from-indigo-600/80 to-purple-700/80 border border-purple-400/50 flex items-center justify-center shadow-[0_0_18px_rgba(139,92,246,0.5)] hover:scale-105 active:scale-95 transition"
            title={lang === 'ar' ? 'ألعاب الغرفة' : 'Room Games'}
          >
            <PlayStationIcon size={30} />
          </button>

          <button
            type="button"
            onClick={onOpenGifts}
            className="h-11 w-11 shrink-0 rounded-full bg-gradient-to-br from-amber-500 to-pink-600 border border-amber-300/60 flex items-center justify-center text-xl shadow-[0_0_18px_rgba(245,158,11,0.45)] hover:scale-105 active:scale-95 transition"
            title={lang === 'ar' ? 'الهدايا' : 'Gifts'}
          >
            🎁
          </button>
        </div>
      </div>
    </>
  );
}

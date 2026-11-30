'use client';

import React from 'react';
import { GAMES_CONFIG, GameConfig } from '@/config/gamesConfig';
import { PlayStationIcon } from './PlayStationIcon';

interface RoomGamesDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectGame: (game: GameConfig) => void;
  lang?: 'ar' | 'en';
}

export function RoomGamesDrawer({
  isOpen,
  onClose,
  onSelectGame,
  lang = 'ar',
}: RoomGamesDrawerProps) {
  if (!isOpen) return null;

  const readyGames = GAMES_CONFIG.filter((g) => g.status === 'ready');

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-sm animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-t-3xl bg-gradient-to-b from-slate-900 via-[#151828] to-[#0d101c] border-t border-purple-500/40 p-5 pb-7 shadow-[0_-15px_50px_rgba(124,58,237,0.35)]"
        dir={lang === 'ar' ? 'rtl' : 'ltr'}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle */}
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-white/20" />

        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <PlayStationIcon size={32} />
            <div>
              <h3 className="text-base font-extrabold text-white">
                {lang === 'ar' ? 'ألعاب الغرفة' : 'Room Games'}
              </h3>
              <p className="text-[11px] text-slate-400">
                {lang === 'ar'
                  ? 'اختر لعبة لبدء التحدي مع المتواجدين في الغرفة'
                  : 'Pick a game to play with everyone in the room'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="h-8 w-8 rounded-full bg-white/10 text-slate-300 hover:bg-white/20 flex items-center justify-center text-sm"
          >
            ✕
          </button>
        </div>

        {/* Games Grid */}
        <div className="grid grid-cols-2 gap-3 max-h-[55vh] overflow-y-auto pr-0.5">
          {readyGames.map((game) => (
            <button
              key={game.id}
              onClick={() => onSelectGame(game)}
              className="group relative overflow-hidden rounded-2xl border border-white/10 bg-white/5 hover:border-purple-400/70 hover:bg-purple-500/15 transition-all text-right p-2.5 flex flex-col gap-2"
            >
              <div className="relative h-24 w-full overflow-hidden rounded-xl bg-slate-800">
                <img
                  src={game.image}
                  alt={lang === 'ar' ? game.titleAr : game.titleEn}
                  className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                <span className="absolute bottom-1.5 right-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-600/85 text-white">
                  {lang === 'ar' ? game.badgeAr : game.badgeEn}
                </span>
              </div>
              <div className="px-0.5">
                <div className="text-xs font-bold text-white line-clamp-1">
                  {lang === 'ar' ? game.titleAr : game.titleEn}
                </div>
                <div className="text-[10px] text-emerald-400 font-semibold mt-0.5">
                  {lang === 'ar' ? 'العب الآن ▶' : 'Play Now ▶'}
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

'use client';

import React from 'react';

export interface GameLetterStageProps {
  activeCount: number; // 0..6 as each game letter lands
  assembled: boolean;  // true when all 6 letters lock together
  lang: 'ar' | 'en';
}

/* ---------- Individual High-Craft Game SVG Emblems ---------- */

function ChessEmblem({ active }: { active: boolean }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={`w-8 h-8 sm:w-11 sm:h-11 drop-shadow-[0_0_12px_rgba(251,191,36,0.75)] transition-transform duration-700 ${
        active ? 'scale-100' : 'scale-0'
      }`}
    >
      <defs>
        <linearGradient id="chessGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="50%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
      </defs>
      {/* Checkered mini base */}
      <rect x="12" y="50" width="40" height="7" rx="2.5" fill="#1e293b" stroke="#fbbf24" strokeWidth="1.5" />
      <rect x="16" y="51.5" width="8" height="4" fill="#fbbf24" opacity="0.85" />
      <rect x="32" y="51.5" width="8" height="4" fill="#fbbf24" opacity="0.85" />
      {/* Royal King / Crown silhouette */}
      <path
        d="M32 6v8M28 10h8M22 22c0-4 4.5-6 10-6s10 2 10 6l-3 12H25l-3-12z"
        fill="url(#chessGold)"
        stroke="#fef3c7"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path d="M23 34h18l3 14H20l3-14z" fill="url(#chessGold)" stroke="#fef3c7" strokeWidth="1.3" />
      <circle cx="32" cy="25" r="2.3" fill="#0f172a" />
    </svg>
  );
}

function BilliardEmblem({ active }: { active: boolean }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={`w-8 h-8 sm:w-11 sm:h-11 drop-shadow-[0_0_14px_rgba(34,211,238,0.75)] transition-transform duration-700 ${
        active ? 'scale-100' : 'scale-0'
      }`}
    >
      <defs>
        <radialGradient id="ball8Grad" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#475569" />
          <stop offset="45%" stopColor="#0f172a" />
          <stop offset="100%" stopColor="#020617" />
        </radialGradient>
        <linearGradient id="cueStreak" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor="#22d3ee" stopOpacity="0" />
          <stop offset="100%" stopColor="#fde047" />
        </linearGradient>
      </defs>
      {/* Cue stick streak */}
      <line x1="6" y1="56" x2="26" y2="38" stroke="url(#cueStreak)" strokeWidth="3.5" strokeLinecap="round" />
      {/* Glossy 8-Ball */}
      <circle cx="34" cy="30" r="21" fill="url(#ball8Grad)" stroke="#38bdf8" strokeWidth="1.8" />
      <ellipse cx="27" cy="20" rx="6" ry="3.2" transform="rotate(-28 27 20)" fill="#ffffff" opacity="0.35" />
      <circle cx="35" cy="31" r="8.5" fill="#f8fafc" />
      <text
        x="35"
        y="34.5"
        textAnchor="middle"
        fontSize="11.5"
        fontWeight="900"
        fill="#020617"
        fontFamily="system-ui, sans-serif"
      >
        8
      </text>
    </svg>
  );
}

function UnoEmblem({ active }: { active: boolean }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={`w-8 h-8 sm:w-11 sm:h-11 drop-shadow-[0_0_12px_rgba(244,63,94,0.75)] transition-transform duration-700 ${
        active ? 'scale-100' : 'scale-0'
      }`}
    >
      {/* Back Blue Card */}
      <g transform="rotate(-14 32 34)">
        <rect x="16" y="10" width="26" height="38" rx="4.5" fill="#0284c7" stroke="#f8fafc" strokeWidth="1.8" />
        <ellipse cx="29" cy="29" rx="9" ry="13" transform="rotate(20 29 29)" fill="#38bdf8" opacity="0.5" />
      </g>
      {/* Middle Yellow Card */}
      <g transform="rotate(14 32 34)">
        <rect x="22" y="10" width="26" height="38" rx="4.5" fill="#eab308" stroke="#f8fafc" strokeWidth="1.8" />
        <ellipse cx="35" cy="29" rx="9" ry="13" transform="rotate(20 35 29)" fill="#fef08a" opacity="0.55" />
      </g>
      {/* Front Red +4 Card */}
      <rect x="19" y="11" width="26" height="39" rx="4.5" fill="#e11d48" stroke="#ffffff" strokeWidth="2" />
      <ellipse cx="32" cy="30.5" rx="9.5" ry="14" transform="rotate(22 32 30.5)" fill="#0f172a" stroke="#fde047" strokeWidth="1.2" />
      <text
        x="32"
        y="34"
        textAnchor="middle"
        fontSize="12"
        fontWeight="900"
        fill="#fde047"
        fontFamily="system-ui, sans-serif"
      >
        +4
      </text>
    </svg>
  );
}

function DominoEmblem({ active }: { active: boolean }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={`w-8 h-8 sm:w-11 sm:h-11 drop-shadow-[0_0_12px_rgba(168,85,247,0.75)] transition-transform duration-700 ${
        active ? 'scale-100' : 'scale-0'
      }`}
    >
      {/* Tilted back tile */}
      <g transform="rotate(-12 24 34)">
        <rect x="10" y="12" width="22" height="40" rx="4" fill="#1e1b4b" stroke="#c084fc" strokeWidth="1.6" />
        <line x1="12" y1="32" x2="30" y2="32" stroke="#c084fc" strokeWidth="1.2" />
        <circle cx="21" cy="22" r="2.3" fill="#fde047" />
        <circle cx="16" cy="39" r="2" fill="#fde047" />
        <circle cx="26" cy="45" r="2" fill="#fde047" />
      </g>
      {/* Front obsidian-gold double-six tile */}
      <g transform="rotate(8 40 34)">
        <rect x="29" y="10" width="24" height="43" rx="4.5" fill="#090d16" stroke="#fbbf24" strokeWidth="2" />
        <line x1="32" y1="31.5" x2="50" y2="31.5" stroke="#fbbf24" strokeWidth="1.4" />
        <circle cx="36" cy="17" r="2.1" fill="#fef08a" />
        <circle cx="46" cy="17" r="2.1" fill="#fef08a" />
        <circle cx="41" cy="24" r="2.1" fill="#fef08a" />
        <circle cx="36" cy="39" r="2.1" fill="#38bdf8" />
        <circle cx="46" cy="39" r="2.1" fill="#38bdf8" />
        <circle cx="36" cy="46" r="2.1" fill="#38bdf8" />
        <circle cx="46" cy="46" r="2.1" fill="#38bdf8" />
      </g>
    </svg>
  );
}

function LudoEmblem({ active }: { active: boolean }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={`w-8 h-8 sm:w-11 sm:h-11 drop-shadow-[0_0_12px_rgba(52,211,153,0.75)] transition-transform duration-700 ${
        active ? 'scale-100' : 'scale-0'
      }`}
    >
      {/* Ludo Die */}
      <g transform="rotate(-10 22 24)">
        <rect x="8" y="10" width="24" height="24" rx="5" fill="#f8fafc" stroke="#10b981" strokeWidth="2" />
        <circle cx="14.5" cy="16.5" r="2.1" fill="#0f172a" />
        <circle cx="25.5" cy="16.5" r="2.1" fill="#0f172a" />
        <circle cx="20" cy="22" r="2.1" fill="#e11d48" />
        <circle cx="14.5" cy="27.5" r="2.1" fill="#0f172a" />
        <circle cx="25.5" cy="27.5" r="2.1" fill="#0f172a" />
      </g>
      {/* 4-color Ludo Pawn */}
      <circle cx="43" cy="22" r="7.5" fill="#10b981" stroke="#ecfdf5" strokeWidth="1.8" />
      <path d="M35 31h16l5 22H30l5-22z" fill="#059669" stroke="#ecfdf5" strokeWidth="1.6" strokeLinejoin="round" />
      {/* Quadrant ring */}
      <rect x="31" y="47" width="6" height="5" fill="#ef4444" />
      <rect x="37" y="47" width="6" height="5" fill="#3b82f6" />
      <rect x="43" y="47" width="6" height="5" fill="#eab308" />
      <rect x="49" y="47" width="6" height="5" fill="#22c55e" />
    </svg>
  );
}

function EstimationEmblem({ active }: { active: boolean }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={`w-8 h-8 sm:w-11 sm:h-11 drop-shadow-[0_0_12px_rgba(251,146,60,0.75)] transition-transform duration-700 ${
        active ? 'scale-100' : 'scale-0'
      }`}
    >
      {/* Back Heart Card */}
      <g transform="rotate(-14 28 34)">
        <rect x="13" y="11" width="25" height="38" rx="4" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.5" />
        <text x="19" y="23" fontSize="11" fill="#e11d48" fontWeight="900">
          ♥
        </text>
      </g>
      {/* Front Ace of Spades */}
      <g transform="rotate(8 38 34)">
        <rect x="24" y="10" width="27" height="41" rx="4.5" fill="#0f172a" stroke="#fbbf24" strokeWidth="2" />
        <text x="29" y="21" fontSize="10" fontWeight="900" fill="#fde047">
          A
        </text>
        <text x="37.5" y="37" textAnchor="middle" fontSize="20" fill="#f8fafc">
          ♠
        </text>
        <text x="45" y="46" textAnchor="end" fontSize="9" fill="#fbbf24">
          ♦
        </text>
      </g>
    </svg>
  );
}

/* ---------- Letter Choreography Metadata ---------- */

interface LetterDef {
  char: string;
  gameAr: string;
  gameEn: string;
  gradient: string;
  glow: string;
  borderGlow: string;
  enterTransform: string;
  renderEmblem: (active: boolean) => React.ReactNode;
}

const LETTERS: LetterDef[] = [
  {
    char: 'M',
    gameAr: 'شطرنج',
    gameEn: 'CHESS',
    gradient: 'from-amber-200 via-yellow-400 to-amber-600',
    glow: 'drop-shadow-[0_0_22px_rgba(251,191,36,0.55)]',
    borderGlow: 'border-amber-400/40 bg-amber-500/10',
    enterTransform: '-translate-y-16 -translate-x-6 rotate-[-14deg] scale-50',
    renderEmblem: (active) => <ChessEmblem active={active} />,
  },
  {
    char: 'Y',
    gameAr: 'بلياردو',
    gameEn: 'BILLIARDS',
    gradient: 'from-cyan-200 via-sky-400 to-emerald-400',
    glow: 'drop-shadow-[0_0_22px_rgba(56,189,248,0.55)]',
    borderGlow: 'border-cyan-400/40 bg-cyan-500/10',
    enterTransform: 'translate-y-14 translate-x-6 rotate-[18deg] scale-50',
    renderEmblem: (active) => <BilliardEmblem active={active} />,
  },
  {
    char: 'T',
    gameAr: 'أونو',
    gameEn: 'UNO',
    gradient: 'from-rose-300 via-red-400 to-amber-300',
    glow: 'drop-shadow-[0_0_22px_rgba(244,63,94,0.55)]',
    borderGlow: 'border-rose-400/40 bg-rose-500/10',
    enterTransform: '-translate-y-14 rotate-[12deg] scale-50',
    renderEmblem: (active) => <UnoEmblem active={active} />,
  },
  {
    char: 'H',
    gameAr: 'دومينو',
    gameEn: 'DOMINO',
    gradient: 'from-purple-200 via-fuchsia-400 to-indigo-400',
    glow: 'drop-shadow-[0_0_22px_rgba(192,132,252,0.55)]',
    borderGlow: 'border-purple-400/40 bg-purple-500/10',
    enterTransform: 'translate-y-16 rotate-[-12deg] scale-50',
    renderEmblem: (active) => <DominoEmblem active={active} />,
  },
  {
    char: 'I',
    gameAr: 'لودو',
    gameEn: 'LUDO',
    gradient: 'from-emerald-200 via-teal-400 to-lime-300',
    glow: 'drop-shadow-[0_0_22px_rgba(52,211,153,0.55)]',
    borderGlow: 'border-emerald-400/40 bg-emerald-500/10',
    enterTransform: '-translate-y-16 scale-50',
    renderEmblem: (active) => <LudoEmblem active={active} />,
  },
  {
    char: 'C',
    gameAr: 'استميشن',
    gameEn: 'ESTIMATION',
    gradient: 'from-orange-200 via-amber-400 to-rose-400',
    glow: 'drop-shadow-[0_0_22px_rgba(251,146,60,0.55)]',
    borderGlow: 'border-orange-400/40 bg-orange-500/10',
    enterTransform: 'translate-x-10 translate-y-10 rotate-[16deg] scale-50',
    renderEmblem: (active) => <EstimationEmblem active={active} />,
  },
];

export function GameLetterStage({ activeCount, assembled, lang }: GameLetterStageProps) {
  return (
    <div className="relative flex flex-col items-center justify-center w-full select-none">
      {/* Assembled Shockwave Ring */}
      {assembled && (
        <div
          className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 mx-auto w-72 h-28 sm:w-[540px] sm:h-40 rounded-full border-2 border-amber-300/60"
          style={{ animation: 'mythicShockwave 950ms cubic-bezier(0.16, 1, 0.3, 1) forwards' }}
        />
      )}

      {/* 6-Game Forged Letters: M Y T H I C */}
      <div className="relative flex items-end justify-center gap-1.5 sm:gap-3.5 md:gap-5 px-2">
        {LETTERS.map((item, idx) => {
          const isLanded = idx < activeCount;
          return (
            <div
              key={item.char}
              className={`relative flex flex-col items-center transition-all duration-500 ease-[cubic-bezier(0.22,1.28,0.36,1)] ${
                isLanded ? 'opacity-100 translate-x-0 translate-y-0 rotate-0 scale-100' : `opacity-0 ${item.enterTransform}`
              }`}
            >
              {/* Floating Game Piece Crown above each letter */}
              <div
                className="mb-1 sm:mb-1.5"
                style={{
                  animation: assembled
                    ? `${idx % 2 === 0 ? 'pieceFloatA' : 'pieceFloatB'} ${3.1 + idx * 0.22}s ease-in-out infinite`
                    : undefined,
                }}
              >
                {item.renderEmblem(isLanded)}
              </div>

              {/* Sculpted Letter Tile */}
              <div
                className={`relative px-2 py-1 sm:px-3.5 sm:py-1.5 rounded-xl sm:rounded-2xl border backdrop-blur-md transition-all duration-500 ${
                  assembled ? `${item.borderGlow} shadow-[0_0_28px_rgba(56,189,248,0.22)]` : 'border-white/10 bg-slate-900/50'
                }`}
              >
                <span
                  className={`block text-4xl sm:text-6xl md:text-7xl font-black tracking-tight bg-gradient-to-b ${item.gradient} bg-clip-text text-transparent ${item.glow}`}
                  style={{
                    animation: assembled ? `letterPulse 2.8s ease-in-out ${idx * 0.12}s infinite` : undefined,
                  }}
                >
                  {item.char}
                </span>

                {/* Subtle game tag under each letter */}
                <span className="block text-[8px] sm:text-[10px] font-extrabold tracking-wider text-slate-300/80 text-center -mt-1">
                  {lang === 'ar' ? item.gameAr : item.gameEn}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* GAMES PORTAL + Arabic Brand Title */}
      <div
        className={`mt-4 sm:mt-6 flex flex-col items-center transition-all duration-700 ${
          assembled ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-6 scale-90'
        }`}
      >
        <div className="flex items-center gap-3 sm:gap-4">
          <span className="h-[1.5px] w-8 sm:w-16 bg-gradient-to-r from-transparent via-amber-400 to-cyan-300 rounded-full" />
          <div className="relative overflow-hidden px-3 py-1 rounded-lg">
            <span className="text-base sm:text-2xl md:text-3xl font-black tracking-[0.28em] sm:tracking-[0.38em] bg-gradient-to-r from-cyan-200 via-white to-amber-300 bg-clip-text text-transparent">
              GAMES PORTAL
            </span>
            {assembled && (
              <div
                className="pointer-events-none absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/45 to-transparent skew-x-[-20deg]"
                style={{ animation: 'portalSheen 2.4s ease-in-out infinite' }}
              />
            )}
          </div>
          <span className="h-[1.5px] w-8 sm:w-16 bg-gradient-to-l from-transparent via-amber-400 to-cyan-300 rounded-full" />
        </div>

        <p
          dir={lang === 'ar' ? 'rtl' : 'ltr'}
          className="mt-2 text-xs sm:text-base font-extrabold tracking-wide text-amber-200/95 drop-shadow-[0_0_10px_rgba(251,191,36,0.45)]"
        >
          {lang === 'ar'
            ? 'بوابة ألعاب ميثك • حيث تجتمع الأساطير'
            : 'MYTHIC GAMES PORTAL • WHERE LEGENDS PLAY'}
        </p>
      </div>

      <style jsx>{`
        @keyframes mythicShockwave {
          0% {
            transform: translateY(-50%) scale(0.45);
            opacity: 0.95;
          }
          100% {
            transform: translateY(-50%) scale(1.75);
            opacity: 0;
          }
        }
        @keyframes pieceFloatA {
          0%, 100% {
            transform: translateY(0px) rotate(0deg);
          }
          50% {
            transform: translateY(-7px) rotate(5deg);
          }
        }
        @keyframes pieceFloatB {
          0%, 100% {
            transform: translateY(0px) rotate(0deg);
          }
          50% {
            transform: translateY(-6px) rotate(-5deg);
          }
        }
        @keyframes letterPulse {
          0%, 100% {
            filter: brightness(1);
          }
          50% {
            filter: brightness(1.18);
          }
        }
        @keyframes portalSheen {
          0% {
            left: -60%;
          }
          55%, 100% {
            left: 140%;
          }
        }
      `}</style>
    </div>
  );
}

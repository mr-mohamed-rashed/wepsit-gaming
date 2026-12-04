'use client';

import React, { useState, useEffect, useRef } from 'react';

export interface CinematicIntroProps {
  onComplete: () => void;
  lang: string;
  isMuted: boolean;
}

/**
 * Dedicated Black-Transparent 3D Dice Intro for Ludo ("دخلة النرد الأسود الشفاف").
 * Plays when entering Ludo from the main hub card, distinct from the pre-match MythicSplashScreenIntro.
 */
export function LudoDiceIntro({ onComplete, lang, isMuted }: CinematicIntroProps) {
  const [isFadingOut, setIsFadingOut] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    if (!isMuted && typeof window !== 'undefined') {
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          if (ctx.state === 'suspended') ctx.resume().catch(() => {});
          const now = ctx.currentTime;

          // Deep glass dice roll + golden chime
          [0, 0.14, 0.28, 0.44].forEach((offset, i) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(160 - i * 15, now + offset);
            osc.frequency.exponentialRampToValueAtTime(55, now + offset + 0.06);
            g.gain.setValueAtTime(0.22, now + offset);
            g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.07);
            osc.connect(g);
            g.connect(ctx.destination);
            osc.start(now + offset);
            osc.stop(now + offset + 0.08);
          });

          [392.0, 523.25, 659.25, 783.99].forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + 0.65 + i * 0.08);
            g.gain.setValueAtTime(0.001, now + 0.65 + i * 0.08);
            g.gain.linearRampToValueAtTime(0.11, now + 0.7 + i * 0.08);
            g.gain.exponentialRampToValueAtTime(0.001, now + 1.35 + i * 0.08);
            osc.connect(g);
            g.connect(ctx.destination);
            osc.start(now + 0.65 + i * 0.08);
            osc.stop(now + 1.45 + i * 0.08);
          });
        }
      } catch {}
    }

    const fadeTimer = setTimeout(() => setIsFadingOut(true), 4150);
    const doneTimer = setTimeout(() => onComplete(), 4500);
    const start = Date.now();
    const pInterval = setInterval(() => {
      setProgress(Math.min(100, ((Date.now() - start) / 4500) * 100));
    }, 40);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
      clearInterval(pInterval);
    };
  }, [isMuted, onComplete]);

  const handleSkip = (e: React.MouseEvent) => {
    e.stopPropagation();
    onComplete();
  };

  return (
    <div
      onClick={handleSkip}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-gradient-to-br from-[#020617] via-[#090d1a] to-black overflow-hidden select-none cursor-pointer transition-opacity duration-350 ${
        isFadingOut ? 'opacity-0' : 'opacity-100'
      }`}
    >
      <style>{`
        @keyframes black-dice-spin {
          0% { transform: rotateX(0deg) rotateY(0deg) scale(0.7); }
          45% { transform: rotateX(220deg) rotateY(260deg) scale(1.12); }
          100% { transform: rotateX(345deg) rotateY(375deg) scale(1); }
        }
      `}</style>

      {/* Top progress bar */}
      <div className="absolute top-0 left-0 right-0 h-1 bg-slate-900/80 z-50 pointer-events-none">
        <div
          className="h-full bg-gradient-to-r from-amber-500 via-yellow-300 to-emerald-400 shadow-[0_0_12px_#f59e0b] transition-all duration-75 ease-linear"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Skip button */}
      <button
        type="button"
        onClick={handleSkip}
        className="absolute top-4 right-4 sm:top-6 sm:right-6 z-50 flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-900/80 hover:bg-slate-800 text-amber-400 border border-amber-500/40 text-xs font-black shadow-lg backdrop-blur-md cursor-pointer active:scale-95"
      >
        <span>{lang === 'ar' ? 'تخطي' : 'Skip'}</span>
        <span>⏭️</span>
      </button>

      {/* Ambient radial glow */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(251,191,36,0.16),transparent_60%)] pointer-events-none" />

      {/* Centerpiece: Large Translucent Black 3D Glass Die */}
      <div className="relative z-20 flex flex-col items-center gap-6" style={{ perspective: '700px' }}>
        <div className="relative flex items-center justify-center">
          <div className="absolute w-36 h-36 rounded-full bg-amber-500/20 blur-2xl animate-pulse" />
          <div
            className="w-24 h-24 sm:w-28 sm:h-28 relative"
            style={{
              transformStyle: 'preserve-3d',
              animation: 'black-dice-spin 3.2s cubic-bezier(0.22, 1, 0.36, 1) forwards',
            }}
          >
            {/* Front (6) */}
            <div
              className="absolute inset-0 rounded-2xl bg-black/70 backdrop-blur-md border-2 border-amber-400/85 shadow-[inset_0_0_18px_rgba(251,191,36,0.3)] p-3 grid grid-cols-2 grid-rows-3 justify-items-center items-center"
              style={{ transform: 'rotateY(0deg) translateZ(48px)' }}
            >
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="w-3.5 h-3.5 rounded-full bg-gradient-to-br from-amber-200 to-amber-500 shadow-[0_0_8px_#fbbf24]" />
              ))}
            </div>
            {/* Back (1) */}
            <div
              className="absolute inset-0 rounded-2xl bg-black/70 backdrop-blur-md border-2 border-amber-400/85 flex items-center justify-center"
              style={{ transform: 'rotateY(180deg) translateZ(48px)' }}
            >
              <div className="w-6 h-6 rounded-full bg-gradient-to-br from-rose-400 to-rose-600 shadow-[0_0_12px_#f43f5e]" />
            </div>
            {/* Top (2) */}
            <div
              className="absolute inset-0 rounded-2xl bg-black/70 backdrop-blur-md border-2 border-amber-400/85 p-3.5 flex flex-col justify-between"
              style={{ transform: 'rotateX(90deg) translateZ(48px)' }}
            >
              <div className="w-3.5 h-3.5 rounded-full bg-amber-300 self-start shadow-[0_0_8px_#fbbf24]" />
              <div className="w-3.5 h-3.5 rounded-full bg-amber-300 self-end shadow-[0_0_8px_#fbbf24]" />
            </div>
            {/* Bottom (5) */}
            <div
              className="absolute inset-0 rounded-2xl bg-black/70 backdrop-blur-md border-2 border-amber-400/85 p-3 grid grid-cols-3 grid-rows-3 justify-items-center items-center"
              style={{ transform: 'rotateX(-90deg) translateZ(48px)' }}
            >
              <div className="w-3 h-3 rounded-full bg-amber-300 col-start-1 row-start-1" />
              <div className="w-3 h-3 rounded-full bg-amber-300 col-start-3 row-start-1" />
              <div className="w-3 h-3 rounded-full bg-amber-300 col-start-2 row-start-2" />
              <div className="w-3 h-3 rounded-full bg-amber-300 col-start-1 row-start-3" />
              <div className="w-3 h-3 rounded-full bg-amber-300 col-start-3 row-start-3" />
            </div>
            {/* Right (3) */}
            <div
              className="absolute inset-0 rounded-2xl bg-black/70 backdrop-blur-md border-2 border-amber-400/85 p-3.5 flex flex-col justify-between"
              style={{ transform: 'rotateY(90deg) translateZ(48px)' }}
            >
              <div className="w-3.5 h-3.5 rounded-full bg-amber-300 self-start" />
              <div className="w-3.5 h-3.5 rounded-full bg-amber-300 self-center" />
              <div className="w-3.5 h-3.5 rounded-full bg-amber-300 self-end" />
            </div>
            {/* Left (4) */}
            <div
              className="absolute inset-0 rounded-2xl bg-black/70 backdrop-blur-md border-2 border-amber-400/85 p-3.5 grid grid-cols-2 grid-rows-2 justify-items-center items-center"
              style={{ transform: 'rotateY(-90deg) translateZ(48px)' }}
            >
              <div className="w-3.5 h-3.5 rounded-full bg-amber-300" />
              <div className="w-3.5 h-3.5 rounded-full bg-amber-300" />
              <div className="w-3.5 h-3.5 rounded-full bg-amber-300" />
              <div className="w-3.5 h-3.5 rounded-full bg-amber-300" />
            </div>
          </div>
        </div>

        <div className="text-center space-y-1.5">
          <h1 className="text-2xl sm:text-4xl font-black tracking-widest bg-gradient-to-r from-amber-200 via-yellow-400 to-amber-500 bg-clip-text text-transparent drop-shadow-[0_0_20px_rgba(251,191,36,0.5)]">
            {lang === 'ar' ? 'لودو اسبارك' : 'LUDO SPARKS'}
          </h1>
          <p className="text-xs sm:text-sm font-bold text-slate-300">
            {lang === 'ar' ? '🎲 عالم التحدي والإثارة — جهّز طاولتك!' : '🎲 Roll the Black Crystal Die & Conquer!'}
          </p>
        </div>

        {/* Luxury Golden/Crystal Loading Bar */}
        <div className="w-64 sm:w-80 space-y-1.5 pt-1">
          <div className="flex items-center justify-between text-[10px] sm:text-xs font-black px-1">
            <span className="text-amber-200/90">
              {lang === 'ar' ? 'جاري تجهيز الطاولة...' : 'Preparing Table...'}
            </span>
            <span className="text-amber-400 font-mono">{Math.round(progress)}%</span>
          </div>
          <div className="w-full h-3 rounded-full bg-slate-900/90 border border-amber-400/45 p-0.5 shadow-[0_0_18px_rgba(251,191,36,0.22)] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-600 via-yellow-300 to-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.85)] transition-all duration-75 ease-linear relative"
              style={{ width: `${progress}%` }}
            >
              <div className="absolute right-0 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-white shadow-[0_0_8px_#fff]" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { GameLetterStage } from './intro/GameLetterStage';
import { useIntroAudio } from './intro/useIntroAudio';

interface CinematicIntroProps {
  onComplete: () => void;
  lang?: 'ar' | 'en';
  isMuted?: boolean;
}

const TOTAL_DURATION_MS = 5800;

export function MythicSplashScreenIntro({
  onComplete,
  lang = 'ar',
  isMuted: initialMuted = false,
}: CinematicIntroProps) {
  const [muted, setMuted] = useState(initialMuted);
  const [fadingOut, setFadingOut] = useState(false);
  const [activeCount, setActiveCount] = useState(0);
  const [assembled, setAssembled] = useState(false);
  const [runId, setRunId] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sparkBurstQueueRef = useRef<{ xRatio: number; color: string }[]>([]);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const audio = useIntroAudio(muted);
  const audioRef = useRef(audio);
  audioRef.current = audio;

  const triggerExit = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    setFadingOut(true);
    setTimeout(() => {
      audioRef.current.cleanup();
      onCompleteRef.current();
    }, 520);
  }, []);

  // Unlock browser Web Audio on mount or first user gesture
  useEffect(() => {
    const unlock = () => {
      audioRef.current.ensureContext();
    };
    unlock();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Choreography timeline: 6 games forge M-Y-T-H-I-C then assemble GAMES PORTAL
  useEffect(() => {
    audioRef.current.resetSounds();
    setActiveCount(0);
    setAssembled(false);

    const schedule: Array<{
      delay: number;
      count: number;
      xRatio: number;
      color: string;
      sound: () => void;
    }> = [
      { delay: 180, count: 1, xRatio: 0.22, color: '251, 191, 36', sound: () => audioRef.current.playChessClack() },
      { delay: 540, count: 2, xRatio: 0.33, color: '56, 189, 248', sound: () => audioRef.current.playBilliardClick() },
      { delay: 900, count: 3, xRatio: 0.44, color: '244, 63, 94', sound: () => audioRef.current.playCardSnap() },
      { delay: 1260, count: 4, xRatio: 0.56, color: '192, 132, 252', sound: () => audioRef.current.playDominoClack() },
      { delay: 1620, count: 5, xRatio: 0.67, color: '52, 211, 153', sound: () => audioRef.current.playDicePop() },
      { delay: 1980, count: 6, xRatio: 0.78, color: '251, 146, 60', sound: () => audioRef.current.playCardDeal() },
    ];

    const timers: ReturnType<typeof setTimeout>[] = [];

    for (const step of schedule) {
      timers.push(
        setTimeout(() => {
          setActiveCount(step.count);
          sparkBurstQueueRef.current.push({ xRatio: step.xRatio, color: step.color });
          step.sound();
        }, step.delay)
      );
    }

    timers.push(
      setTimeout(() => {
        setAssembled(true);
        sparkBurstQueueRef.current.push({ xRatio: 0.5, color: '253, 224, 71' });
        audioRef.current.playFinaleChord();
      }, 2420)
    );

    timers.push(
      setTimeout(() => {
        triggerExit();
      }, TOTAL_DURATION_MS)
    );

    return () => {
      timers.forEach(clearTimeout);
    };
  }, [runId, triggerExit]);

  // 60fps Arena Stardust + Impact Spark Bursts
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const dust = Array.from({ length: 75 }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: Math.random() * 1.8 + 0.5,
      vx: (Math.random() - 0.5) * 0.35,
      vy: -Math.random() * 0.45 - 0.12,
      alpha: Math.random() * 0.65 + 0.2,
      hue: Math.random() > 0.5 ? '251, 191, 36' : '56, 189, 248',
    }));

    interface Spark {
      x: number;
      y: number;
      vx: number;
      vy: number;
      life: number;
      size: number;
      color: string;
    }
    const sparks: Spark[] = [];

    const spawnBurst = (x: number, y: number, color: string, count = 20) => {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const speed = 1.6 + Math.random() * 4.2;
        sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1,
          size: 1.5 + Math.random() * 2.4,
          color,
        });
      }
    };

    const render = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Process queued impact bursts
      while (sparkBurstQueueRef.current.length > 0) {
        const burst = sparkBurstQueueRef.current.shift();
        if (burst) {
          spawnBurst(w * burst.xRatio, h * 0.46, burst.color, burst.xRatio === 0.5 ? 36 : 18);
        }
      }

      // Ambient dust
      for (const p of dust) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -4) p.y = h + 4;
        if (p.x < -4) p.x = w + 4;
        if (p.x > w + 4) p.x = -4;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${p.hue}, ${p.alpha})`;
        ctx.fill();
      }

      // Impact sparks
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx;
        s.y += s.vy;
        s.vy += 0.05; // slight gravity
        s.life -= 0.026;
        if (s.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * s.life, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${s.color}, ${s.life})`;
        ctx.fill();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div
      dir="ltr"
      onClick={() => audio.ensureContext()}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[#060913] select-none transition-opacity duration-500 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Radial Arena Spotlight & Subtle Board Grid */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_46%,rgba(56,189,248,0.18),rgba(139,92,246,0.1)_42%,transparent_76%)]" />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.25) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.25) 1px, transparent 1px)',
          backgroundSize: '44px 44px',
        }}
      />

      {/* Swirling Aura behind assembled brand */}
      <div
        className={`pointer-events-none absolute z-0 w-[340px] h-[340px] sm:w-[560px] sm:h-[560px] flex items-center justify-center transition-all duration-1000 ${
          assembled ? 'scale-100 opacity-35' : 'scale-50 opacity-15'
        }`}
      >
        <div className="absolute inset-0 rounded-full bg-[conic-gradient(from_0deg,rgba(251,191,36,0.15),rgba(56,189,248,0.6),rgba(168,85,247,0.65),rgba(244,63,94,0.35),rgba(251,191,36,0.15))] blur-2xl animate-[spin_9s_linear_infinite]" />
      </div>

      {/* 60fps Sparks & Stardust Canvas */}
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full z-[25]" />

      {/* Top Controls: Sound Status / Mute + Replay */}
      <div className="absolute top-5 right-5 z-30 flex items-center gap-2">
        {!audio.audioUnlocked && !muted && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              audio.ensureContext();
            }}
            className="flex items-center gap-1.5 rounded-full bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 px-3 py-1.5 text-xs font-bold text-amber-200 backdrop-blur-md animate-pulse cursor-pointer"
          >
            <span>🔊</span>
            <span>{lang === 'ar' ? 'اضغط لتفعيل الصوت' : 'Tap for Sound'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            audio.ensureContext();
            setMuted((m) => !m);
          }}
          className="flex items-center gap-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 px-3.5 py-2 text-xs font-bold text-slate-200 backdrop-blur-md transition cursor-pointer"
          aria-label={muted ? 'Unmute' : 'Mute'}
        >
          <span>{muted ? '🔇' : '🔊'}</span>
          <span className="hidden sm:inline">
            {muted ? (lang === 'ar' ? 'صامت' : 'Muted') : lang === 'ar' ? 'الصوت' : 'Sound'}
          </span>
        </button>
      </div>

      {/* Center Stage: 6-Game Animated Brand */}
      <div className="relative z-20 flex flex-col items-center justify-center w-full max-w-4xl mx-auto px-2">
        <GameLetterStage activeCount={activeCount} assembled={assembled} lang={lang} />

        {/* Progress Bar */}
        <div className="mt-6 w-52 sm:w-64 h-1 rounded-full bg-white/10 overflow-hidden">
          <div
            key={runId}
            className="h-full bg-gradient-to-r from-amber-400 via-cyan-400 to-purple-500"
            style={{ animation: `splashProgress ${TOTAL_DURATION_MS}ms linear forwards` }}
          />
        </div>
      </div>

      {/* Bottom Action Bar: Replay & Enter/Skip */}
      <div className="absolute bottom-7 z-30 flex items-center gap-3">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            audio.ensureContext();
            setRunId((r) => r + 1);
          }}
          className="px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-xs sm:text-sm font-bold text-slate-200 backdrop-blur-md transition hover:scale-105 active:scale-95 cursor-pointer"
        >
          {lang === 'ar' ? '↻ إعادة' : '↻ Replay'}
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            triggerExit();
          }}
          className="px-6 py-2.5 rounded-full bg-white/10 hover:bg-amber-500/25 border border-amber-400/45 text-xs sm:text-sm font-extrabold text-amber-200 tracking-wide backdrop-blur-md shadow-[0_0_20px_rgba(245,158,11,0.25)] transition hover:scale-105 active:scale-95 cursor-pointer"
        >
          {lang === 'ar' ? 'دخول البوابة / تخطي ⟫' : 'Enter Portal / Skip ⟫'}
        </button>
      </div>

      <style jsx>{`
        @keyframes splashProgress {
          from {
            width: 0%;
          }
          to {
            width: 100%;
          }
        }
      `}</style>
    </div>
  );
}

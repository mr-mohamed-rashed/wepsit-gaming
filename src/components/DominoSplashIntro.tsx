'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';

export interface DominoSplashIntroProps {
  onComplete: () => void;
  lang?: 'ar' | 'en';
  isMuted?: boolean;
}

const TOTAL_DOMINOS_ON_TRACK = 10;

function useDominoAudio(muted: boolean) {
  const ctxRef = useRef<AudioContext | null>(null);
  const masterRef = useRef<GainNode | null>(null);

  const ensureContext = useCallback(() => {
    if (typeof window === 'undefined') return null;
    if (!ctxRef.current) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.48;
      master.connect(ctx.destination);
      ctxRef.current = ctx;
      masterRef.current = master;
    }
    if (ctxRef.current.state === 'suspended') {
      void ctxRef.current.resume().catch(() => {});
    }
    return ctxRef.current;
  }, [muted]);

  useEffect(() => {
    if (masterRef.current && ctxRef.current) {
      masterRef.current.gain.setTargetAtTime(muted ? 0 : 0.48, ctxRef.current.currentTime, 0.04);
    }
  }, [muted]);

  const playWhoosh = useCallback(() => {
    const ctx = ensureContext();
    if (!ctx || !masterRef.current || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.35);
    const buf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufferSize) * Math.PI);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(300, now);
    filter.frequency.exponentialRampToValueAtTime(1600, now + 0.32);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);

    src.connect(filter).connect(gain).connect(masterRef.current);
    src.start(now);
  }, [ensureContext]);

  const playImpactAndSparkle = useCallback(() => {
    const ctx = ensureContext();
    if (!ctx || !masterRef.current || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    // Crisp ivory/wooden clack
    const osc = ctx.createOscillator();
    const clackGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.09);
    clackGain.gain.setValueAtTime(0.75, now);
    clackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(clackGain).connect(masterRef.current);
    osc.start(now);
    osc.stop(now + 0.12);

    // Magical sparkle chime
    [880, 1174.66, 1567.98].forEach((freq, i) => {
      if (!masterRef.current) return;
      const sOsc = ctx.createOscillator();
      const sGain = ctx.createGain();
      sOsc.type = 'sine';
      sOsc.frequency.setValueAtTime(freq, now + i * 0.04);
      sGain.gain.setValueAtTime(0.001, now + i * 0.04);
      sGain.gain.linearRampToValueAtTime(0.18, now + i * 0.04 + 0.02);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.04 + 0.55);
      sOsc.connect(sGain).connect(masterRef.current);
      sOsc.start(now + i * 0.04);
      sOsc.stop(now + i * 0.04 + 0.6);
    });
  }, [ensureContext]);

  const playDominoTick = useCallback(
    (stepIdx: number) => {
      const ctx = ensureContext();
      if (!ctx || !masterRef.current || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420 + stepIdx * 28, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.045);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.connect(gain).connect(masterRef.current);
      osc.start(now);
      osc.stop(now + 0.055);
    },
    [ensureContext]
  );

  const playReadyJingle = useCallback(() => {
    const ctx = ensureContext();
    if (!ctx || !masterRef.current || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      if (!masterRef.current) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.08;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.22, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(gain).connect(masterRef.current);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }, [ensureContext]);

  const cleanup = useCallback(() => {
    if (ctxRef.current) {
      void ctxRef.current.close().catch(() => {});
      ctxRef.current = null;
    }
  }, []);

  return { ensureContext, playWhoosh, playImpactAndSparkle, playDominoTick, playReadyJingle, cleanup };
}

function DominoPips({ count }: { count: number }) {
  const layouts: Record<number, number[]> = {
    0: [],
    6: [0, 2, 3, 5, 6, 8],
  };
  const active = layouts[count] || [];
  return (
    <div className="grid grid-cols-3 grid-rows-3 gap-1 w-9 h-9 sm:w-11 sm:h-11 p-1">
      {Array.from({ length: 9 }).map((_, idx) => (
        <div key={idx} className="flex items-center justify-center">
          {active.includes(idx) && (
            <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-slate-900 shadow-[inset_0_1px_1px_rgba(0,0,0,0.6)]" />
          )}
        </div>
      ))}
    </div>
  );
}

export function DominoSplashIntro({
  onComplete,
  lang = 'ar',
  isMuted: initialMuted = false,
}: DominoSplashIntroProps) {
  const [muted, setMuted] = useState(initialMuted);
  const [phase, setPhase] = useState<'fly' | 'impact' | 'resting' | 'exit'>('fly');
  const [progress, setProgress] = useState(0);
  const [fallenCount, setFallenCount] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const completedRef = useRef(false);

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const audio = useDominoAudio(muted);
  const audioRef = useRef(audio);
  audioRef.current = audio;

  const finishIntro = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    setPhase('exit');
    setTimeout(() => {
      audioRef.current.cleanup();
      onCompleteRef.current();
    }, 450);
  }, []);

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

  // Choreography + Loading Track
  useEffect(() => {
    audioRef.current.playWhoosh();
    const tImpact = setTimeout(() => {
      setPhase('impact');
      audioRef.current.playImpactAndSparkle();
    }, 480);

    const tRest = setTimeout(() => {
      setPhase('resting');
    }, 950);

    const startTime = Date.now();
    const loadDuration = 3400;
    let lastFallen = 0;

    const interval = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const pct = Math.min(100, Math.round((elapsed / loadDuration) * 100));
      setProgress(pct);

      const nextFallen = Math.min(
        TOTAL_DOMINOS_ON_TRACK,
        Math.floor((pct / 100) * TOTAL_DOMINOS_ON_TRACK)
      );
      if (nextFallen > lastFallen) {
        lastFallen = nextFallen;
        setFallenCount(nextFallen);
        audioRef.current.playDominoTick(nextFallen);
      }

      if (pct >= 100) {
        clearInterval(interval);
        audioRef.current.playReadyJingle();
        setTimeout(() => finishIntro(), 450);
      }
    }, 60);

    return () => {
      clearTimeout(tImpact);
      clearTimeout(tRest);
      clearInterval(interval);
    };
  }, [finishIntro]);

  // 60fps Golden Particles + Faint Domino Silhouettes Canvas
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

    const particles = Array.from({ length: 55 }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: Math.random() * 2.2 + 0.6,
      vy: -Math.random() * 0.45 - 0.15,
      vx: (Math.random() - 0.5) * 0.2,
      alpha: Math.random() * 0.55 + 0.15,
    }));

    const render = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -5) p.y = h + 5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(251, 191, 36, ${p.alpha})`;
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
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-[#070b14] via-[#0f172a] to-[#05080f] select-none transition-all duration-500 ${
        phase === 'exit' ? 'opacity-0 scale-105 pointer-events-none' : 'opacity-100 scale-100'
      } ${phase === 'impact' ? 'animate-[dominoShake_0.38s_ease-in-out]' : ''}`}
    >
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />

      {/* Impact Flash & Neon-Gold Shockwaves */}
      {phase === 'impact' && (
        <>
          <div className="pointer-events-none absolute inset-0 bg-amber-200/30 animate-ping" />
          <div className="pointer-events-none absolute w-64 h-64 rounded-full border-4 border-amber-400/80 shadow-[0_0_60px_rgba(251,191,36,0.9)] animate-ping" />
        </>
      )}

      {/* Top Mute/Unmute Toggle */}
      <button
        type="button"
        onClick={() => {
          audioRef.current.ensureContext();
          setMuted((m) => !m);
        }}
        className="absolute top-5 right-5 z-30 flex items-center gap-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 px-3.5 py-2 text-xs font-bold text-slate-200 backdrop-blur-md cursor-pointer"
      >
        <span>{muted ? '🔇' : '🔊'}</span>
      </button>

      {/* Centerpiece: Two Glossy 3D Domino Tiles Colliding */}
      <div className="relative z-20 flex flex-col items-center justify-center px-4">
        <div
          className="relative flex items-center justify-center gap-3 sm:gap-5 mb-6"
          style={{ animation: phase === 'resting' ? 'dominoBreath 3s ease-in-out infinite' : undefined }}
        >
          {/* Left Tile: Double-Six (6|6) with Cute Expressive Eyes */}
          <div
            className={`relative w-20 sm:w-24 rounded-2xl bg-gradient-to-br from-amber-50 via-white to-slate-200 border-2 border-amber-300 shadow-[0_14px_35px_rgba(0,0,0,0.65),0_0_25px_rgba(251,191,36,0.35)] p-2 flex flex-col items-center transition-all duration-500 ease-out ${
              phase === 'fly'
                ? '-translate-x-40 -rotate-45 opacity-0 blur-sm'
                : phase === 'impact'
                  ? 'translate-x-2 -rotate-12 scale-110 opacity-100'
                  : 'translate-x-0 -rotate-12 opacity-100'
            }`}
          >
            {/* Cute Eyes Mascot */}
            <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-slate-900/90 px-2 py-0.5 rounded-full border border-amber-400/60 shadow">
              <span className="w-2 h-2 rounded-full bg-white flex items-center justify-center">
                <span className="w-1 h-1 rounded-full bg-slate-950" />
              </span>
              <span className="w-2 h-2 rounded-full bg-white flex items-center justify-center">
                <span className="w-1 h-1 rounded-full bg-slate-950" />
              </span>
              <span className="text-[9px] text-amber-300 font-black">
                {phase === 'impact' ? '😮' : '😄'}
              </span>
            </div>

            <DominoPips count={6} />
            <div className="w-full h-[2px] bg-gradient-to-r from-transparent via-amber-500 to-transparent my-1" />
            <DominoPips count={6} />
          </div>

          {/* Center Collision Spark */}
          <div
            className={`text-2xl sm:text-3xl transition-all duration-300 ${
              phase === 'impact' ? 'scale-150 opacity-100' : phase === 'resting' ? 'scale-100 opacity-90' : 'scale-0 opacity-0'
            }`}
          >
            ✨
          </div>

          {/* Right Tile: Double-Blank (0|0) with Winking Mascot Face */}
          <div
            className={`relative w-20 sm:w-24 rounded-2xl bg-gradient-to-br from-amber-50 via-white to-slate-200 border-2 border-amber-300 shadow-[0_14px_35px_rgba(0,0,0,0.65),0_0_25px_rgba(251,191,36,0.35)] p-2 flex flex-col items-center transition-all duration-500 ease-out ${
              phase === 'fly'
                ? 'translate-x-40 rotate-45 opacity-0 blur-sm'
                : phase === 'impact'
                  ? '-translate-x-2 rotate-12 scale-110 opacity-100'
                  : 'translate-x-0 rotate-12 opacity-100'
            }`}
          >
            <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 flex items-center gap-1 bg-slate-900/90 px-2 py-0.5 rounded-full border border-amber-400/60 shadow">
              <span className="text-[10px] text-amber-300 font-black">
                {phase === 'impact' ? '⚡' : '😉'}
              </span>
            </div>

            <DominoPips count={0} />
            <div className="w-full h-[2px] bg-gradient-to-r from-transparent via-amber-500 to-transparent my-1" />
            <DominoPips count={0} />
          </div>
        </div>

        {/* Bold Metallic Gold & White Title */}
        <div
          className={`text-center space-y-1 transition-all duration-700 ${
            phase === 'fly' ? 'opacity-0 translate-y-4' : 'opacity-100 translate-y-0'
          }`}
        >
          <h1 className="text-3xl sm:text-5xl font-black tracking-wider bg-gradient-to-b from-amber-200 via-yellow-400 to-amber-600 bg-clip-text text-transparent drop-shadow-[0_4px_20px_rgba(251,191,36,0.5)]">
            {lang === 'ar' ? 'لعبة الدومينو' : 'DOMINOES'}
          </h1>
          <p className="text-xs sm:text-sm font-extrabold tracking-widest text-white/85 uppercase">
            {lang === 'ar' ? 'طاولات القهوة وتحدي المعلمين' : 'CLASSIC CAFE & MASTERS ARENA'}
          </p>
        </div>

        {/* Domino Track Progress Bar */}
        <div className="mt-8 w-72 sm:w-80 space-y-2.5">
          <div className="flex items-center justify-between px-2 py-2 rounded-2xl bg-slate-900/80 border border-amber-500/35 shadow-inner">
            {Array.from({ length: TOTAL_DOMINOS_ON_TRACK }).map((_, idx) => {
              const isFallen = idx < fallenCount;
              return (
                <div
                  key={idx}
                  className={`w-3.5 h-7 rounded-sm border transition-all duration-200 flex flex-col items-center justify-between py-1 ${
                    isFallen
                      ? 'bg-gradient-to-b from-amber-300 to-amber-500 border-amber-200 rotate-[68deg] translate-y-1.5 shadow-[0_0_10px_rgba(251,191,36,0.8)]'
                      : 'bg-slate-200 border-slate-400 rotate-0'
                  }`}
                >
                  <span className="w-1 h-1 rounded-full bg-slate-900" />
                  <span className="w-2 h-[1px] bg-slate-700" />
                  <span className="w-1 h-1 rounded-full bg-slate-900" />
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between text-[11px] font-bold text-amber-300 px-1">
            <span>{lang === 'ar' ? 'جاري تجهيز الطاولة...' : 'Setting up the table...'}</span>
            <span>{progress}%</span>
          </div>
        </div>
      </div>

      {/* Skip Button */}
      <button
        type="button"
        onClick={finishIntro}
        className="absolute bottom-6 z-30 px-5 py-2 rounded-full bg-white/10 hover:bg-amber-500/25 border border-amber-400/40 text-xs font-extrabold text-amber-200 backdrop-blur-md transition cursor-pointer"
      >
        {lang === 'ar' ? 'دخول / تخطي ⟫' : 'Skip ⟫'}
      </button>

      <style jsx>{`
        @keyframes dominoShake {
          0%, 100% { transform: translate(0, 0); }
          20% { transform: translate(-6px, 4px); }
          40% { transform: translate(6px, -4px); }
          60% { transform: translate(-4px, -3px); }
          80% { transform: translate(4px, 3px); }
        }
        @keyframes dominoBreath {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-6px); }
        }
      `}</style>
    </div>
  );
}

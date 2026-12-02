'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';

interface CinematicIntroProps {
  onComplete: () => void;
  lang?: 'ar' | 'en';
  isMuted?: boolean;
}

const TOTAL_DURATION_MS = 4500;

function useSplashAudio(muted: boolean) {
  const ctxRef = useRef<AudioContext | null>(null);
  const masterRef = useRef<GainNode | null>(null);
  const playedStagesRef = useRef({ whoosh: false, crackle1: false, chime: false, crackle2: false });

  const ensureContext = useCallback(() => {
    if (typeof window === 'undefined') return null;
    if (!ctxRef.current) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.45;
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
      masterRef.current.gain.setTargetAtTime(muted ? 0 : 0.45, ctxRef.current.currentTime, 0.05);
    }
  }, [muted]);

  const playWhooshAndHum = useCallback(() => {
    if (playedStagesRef.current.whoosh) return;
    const ctx = ensureContext();
    if (!ctx || !masterRef.current || ctx.state !== 'running') return;
    playedStagesRef.current.whoosh = true;

    const now = ctx.currentTime;
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(38, now);
    subOsc.frequency.exponentialRampToValueAtTime(92, now + 0.9);
    subOsc.frequency.exponentialRampToValueAtTime(48, now + 1.8);
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.exponentialRampToValueAtTime(0.65, now + 0.45);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 1.9);
    subOsc.connect(subGain).connect(masterRef.current);
    subOsc.start(now);
    subOsc.stop(now + 1.95);

    const humOsc = ctx.createOscillator();
    const humGain = ctx.createGain();
    humOsc.type = 'triangle';
    humOsc.frequency.setValueAtTime(146.83, now);
    humOsc.frequency.exponentialRampToValueAtTime(220, now + 1.5);
    humGain.gain.setValueAtTime(0.001, now);
    humGain.gain.linearRampToValueAtTime(0.18, now + 0.6);
    humGain.gain.exponentialRampToValueAtTime(0.001, now + 2.4);
    humOsc.connect(humGain).connect(masterRef.current);
    humOsc.start(now);
    humOsc.stop(now + 2.45);
  }, [ensureContext]);

  const playCrackle = useCallback(
    (slot: 'crackle1' | 'crackle2') => {
      if (playedStagesRef.current[slot]) return;
      const ctx = ensureContext();
      if (!ctx || !masterRef.current || ctx.state !== 'running') return;
      playedStagesRef.current[slot] = true;

      const now = ctx.currentTime;
      const bufferSize = Math.floor(ctx.sampleRate * 0.18);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const bandpass = ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.setValueAtTime(3600, now);
      bandpass.Q.setValueAtTime(2.5, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.32, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

      noise.connect(bandpass).connect(gain).connect(masterRef.current);
      noise.start(now);
    },
    [ensureContext]
  );

  const playEpicChime = useCallback(() => {
    if (playedStagesRef.current.chime) return;
    const ctx = ensureContext();
    if (!ctx || !masterRef.current || ctx.state !== 'running') return;
    playedStagesRef.current.chime = true;

    const now = ctx.currentTime;
    const freqs = [293.66, 440.0, 587.33, 739.99];
    freqs.forEach((f, idx) => {
      if (!masterRef.current) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f, now);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(3600, now);
      filter.frequency.exponentialRampToValueAtTime(900, now + 1.8);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18 / (idx * 0.4 + 1), now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 2.1);

      osc.connect(filter).connect(gain).connect(masterRef.current);
      osc.start(now);
      osc.stop(now + 2.15);
    });
  }, [ensureContext]);

  const cleanup = useCallback(() => {
    if (ctxRef.current) {
      void ctxRef.current.close().catch(() => {});
      ctxRef.current = null;
    }
  }, []);

  return { ensureContext, playWhooshAndHum, playCrackle, playEpicChime, cleanup };
}

export function MythicSplashScreenIntro({
  onComplete,
  lang = 'ar',
  isMuted: initialMuted = false,
}: CinematicIntroProps) {
  const [muted, setMuted] = useState(initialMuted);
  const [fadingOut, setFadingOut] = useState(false);
  const [stage, setStage] = useState<'spark' | 'portal' | 'elements' | 'title' | 'idle'>('spark');
  const [imgFailed, setImgFailed] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const completedRef = useRef(false);

  const audio = useSplashAudio(muted);

  const triggerExit = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    setFadingOut(true);
    setTimeout(() => {
      audio.cleanup();
      onComplete();
    }, 520);
  }, [audio, onComplete]);

  useEffect(() => {
    const unlock = () => {
      audio.ensureContext();
      audio.playWhooshAndHum();
    };
    unlock();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [audio]);

  useEffect(() => {
    const tPortal = setTimeout(() => {
      setStage('portal');
      audio.playWhooshAndHum();
    }, 100);
    const tCrackle1 = setTimeout(() => audio.playCrackle('crackle1'), 800);
    const tElements = setTimeout(() => setStage('elements'), 950);
    const tTitle = setTimeout(() => {
      setStage('title');
      audio.playEpicChime();
    }, 1750);
    const tCrackle2 = setTimeout(() => audio.playCrackle('crackle2'), 2350);
    const tIdle = setTimeout(() => setStage('idle'), 3200);
    const tEnd = setTimeout(() => triggerExit(), TOTAL_DURATION_MS);

    return () => {
      clearTimeout(tPortal);
      clearTimeout(tCrackle1);
      clearTimeout(tElements);
      clearTimeout(tTitle);
      clearTimeout(tCrackle2);
      clearTimeout(tIdle);
      clearTimeout(tEnd);
    };
  }, [audio, triggerExit]);

  // 60fps Cosmic Stardust + Intense Electric Lightning Arcs around the Title & Portal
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

    const particles = Array.from({ length: 85 }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: Math.random() * 1.9 + 0.4,
      vx: (Math.random() - 0.5) * 0.3,
      vy: -Math.random() * 0.4 - 0.1,
      alpha: Math.random() * 0.7 + 0.2,
      hue: Math.random() > 0.5 ? '168, 85, 247' : '56, 189, 248',
    }));

    interface Bolt {
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      life: number;
      color: string;
    }

    let nextBolt = performance.now() + 250;
    const bolts: Bolt[] = [];

    const spawnBolt = (w: number, h: number) => {
      const cx = w / 2;
      const cy = h / 2;
      const spreadX = Math.min(w * 0.38, 280);
      const spreadY = Math.min(h * 0.24, 150);
      const fromCenter = Math.random() > 0.45;
      const x1 = fromCenter ? cx + (Math.random() - 0.5) * 90 : cx + (Math.random() - 0.5) * spreadX * 1.8;
      const y1 = fromCenter ? cy - 70 + (Math.random() - 0.5) * 50 : cy + (Math.random() - 0.5) * spreadY * 1.4;
      const x2 = cx + (Math.random() - 0.5) * spreadX * 2;
      const y2 = cy + (Math.random() - 0.5) * spreadY * 1.6;
      bolts.push({
        x1,
        y1,
        x2,
        y2,
        life: 1,
        color: Math.random() > 0.4 ? '125, 211, 252' : '192, 132, 252',
      });
    };

    const render = (now: number) => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      for (const p of particles) {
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

      if (now > nextBolt) {
        spawnBolt(w, h);
        if (Math.random() > 0.4) spawnBolt(w, h);
        nextBolt = now + 260 + Math.random() * 520;
      }

      for (let b = bolts.length - 1; b >= 0; b--) {
        const bolt = bolts[b];
        if (bolt.life <= 0) {
          bolts.splice(b, 1);
          continue;
        }
        ctx.save();
        ctx.strokeStyle = `rgba(${bolt.color}, ${bolt.life * 0.9})`;
        ctx.shadowColor = `rgba(${bolt.color}, 1)`;
        ctx.shadowBlur = 18;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(bolt.x1, bolt.y1);
        const segs = 6;
        for (let i = 1; i < segs; i++) {
          const t = i / segs;
          ctx.lineTo(
            bolt.x1 + (bolt.x2 - bolt.x1) * t + (Math.random() - 0.5) * 32,
            bolt.y1 + (bolt.y2 - bolt.y1) * t + (Math.random() - 0.5) * 32
          );
        }
        ctx.lineTo(bolt.x2, bolt.y2);
        ctx.stroke();
        ctx.restore();
        bolt.life -= 0.09;
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const showPortal = stage !== 'spark';
  const showElements = stage === 'elements' || stage === 'title' || stage === 'idle';
  const showTitle = stage === 'title' || stage === 'idle';

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[#070913] select-none transition-opacity duration-500 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Cosmic Nebula Glows */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_42%,rgba(59,130,246,0.28),rgba(139,92,246,0.14)_38%,transparent_72%)]" />

      {/* Seamless Blended Artwork Backdrop */}
      {!imgFailed && (
        <img
          src="/brand/mythic_portal_splash.jpg"
          alt="MYTHIC GAMES PORTAL"
          onError={() => setImgFailed(true)}
          className={`pointer-events-none absolute w-[94vw] max-w-[540px] h-auto object-contain opacity-35 mix-blend-screen transition-all duration-[1500ms] ease-out ${
            showPortal ? 'scale-100 opacity-35' : 'scale-50 opacity-0'
          }`}
          style={{
            maskImage: 'radial-gradient(circle at center, black 45%, transparent 82%)',
            WebkitMaskImage: 'radial-gradient(circle at center, black 45%, transparent 82%)',
          }}
        />
      )}

      {/* 60fps Stardust & Electric Lightning Canvas */}
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full z-10" />

      {/* Top Corner Mute / Unmute Toggle */}
      <button
        type="button"
        onClick={() => {
          audio.ensureContext();
          setMuted((m) => !m);
        }}
        className="absolute top-5 right-5 z-30 flex items-center gap-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 px-3.5 py-2 text-xs font-bold text-slate-200 backdrop-blur-md transition cursor-pointer"
        aria-label={muted ? 'Unmute' : 'Mute'}
      >
        <span>{muted ? '🔇' : '🔊'}</span>
        <span className="hidden sm:inline">
          {muted ? (lang === 'ar' ? 'صامت' : 'Muted') : lang === 'ar' ? 'الصوت' : 'Sound'}
        </span>
      </button>

      {/* Center Stage: Swirling Vortex + Floating Elements + Electric Title */}
      <div className="relative z-20 flex flex-col items-center justify-center px-4 w-full max-w-2xl text-center">
        {/* 1. Swirling Energy Portal + Floating Game Pieces */}
        <div
          className={`relative w-32 h-32 sm:w-40 sm:h-40 flex items-center justify-center mb-3 transition-all duration-[1300ms] ease-out ${
            showPortal ? 'scale-100 opacity-100' : 'scale-0 opacity-0'
          }`}
        >
          {/* Outer Golden Ornamental Ring */}
          <div className="absolute inset-0 rounded-full border-2 border-amber-400/70 shadow-[0_0_35px_rgba(245,158,11,0.45)]" />
          {/* Swirling Cyan-Purple Vortex */}
          <div className="absolute inset-2 rounded-full bg-[conic-gradient(from_0deg,#38bdf8,#818cf8,#c084fc,#38bdf8)] blur-[2px] opacity-90 animate-[spin_4s_linear_infinite]" />
          <div className="absolute inset-4 rounded-full bg-[radial-gradient(circle_at_center,#e0f2fe_0%,#38bdf8_30%,#6d28d9_68%,#070913_100%)] animate-pulse shadow-[0_0_45px_rgba(56,189,248,0.85)]" />

          {/* Floating Zero-Gravity Game Elements */}
          <span
            className={`absolute -top-3 -left-4 text-2xl sm:text-3xl drop-shadow-[0_0_12px_rgba(56,189,248,0.9)] transition-all duration-1000 ${
              showElements ? 'opacity-100 scale-100' : 'opacity-0 scale-0'
            }`}
            style={{ animation: showElements ? 'splashFloatA 3.4s ease-in-out infinite' : undefined }}
          >
            🎲
          </span>
          <span
            className={`absolute -top-3 -right-4 text-2xl sm:text-3xl drop-shadow-[0_0_12px_rgba(192,132,252,0.9)] transition-all duration-1000 delay-150 ${
              showElements ? 'opacity-100 scale-100' : 'opacity-0 scale-0'
            }`}
            style={{ animation: showElements ? 'splashFloatB 3.9s ease-in-out infinite' : undefined }}
          >
            ♠️
          </span>
          <span
            className={`absolute -bottom-2 -left-4 text-2xl sm:text-3xl drop-shadow-[0_0_12px_rgba(168,85,247,0.9)] transition-all duration-1000 delay-200 ${
              showElements ? 'opacity-100 scale-100' : 'opacity-0 scale-0'
            }`}
            style={{ animation: showElements ? 'splashFloatB 3.6s ease-in-out infinite' : undefined }}
          >
            🎯
          </span>
          <span
            className={`absolute -bottom-2 -right-4 text-2xl sm:text-3xl drop-shadow-[0_0_12px_rgba(56,189,248,0.9)] transition-all duration-1000 delay-300 ${
              showElements ? 'opacity-100 scale-100' : 'opacity-0 scale-0'
            }`}
            style={{ animation: showElements ? 'splashFloatA 4.1s ease-in-out infinite' : undefined }}
          >
            ♟️
          </span>
        </div>

        {/* 2. Electric Typography & Golden Ornamental Frame */}
        <div
          className={`relative px-6 py-4 rounded-3xl border border-amber-400/45 bg-[#070913]/55 backdrop-blur-sm shadow-[0_0_50px_rgba(56,189,248,0.28)] overflow-hidden transition-all duration-[1100ms] ease-out ${
            showTitle ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-125 translate-y-4'
          }`}
        >
          {/* Electric Shimmer Sweep across Title */}
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-cyan-300/25 to-transparent -translate-x-full"
            style={{ animation: showTitle ? 'splashShimmer 2.4s ease-in-out infinite' : undefined }}
          />

          <h1
            className="text-4xl sm:text-6xl font-black tracking-wider bg-gradient-to-b from-cyan-200 via-sky-400 to-amber-300 bg-clip-text text-transparent"
            style={{
              filter: 'drop-shadow(0 0 18px rgba(56, 189, 248, 0.85)) drop-shadow(0 0 6px rgba(245, 158, 11, 0.7))',
              animation: showTitle ? 'electricFlicker 2.2s infinite' : undefined,
            }}
          >
            MYTHIC
          </h1>
          <div
            className="text-2xl sm:text-4xl font-black tracking-[0.18em] text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-indigo-400 to-purple-400 -mt-1"
            style={{
              WebkitTextStroke: '1px rgba(125, 211, 252, 0.85)',
              filter: 'drop-shadow(0 0 14px rgba(168, 85, 247, 0.9))',
            }}
          >
            GAMES
          </div>
          <div className="text-sm sm:text-lg font-extrabold tracking-[0.42em] text-white mt-1 drop-shadow-[0_0_10px_rgba(255,255,255,0.65)]">
            PORTAL
          </div>
        </div>

        {/* Subtitle & Progress Bar */}
        <div
          className={`mt-5 flex flex-col items-center gap-2.5 transition-all duration-700 ${
            showTitle ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
          }`}
        >
          <p className="text-xs sm:text-sm font-bold tracking-widest text-amber-200/90">
            {lang === 'ar' ? '⚡ بوابة ألعاب الممالك الأسطورية ⚡' : '⚡ ENTER THE MYTHIC ARENA ⚡'}
          </p>
          <div className="w-48 h-1 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-cyan-400 via-amber-300 to-purple-500"
              style={{ animation: `splashProgress ${TOTAL_DURATION_MS}ms linear forwards` }}
            />
          </div>
        </div>
      </div>

      {/* Bottom Enter / Skip Button */}
      <button
        type="button"
        onClick={triggerExit}
        className="absolute bottom-7 z-30 px-6 py-2.5 rounded-full bg-white/10 hover:bg-amber-500/25 border border-amber-400/40 text-xs sm:text-sm font-extrabold text-amber-200 tracking-wide backdrop-blur-md shadow-[0_0_20px_rgba(245,158,11,0.25)] transition hover:scale-105 active:scale-95 cursor-pointer"
      >
        {lang === 'ar' ? 'دخول البوابة / تخطي ⟫' : 'Enter Portal / Skip ⟫'}
      </button>

      <style jsx>{`
        @keyframes splashFloatA {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          50% { transform: translateY(-10px) rotate(6deg); }
        }
        @keyframes splashFloatB {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          50% { transform: translateY(10px) rotate(-6deg); }
        }
        @keyframes splashShimmer {
          0% { transform: translateX(-120%); }
          50%, 100% { transform: translateX(140%); }
        }
        @keyframes splashProgress {
          from { width: 0%; }
          to { width: 100%; }
        }
        @keyframes electricFlicker {
          0%, 19%, 21%, 23%, 25%, 54%, 56%, 100% { opacity: 1; }
          20%, 24%, 55% { opacity: 0.78; }
        }
      `}</style>
    </div>
  );
}

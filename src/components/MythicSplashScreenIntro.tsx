'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';

interface CinematicIntroProps {
  onComplete: () => void;
  lang?: 'ar' | 'en';
  isMuted?: boolean;
}

const TOTAL_DURATION_MS = 4500;

/**
 * Synthesizes cinematic Web Audio effects:
 * 1. Deep sub-bass whoosh & portal hum (0.0s)
 * 2. Soft electric lightning crackles (0.9s, 2.6s)
 * 3. Epic orchestral/synth chime hit on title lock (1.9s)
 */
function useSplashAudio(muted: boolean) {
  const ctxRef = useRef<AudioContext | null>(null);
  const masterRef = useRef<GainNode | null>(null);
  const playedStagesRef = useRef({ whoosh: false, crackle1: false, chime: false, crackle2: false });

  const ensureContext = useCallback(() => {
    if (typeof window === 'undefined') return null;
    if (!ctxRef.current) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
    // Sub-bass whoosh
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

    // Magical portal shimmer hum
    const humOsc = ctx.createOscillator();
    const humGain = ctx.createGain();
    humOsc.type = 'triangle';
    humOsc.frequency.setValueAtTime(146.83, now); // D3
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
      const bufferSize = Math.floor(ctx.sampleRate * 0.16);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const bandpass = ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.setValueAtTime(3400, now);
      bandpass.Q.setValueAtTime(2.5, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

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
    // Epic D-minor/major fifth chord chime (D4, A4, D5, F#5)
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

  // Unlock Web Audio on any user gesture & start immediately if already unlocked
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

  // Timeline choreography (0.0s -> 4.5s)
  useEffect(() => {
    const tPortal = setTimeout(() => {
      setStage('portal');
      audio.playWhooshAndHum();
    }, 120);
    const tCrackle1 = setTimeout(() => audio.playCrackle('crackle1'), 850);
    const tElements = setTimeout(() => setStage('elements'), 1000);
    const tTitle = setTimeout(() => {
      setStage('title');
      audio.playEpicChime();
    }, 1850);
    const tCrackle2 = setTimeout(() => audio.playCrackle('crackle2'), 2650);
    const tIdle = setTimeout(() => setStage('idle'), 3400);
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

  // 60fps Cosmic Stardust + Lightning Arcs Canvas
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

    const particles = Array.from({ length: 75 }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: Math.random() * 1.8 + 0.4,
      vx: (Math.random() - 0.5) * 0.25,
      vy: -Math.random() * 0.35 - 0.08,
      alpha: Math.random() * 0.65 + 0.2,
      hue: Math.random() > 0.5 ? '168, 85, 247' : '56, 189, 248',
    }));

    let nextLightning = performance.now() + 700;
    let activeArc: { x1: number; y1: number; x2: number; y2: number; life: number } | null = null;

    const render = (now: number) => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Stardust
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

      // Occasional soft blue/purple lightning arc
      if (now > nextLightning) {
        const cx = w / 2;
        const cy = h / 2 - 20;
        const angle = Math.random() * Math.PI * 2;
        const dist = 120 + Math.random() * 180;
        activeArc = {
          x1: cx + Math.cos(angle) * 55,
          y1: cy + Math.sin(angle) * 55,
          x2: cx + Math.cos(angle) * dist,
          y2: cy + Math.sin(angle) * dist,
          life: 1,
        };
        nextLightning = now + 900 + Math.random() * 1200;
      }

      if (activeArc && activeArc.life > 0) {
        ctx.save();
        ctx.strokeStyle = `rgba(125, 211, 252, ${activeArc.life * 0.75})`;
        ctx.shadowColor = 'rgba(168, 85, 247, 0.9)';
        ctx.shadowBlur = 14;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(activeArc.x1, activeArc.y1);
        const steps = 5;
        for (let i = 1; i < steps; i++) {
          const t = i / steps;
          const jx = (Math.random() - 0.5) * 26;
          const jy = (Math.random() - 0.5) * 26;
          ctx.lineTo(
            activeArc.x1 + (activeArc.x2 - activeArc.x1) * t + jx,
            activeArc.y1 + (activeArc.y2 - activeArc.y1) * t + jy
          );
        }
        ctx.lineTo(activeArc.x2, activeArc.y2);
        ctx.stroke();
        ctx.restore();
        activeArc.life -= 0.08;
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
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_42%,rgba(59,130,246,0.22),rgba(139,92,246,0.12)_35%,transparent_70%)]" />
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />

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
        <span className="hidden sm:inline">{muted ? (lang === 'ar' ? 'صامت' : 'Muted') : (lang === 'ar' ? 'الصوت' : 'Sound')}</span>
      </button>

      {/* Center Stage: Swirling Portal + Floating Elements + Mythic Splash Logo */}
      <div className="relative z-20 flex flex-col items-center justify-center px-4 w-full max-w-2xl">
        {/* 1. Swirling Energy Portal Behind Logo */}
        <div
          className={`relative flex items-center justify-center transition-all duration-[1400ms] ease-out ${
            showPortal ? 'scale-100 opacity-100' : 'scale-0 opacity-0'
          }`}
        >
          {/* Outer rotating energy ring */}
          <div className="absolute -inset-6 sm:-inset-10 rounded-full bg-[conic-gradient(from_0deg,rgba(56,189,248,0.0),rgba(56,189,248,0.65),rgba(168,85,247,0.75),rgba(245,158,11,0.35),rgba(56,189,248,0.0))] blur-xl animate-[spin_7s_linear_infinite]" />

          {/* Floating Zero-Gravity Game Elements around the Vortex */}
          <div
            className={`pointer-events-none absolute -top-6 -left-4 sm:-left-10 text-2xl sm:text-3xl transition-all duration-[1400ms] ease-out ${
              showElements ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-10 scale-50'
            }`}
            style={{ animation: showElements ? 'splashFloatA 3.6s ease-in-out infinite' : undefined }}
          >
            🎲
          </div>
          <div
            className={`pointer-events-none absolute -top-5 -right-4 sm:-right-10 text-2xl sm:text-3xl transition-all duration-[1400ms] ease-out delay-150 ${
              showElements ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-10 scale-50'
            }`}
            style={{ animation: showElements ? 'splashFloatB 4.1s ease-in-out infinite' : undefined }}
          >
            ♠️
          </div>
          <div
            className={`pointer-events-none absolute -bottom-4 -left-2 sm:-left-8 text-2xl sm:text-3xl transition-all duration-[1400ms] ease-out delay-200 ${
              showElements ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 -translate-y-8 scale-50'
            }`}
            style={{ animation: showElements ? 'splashFloatB 3.8s ease-in-out infinite' : undefined }}
          >
            🎯
          </div>
          <div
            className={`pointer-events-none absolute -bottom-4 -right-2 sm:-right-8 text-2xl sm:text-3xl transition-all duration-[1400ms] ease-out delay-300 ${
              showElements ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 -translate-y-8 scale-50'
            }`}
            style={{ animation: showElements ? 'splashFloatA 4.3s ease-in-out infinite' : undefined }}
          >
            ♟️
          </div>

          {/* Main Splash Artwork with Golden Frame & Shimmer Sweep */}
          <div
            className={`relative rounded-3xl p-[2px] bg-gradient-to-br from-amber-300/80 via-cyan-400/50 to-amber-500/80 shadow-[0_0_60px_rgba(56,189,248,0.35)] overflow-hidden transition-all duration-[1300ms] ease-out ${
              showTitle ? 'scale-100 opacity-100' : 'scale-110 opacity-0'
            }`}
          >
            <div className="relative rounded-[22px] overflow-hidden bg-[#070913]">
              <img
                src="/brand/mythic_portal_splash.jpg"
                alt="MYTHIC GAMES PORTAL"
                className="w-[82vw] max-w-[460px] h-auto object-contain block"
              />
              {/* Subtle Gold Shimmer Sweep */}
              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-amber-200/25 to-transparent -translate-x-full"
                style={{ animation: showTitle ? 'splashShimmer 2.8s ease-in-out infinite' : undefined }}
              />
            </div>
          </div>
        </div>

        {/* Subtitle & Progress Bar */}
        <div
          className={`mt-6 flex flex-col items-center gap-3 transition-all duration-700 ${
            showTitle ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
          }`}
        >
          <p className="text-xs sm:text-sm font-bold tracking-widest text-amber-200/90 uppercase">
            {lang === 'ar' ? 'بوابة ألعاب الممالك الأسطورية' : 'ENTER THE MYTHIC ARENA'}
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
      `}</style>
    </div>
  );
}

'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export type GameSoundKey =
  | 'chess'
  | 'billiard'
  | 'uno'
  | 'domino'
  | 'ludo'
  | 'estimation'
  | 'finale';

export function useIntroAudio(muted: boolean) {
  const ctxRef = useRef<AudioContext | null>(null);
  const masterRef = useRef<GainNode | null>(null);
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const playedRef = useRef<Record<GameSoundKey, boolean>>({
    chess: false,
    billiard: false,
    uno: false,
    domino: false,
    ludo: false,
    estimation: false,
    finale: false,
  });

  const ensureContext = useCallback(() => {
    if (typeof window === 'undefined') return null;
    if (!ctxRef.current) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.52;
      master.connect(ctx.destination);
      ctxRef.current = ctx;
      masterRef.current = master;
    }
    if (ctxRef.current.state === 'suspended') {
      void ctxRef.current
        .resume()
        .then(() => {
          if (ctxRef.current?.state === 'running') {
            setAudioUnlocked(true);
          }
        })
        .catch(() => {});
    } else if (ctxRef.current.state === 'running') {
      setAudioUnlocked(true);
    }
    return ctxRef.current;
  }, [muted]);

  useEffect(() => {
    if (masterRef.current && ctxRef.current) {
      masterRef.current.gain.setTargetAtTime(muted ? 0 : 0.52, ctxRef.current.currentTime, 0.04);
    }
  }, [muted]);

  const playNoiseBurst = useCallback(
    (
      ctx: AudioContext,
      master: GainNode,
      duration: number,
      filterType: BiquadFilterType,
      freq: number,
      q: number,
      gainPeak: number,
      delay = 0
    ) => {
      const now = ctx.currentTime + delay;
      const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(freq, now);
      filter.Q.setValueAtTime(q, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(gainPeak, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      src.connect(filter).connect(gain).connect(master);
      src.start(now);
    },
    []
  );

  // 1. Chess: Heavy marble/wood piece slam + subtle royal resonance
  const playChessClack = useCallback(() => {
    if (playedRef.current.chess) return;
    const ctx = ensureContext();
    if (!ctx || !masterRef.current || ctx.state !== 'running') return;
    playedRef.current.chess = true;

    const master = masterRef.current;
    const now = ctx.currentTime;

    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(195, now);
    thud.frequency.exponentialRampToValueAtTime(62, now + 0.14);
    thudGain.gain.setValueAtTime(0.6, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    thud.connect(thudGain).connect(master);
    thud.start(now);
    thud.stop(now + 0.17);

    playNoiseBurst(ctx, master, 0.06, 'bandpass', 1100, 3.2, 0.42, 0);
  }, [ensureContext, playNoiseBurst]);

  // 2. Billiards: Crisp phenolic resin ball-on-ball clack
  const playBilliardClick = useCallback(() => {
    if (playedRef.current.billiard) return;
    const ctx = ensureContext();
    if (!ctx || !masterRef.current || ctx.state !== 'running') return;
    playedRef.current.billiard = true;

    const master = masterRef.current;
    const now = ctx.currentTime;

    [0, 0.07].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(idx === 0 ? 2350 : 2680, now + offset);
      osc.frequency.exponentialRampToValueAtTime(920, now + offset + 0.045);
      gain.gain.setValueAtTime(idx === 0 ? 0.5 : 0.3, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.065);
      osc.connect(gain).connect(master);
      osc.start(now + offset);
      osc.stop(now + offset + 0.07);
    });

    playNoiseBurst(ctx, master, 0.035, 'highpass', 3200, 1.5, 0.25, 0);
  }, [ensureContext, playNoiseBurst]);

  // 3. Uno: Energetic card snap + upward arcade chime
  const playCardSnap = useCallback(() => {
    if (playedRef.current.uno) return;
    const ctx = ensureContext();
    if (!ctx || !masterRef.current || ctx.state !== 'running') return;
    playedRef.current.uno = true;

    const master = masterRef.current;
    const now = ctx.currentTime;

    playNoiseBurst(ctx, master, 0.09, 'bandpass', 2800, 1.8, 0.45, 0);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, now + 0.02);
    osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.14);
    gain.gain.setValueAtTime(0.24, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain).connect(master);
    osc.start(now + 0.02);
    osc.stop(now + 0.19);
  }, [ensureContext, playNoiseBurst]);

  // 4. Domino: Double crisp ivory-tile clack
  const playDominoClack = useCallback(() => {
    if (playedRef.current.domino) return;
    const ctx = ensureContext();
    if (!ctx || !masterRef.current || ctx.state !== 'running') return;
    playedRef.current.domino = true;

    const master = masterRef.current;
    const now = ctx.currentTime;

    [0, 0.065].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(idx === 0 ? 1480 : 1760, now + offset);
      osc.frequency.exponentialRampToValueAtTime(480, now + offset + 0.05);
      gain.gain.setValueAtTime(0.42, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.06);
      osc.connect(gain).connect(master);
      osc.start(now + offset);
      osc.stop(now + offset + 0.065);
      playNoiseBurst(ctx, master, 0.03, 'bandpass', 2400, 3.0, 0.3, offset);
    });
  }, [ensureContext, playNoiseBurst]);

  // 5. Ludo: Dice rattle + playful pawn hop pop
  const playDicePop = useCallback(() => {
    if (playedRef.current.ludo) return;
    const ctx = ensureContext();
    if (!ctx || !masterRef.current || ctx.state !== 'running') return;
    playedRef.current.ludo = true;

    const master = masterRef.current;
    const now = ctx.currentTime;

    [0, 0.045, 0.09].forEach((offset) => {
      playNoiseBurst(ctx, master, 0.028, 'bandpass', 1900, 2.5, 0.25, offset);
    });

    const pop = ctx.createOscillator();
    const popGain = ctx.createGain();
    pop.type = 'sine';
    pop.frequency.setValueAtTime(340, now + 0.11);
    pop.frequency.exponentialRampToValueAtTime(680, now + 0.19);
    popGain.gain.setValueAtTime(0.32, now + 0.11);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
    pop.connect(popGain).connect(master);
    pop.start(now + 0.11);
    pop.stop(now + 0.24);
  }, [ensureContext, playNoiseBurst]);

  // 6. Estimation: Fast 3-card riffle deal + crisp lock
  const playCardDeal = useCallback(() => {
    if (playedRef.current.estimation) return;
    const ctx = ensureContext();
    if (!ctx || !masterRef.current || ctx.state !== 'running') return;
    playedRef.current.estimation = true;

    const master = masterRef.current;
    [0, 0.045, 0.09].forEach((offset) => {
      playNoiseBurst(ctx, master, 0.055, 'highpass', 2200, 1.4, 0.34, offset);
    });
  }, [ensureContext, playNoiseBurst]);

  // 7. Finale: Mythic Arena Power Chord + Shimmering Bell
  const playFinaleChord = useCallback(() => {
    if (playedRef.current.finale) return;
    const ctx = ensureContext();
    if (!ctx || !masterRef.current || ctx.state !== 'running') return;
    playedRef.current.finale = true;

    const master = masterRef.current;
    const now = ctx.currentTime;

    // Sub impact
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(98, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + 0.8);
    subGain.gain.setValueAtTime(0.65, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
    sub.connect(subGain).connect(master);
    sub.start(now);
    sub.stop(now + 0.95);

    // D major 9th mythic chord
    const freqs = [293.66, 440.0, 587.33, 739.99, 880.0];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      osc.type = idx % 2 === 0 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(f, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(4200, now);
      filter.frequency.exponentialRampToValueAtTime(850, now + 2.0);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.16 / (idx * 0.35 + 1), now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 2.2);

      osc.connect(filter).connect(gain).connect(master);
      osc.start(now);
      osc.stop(now + 2.25);
    });
  }, [ensureContext]);

  const resetSounds = useCallback(() => {
    playedRef.current = {
      chess: false,
      billiard: false,
      uno: false,
      domino: false,
      ludo: false,
      estimation: false,
      finale: false,
    };
  }, []);

  const cleanup = useCallback(() => {
    if (ctxRef.current) {
      void ctxRef.current.close().catch(() => {});
      ctxRef.current = null;
    }
  }, []);

  return {
    audioUnlocked,
    ensureContext,
    playChessClack,
    playBilliardClick,
    playCardSnap,
    playDominoClack,
    playDicePop,
    playCardDeal,
    playFinaleChord,
    resetSounds,
    cleanup,
  };
}

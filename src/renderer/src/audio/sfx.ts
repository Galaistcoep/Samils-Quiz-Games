import type { SfxName } from '@shared/game-state';

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (Ctx) {
      audioCtx = new Ctx();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.18
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);

  gain.gain.setValueAtTime(0.001, ctx.currentTime + startOffset);
  gain.gain.exponentialRampToValueAtTime(
    gainPeak,
    ctx.currentTime + startOffset + 0.02
  );
  gain.gain.exponentialRampToValueAtTime(
    0.0001,
    ctx.currentTime + startOffset + duration
  );

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(ctx.currentTime + startOffset);
  osc.stop(ctx.currentTime + startOffset + duration + 0.02);
}

export function playSynthesizedSfx(name: SfxName): void {
  const ctx = getCtx();
  if (!ctx) return;

  switch (name) {
    case 'correct': {
      playTone(ctx, 523.25, 0, 0.14, 'triangle', 0.22); // C5
      playTone(ctx, 659.25, 0.1, 0.14, 'triangle', 0.22); // E5
      playTone(ctx, 783.99, 0.2, 0.32, 'triangle', 0.25); // G5
      break;
    }
    case 'wrong': {
      playTone(ctx, 220, 0, 0.2, 'sawtooth', 0.16);
      playTone(ctx, 164.81, 0.18, 0.38, 'sawtooth', 0.18);
      break;
    }
    case 'reveal': {
      playTone(ctx, 440, 0, 0.1, 'sine', 0.16);
      playTone(ctx, 587.33, 0.08, 0.22, 'sine', 0.18);
      break;
    }
    case 'buzzer': {
      playTone(ctx, 130.81, 0, 0.45, 'sawtooth', 0.22);
      playTone(ctx, 138.59, 0, 0.45, 'square', 0.12);
      break;
    }
    case 'lifeLost': {
      playTone(ctx, 392.0, 0, 0.16, 'sawtooth', 0.18);
      playTone(ctx, 349.23, 0.15, 0.16, 'sawtooth', 0.18);
      playTone(ctx, 293.66, 0.3, 0.4, 'sawtooth', 0.2);
      break;
    }
    case 'eliminated': {
      playTone(ctx, 311.13, 0, 0.18, 'sawtooth', 0.2);
      playTone(ctx, 277.18, 0.18, 0.18, 'sawtooth', 0.2);
      playTone(ctx, 246.94, 0.36, 0.18, 'sawtooth', 0.2);
      playTone(ctx, 196.0, 0.54, 0.55, 'sawtooth', 0.24);
      break;
    }
    case 'tick': {
      playTone(ctx, 880, 0, 0.05, 'sine', 0.1);
      break;
    }
    case 'fanfare': {
      playTone(ctx, 523.25, 0, 0.14, 'triangle', 0.22);
      playTone(ctx, 659.25, 0.13, 0.14, 'triangle', 0.22);
      playTone(ctx, 783.99, 0.26, 0.14, 'triangle', 0.22);
      playTone(ctx, 1046.5, 0.4, 0.55, 'triangle', 0.26);
      break;
    }
  }
}


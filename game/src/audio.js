// Procedural WebAudio sound synthesis: granite stone clacks, ice slide rumble,
// sweeping brush hiss, and end score chimes. Safe and silent if AudioContext is unavailable.
import { createRandom } from './random.js';

export function createAudio() {
  const Ctx = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
  let ctx = null;
  let noiseBuffer = null;
  let rumbleGain = null;
  let rumbleFilter = null;
  let sweepGain = null;
  let sweepFilter = null;
  let unlocked = false;

  function buildNoiseBuffer(audioCtx) {
    const length = audioCtx.sampleRate * 2;
    const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    const rand = createRandom(7331);
    for (let i = 0; i < length; i += 1) {
      data[i] = rand() * 2 - 1;
    }
    return buffer;
  }

  function ensureStarted() {
    if (!Ctx || unlocked) return;
    try {
      ctx = new Ctx();
      noiseBuffer = buildNoiseBuffer(ctx);

      // Continuous sliding granite rumble (low-passed noise).
      const rumbleSrc = ctx.createBufferSource();
      rumbleSrc.buffer = noiseBuffer;
      rumbleSrc.loop = true;
      rumbleFilter = ctx.createBiquadFilter();
      rumbleFilter.type = 'lowpass';
      rumbleFilter.frequency.value = 150;
      rumbleGain = ctx.createGain();
      rumbleGain.gain.value = 0;
      rumbleSrc.connect(rumbleFilter).connect(rumbleGain).connect(ctx.destination);
      rumbleSrc.start();

      // Continuous sweeping brush hiss (band-passed noise).
      const sweepSrc = ctx.createBufferSource();
      sweepSrc.buffer = noiseBuffer;
      sweepSrc.loop = true;
      sweepFilter = ctx.createBiquadFilter();
      sweepFilter.type = 'bandpass';
      sweepFilter.frequency.value = 2300;
      sweepFilter.Q.value = 1.4;
      sweepGain = ctx.createGain();
      sweepGain.gain.value = 0;
      sweepSrc.connect(sweepFilter).connect(sweepGain).connect(ctx.destination);
      sweepSrc.start();

      unlocked = true;
    } catch {
      ctx = null;
    }
  }

  function unlock() {
    ensureStarted();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  function playClack(impactSpeed) {
    if (!ctx || !noiseBuffer) return;
    const now = ctx.currentTime;
    const intensity = Math.max(0.12, Math.min(1.0, impactSpeed / 5.2));

    // Crisp granite click transient.
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1180 + intensity * 420, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.045);
    oscGain.gain.setValueAtTime(0.28 * intensity, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(oscGain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);

    // Short stone body crack.
    const burst = ctx.createBufferSource();
    burst.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1750;
    filter.Q.value = 2.4;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22 * intensity, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    burst.connect(filter).connect(gain).connect(ctx.destination);
    burst.start(now);
    burst.stop(now + 0.055);
  }

  function playScoreChime(points) {
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = points > 0 ? [523.25, 659.25, 783.99] : [392.0, 349.23];
    for (let i = 0; i < notes.length; i += 1) {
      const t = now + i * 0.09;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(notes[i], t);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.30);
    }
  }

  function updateContinuous(stoneSpeed, isSweeping, sweepPhase) {
    if (!ctx || !rumbleGain || !sweepGain) return;
    const now = ctx.currentTime;
    const targetRumble = stoneSpeed > 0.08 ? Math.min(0.08, stoneSpeed * 0.012) : 0;
    rumbleGain.gain.setTargetAtTime(targetRumble, now, 0.05);
    if (rumbleFilter) {
      rumbleFilter.frequency.setTargetAtTime(110 + stoneSpeed * 22, now, 0.05);
    }

    const scrubPulse = isSweeping ? 0.45 + 0.55 * Math.abs(Math.sin(sweepPhase)) : 0;
    const targetSweep = isSweeping ? 0.075 * scrubPulse : 0;
    sweepGain.gain.setTargetAtTime(targetSweep, now, 0.03);
  }

  function stopContinuous() {
    if (!ctx || !rumbleGain || !sweepGain) return;
    const now = ctx.currentTime;
    rumbleGain.gain.setTargetAtTime(0, now, 0.04);
    sweepGain.gain.setTargetAtTime(0, now, 0.04);
  }

  return {
    unlock,
    playClack,
    playScoreChime,
    updateContinuous,
    stopContinuous,
  };
}

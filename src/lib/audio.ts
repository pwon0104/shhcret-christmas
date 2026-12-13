export interface BgmTrack {
  id: 'bgm1' | 'bgm2' | 'bgm3';
  label: string;
  src: string;
}

export const BGM_TRACKS: BgmTrack[] = [
  { id: 'bgm1', label: 'BGM 1', src: '/assets/audio/bgm1.mp3' },
  { id: 'bgm2', label: 'BGM 2', src: '/assets/audio/bgm2.mp3' },
  { id: 'bgm3', label: 'BGM 3', src: '/assets/audio/bgm3.mp3' },
];

export type SfxType = 'tap' | 'sparkle' | 'stamp' | 'paper' | 'pop';

let sharedAudioCtx: AudioContext | null = null;
let bgmGainNode: GainNode | null = null;
let bgmSourceNode: AudioBufferSourceNode | null = null;
let currentBgmSrc: string | null = null;
let bgmLoadSeq = 0;
const decodedBufferCache = new Map<string, AudioBuffer>();

export function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!sharedAudioCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function getBgmGain(ctx: AudioContext, initialVolume: number): GainNode {
  if (!bgmGainNode) {
    bgmGainNode = ctx.createGain();
    bgmGainNode.gain.setValueAtTime(Math.min(1, Math.max(0, initialVolume)), ctx.currentTime);
    bgmGainNode.connect(ctx.destination);
  }
  return bgmGainNode;
}

export function setBgmMasterVolume(volume: number) {
  const ctx = sharedAudioCtx;
  if (!ctx || !bgmGainNode) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  const clamped = Math.min(1, Math.max(0, volume));
  bgmGainNode.gain.setValueAtTime(clamped, ctx.currentTime);
}

export function stopBgmTrack() {
  bgmLoadSeq++;
  if (bgmSourceNode) {
    try {
      bgmSourceNode.stop();
      bgmSourceNode.disconnect();
    } catch {
      // ignore already stopped
    }
    bgmSourceNode = null;
  }
  currentBgmSrc = null;
}

export function isBgmPlayingNow(): boolean {
  return bgmSourceNode !== null && sharedAudioCtx?.state === 'running';
}

/**
 * Play a looping BGM track using Web Audio API (AudioBufferSourceNode -> GainNode).
 * Unlike HTMLAudioElement.volume, GainNode works reliably on iOS Safari and all mobile browsers.
 */
export async function startBgmTrack(src: string, volume: number): Promise<boolean> {
  const ctx = getAudioContext();
  if (!ctx) return false;

  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      return false;
    }
  }

  const gain = getBgmGain(ctx, volume);
  gain.gain.setValueAtTime(Math.min(1, Math.max(0, volume)), ctx.currentTime);

  // Already playing this exact track
  if (bgmSourceNode && currentBgmSrc === src) {
    return true;
  }

  const seq = ++bgmLoadSeq;

  let buffer = decodedBufferCache.get(src);
  if (!buffer) {
    try {
      const res = await fetch(src);
      if (!res.ok) return false;
      const arr = await res.arrayBuffer();
      if (seq !== bgmLoadSeq) return false;
      buffer = await ctx.decodeAudioData(arr);
      decodedBufferCache.set(src, buffer);
    } catch {
      return false;
    }
  }

  if (seq !== bgmLoadSeq) return false;

  if (bgmSourceNode) {
    try {
      bgmSourceNode.stop();
      bgmSourceNode.disconnect();
    } catch {
      // ignore
    }
    bgmSourceNode = null;
  }

  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.connect(gain);
  source.start(0);

  bgmSourceNode = source;
  currentBgmSrc = src;
  return true;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  volume: number,
  type: OscillatorType = 'sine',
  endFreq?: number
) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(Math.max(0.0001, volume), now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/**
 * Play a cute, cozy synthesized UI sound effect using Web Audio API.
 */
export function playSfx(type: SfxType, masterVolume = 0.45) {
  if (masterVolume <= 0.01) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const v = Math.min(1, Math.max(0, masterVolume));

  switch (type) {
    case 'tap': {
      playTone(ctx, 587.33, 0, 0.065, 0.1 * v, 'sine', 659.25);
      break;
    }
    case 'pop': {
      playTone(ctx, 440, 0, 0.08, 0.12 * v, 'sine', 660);
      break;
    }
    case 'paper': {
      playTone(ctx, 523.25, 0, 0.16, 0.1 * v, 'sine');
      playTone(ctx, 659.25, 0.07, 0.2, 0.1 * v, 'sine');
      playTone(ctx, 783.99, 0.14, 0.26, 0.09 * v, 'sine');
      break;
    }
    case 'stamp': {
      playTone(ctx, 220, 0, 0.08, 0.15 * v, 'triangle', 110);
      playTone(ctx, 880, 0.05, 0.22, 0.11 * v, 'sine');
      playTone(ctx, 1046.5, 0.11, 0.26, 0.09 * v, 'sine');
      break;
    }
    case 'sparkle': {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        playTone(ctx, freq, idx * 0.07, 0.3, 0.1 * v, 'sine');
      });
      break;
    }
  }
}

import homeMusicUrl from '../assets/audio/home.mp3';
import gameplayMusicUrl from '../assets/audio/gameplay.mp3';

const MUTE_STORAGE_KEY = 'bike_match_muted';
const MUSIC_STORAGE_KEY = 'bike_match_music';
const HAPTIC_STORAGE_KEY = 'bike_match_haptic';
const SFX_VOL_STORAGE_KEY = 'bike_match_sfx_vol';
const MUSIC_VOL_STORAGE_KEY = 'bike_match_music_vol';

export type MusicTrackId = 'home' | 'gameplay';

const TRACK_URLS: Record<MusicTrackId, string> = {
  home: homeMusicUrl,
  gameplay: gameplayMusicUrl,
};

/**
 * Lightweight Web Audio API procedural sound effects, multi-track BGM router, and haptic feedback.
 */
export class SoundEffects {
  private ctx: AudioContext | null = null;
  private muted = false;
  private musicOn = true;
  private hapticOn = true;
  private sfxVolume = 0.85;
  private musicVolume = 0.45;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private currentTrack: MusicTrackId = 'home';
  private bgmAudio: HTMLAudioElement | null = null;
  private bgmBufferSource: AudioBufferSourceNode | null = null;
  private bgmGainNode: GainNode | null = null;
  private failedTracks = new Set<MusicTrackId>();

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_STORAGE_KEY) === '1';
      const mus = localStorage.getItem(MUSIC_STORAGE_KEY);
      this.musicOn = mus === null ? true : mus === '1';
      const hap = localStorage.getItem(HAPTIC_STORAGE_KEY);
      this.hapticOn = hap === null ? true : hap === '1';
      const sv = Number(localStorage.getItem(SFX_VOL_STORAGE_KEY));
      if (!Number.isNaN(sv) && localStorage.getItem(SFX_VOL_STORAGE_KEY) !== null) {
        this.sfxVolume = Math.max(0, Math.min(1, sv));
      }
      const mv = Number(localStorage.getItem(MUSIC_VOL_STORAGE_KEY));
      if (!Number.isNaN(mv) && localStorage.getItem(MUSIC_VOL_STORAGE_KEY) !== null) {
        this.musicVolume = Math.max(0, Math.min(1, mv));
      }
    } catch {
      this.muted = false;
      this.musicOn = true;
      this.hapticOn = true;
    }
  }

  getSfxVolume(): number {
    return this.sfxVolume;
  }

  getMusicVolume(): number {
    return this.musicVolume;
  }

  setSfxVolume(vol: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
    try {
      localStorage.setItem(SFX_VOL_STORAGE_KEY, String(this.sfxVolume));
    } catch {
      // Ignore
    }
  }

  setMusicVolume(vol: number): void {
    this.musicVolume = Math.max(0, Math.min(1, vol));
    if (this.bgmAudio) {
      this.bgmAudio.volume = this.musicVolume;
    }
    if (this.bgmGainNode) {
      this.bgmGainNode.gain.value = this.musicVolume;
    }
    try {
      localStorage.setItem(MUSIC_VOL_STORAGE_KEY, String(this.musicVolume));
    } catch {
      // Ignore
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  isMusicEnabled(): boolean {
    return this.musicOn;
  }

  isHapticEnabled(): boolean {
    return this.hapticOn;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem(MUTE_STORAGE_KEY, this.muted ? '1' : '0');
    } catch {
      // Ignore
    }
    if (!this.muted) {
      this.playUiClick();
    }
    return this.muted;
  }

  toggleMusic(): boolean {
    this.musicOn = !this.musicOn;
    try {
      localStorage.setItem(MUSIC_STORAGE_KEY, this.musicOn ? '1' : '0');
    } catch {
      // Ignore
    }
    if (this.musicOn) {
      this.startMusicLoop();
    } else {
      this.stopMusicLoop();
    }
    return this.musicOn;
  }

  toggleHaptic(): boolean {
    this.hapticOn = !this.hapticOn;
    try {
      localStorage.setItem(HAPTIC_STORAGE_KEY, this.hapticOn ? '1' : '0');
    } catch {
      // Ignore
    }
    if (this.hapticOn) {
      this.vibrate(18);
      this.playUiClick();
    }
    return this.hapticOn;
  }

  setMusicTrack(track: MusicTrackId): void {
    if (
      this.currentTrack === track &&
      (this.bgmAudio || this.bgmBufferSource || this.musicTimer !== null)
    ) {
      return;
    }
    this.currentTrack = track;
    if (this.musicOn) {
      this.startMusicLoop();
    }
  }

  unlockFromGesture(): void {
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.musicOn) return;
    if (this.bgmAudio && this.bgmAudio.paused) {
      void this.bgmAudio.play().catch(() => {
        // Ignore if still blocked
      });
      return;
    }
    if (!this.bgmAudio && !this.bgmBufferSource && this.musicTimer === null) {
      this.startMusicLoop();
    }
  }

  vibrate(ms: number): void {
    if (!this.hapticOn) return;
    try {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(ms);
      }
    } catch {
      // Ignore unsupported environments
    }
  }

  private startMusicLoop(): void {
    this.stopMusicLoop();
    if (!this.musicOn) return;

    const track = this.currentTrack;
    if (!this.failedTracks.has(track) && typeof Audio !== 'undefined') {
      const audio = new Audio(TRACK_URLS[track]);
      audio.loop = true;
      audio.volume = this.musicVolume;
      audio.addEventListener('error', () => {
        if (this.bgmAudio !== audio) return;
        this.bgmAudio = null;
        void this.tryWebAudioTrackFallback(track);
      });
      this.bgmAudio = audio;
      void audio.play().catch((err: unknown) => {
        if (this.bgmAudio !== audio) return;
        const errName = err instanceof Error ? err.name : '';
        // If browser blocked autoplay, keep bgmAudio so unlockFromGesture() can resume it
        if (errName === 'NotAllowedError') return;
        this.bgmAudio = null;
        void this.tryWebAudioTrackFallback(track);
      });
      return;
    }

    this.startSynthFallbackLoop();
  }

  private async tryWebAudioTrackFallback(track: MusicTrackId): Promise<void> {
    if (!this.musicOn || this.currentTrack !== track) return;
    try {
      const ctx = this.ensureRawContext();
      if (!ctx) throw new Error('No AudioContext');
      const res = await fetch(TRACK_URLS[track]);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = await res.arrayBuffer();
      const decoded = await ctx.decodeAudioData(buf);
      if (!this.musicOn || this.currentTrack !== track) return;

      this.stopMusicLoop();
      const source = ctx.createBufferSource();
      source.buffer = decoded;
      source.loop = true;
      const gain = ctx.createGain();
      gain.gain.value = this.musicVolume;
      source.connect(gain);
      gain.connect(ctx.destination);
      source.start(0);
      this.bgmBufferSource = source;
      this.bgmGainNode = gain;
    } catch {
      this.failedTracks.add(track);
      if (this.musicOn && this.currentTrack === track) {
        this.startSynthFallbackLoop();
      }
    }
  }

  private startSynthFallbackLoop(): void {
    if (this.musicTimer !== null || !this.musicOn) return;
    // Fallback procedural marimba loop if external MP3 files are not yet placed in public/assets/audio/
    const notes = [523.25, 659.25, 783.99, 659.25, 587.33, 783.99, 880.0, 783.99];
    this.musicTimer = window.setInterval(() => {
      if (!this.musicOn) return;
      const ctx = this.ensureRawContext();
      if (!ctx) return;
      const freq = notes[this.musicStep % notes.length];
      this.musicStep++;
      this.playNoteOnContext(ctx, freq, freq, 0.22, 'sine', 0.06 * this.musicVolume, 0);
    }, 380);
  }

  private stopMusicLoop(): void {
    if (this.bgmAudio) {
      const prev = this.bgmAudio;
      this.bgmAudio = null;
      prev.pause();
      prev.removeAttribute('src');
      prev.load();
    }
    if (this.bgmBufferSource) {
      try {
        this.bgmBufferSource.stop();
        this.bgmBufferSource.disconnect();
      } catch {
        // Ignore already stopped
      }
      this.bgmBufferSource = null;
    }
    if (this.bgmGainNode) {
      this.bgmGainNode.disconnect();
      this.bgmGainNode = null;
    }
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private ensureRawContext(): AudioContext | null {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private ensureSfxContext(): AudioContext | null {
    if (this.muted) return null;
    return this.ensureRawContext();
  }

  private playNoteOnContext(
    ctx: AudioContext,
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType,
    gainPeak: number,
    delaySec: number
  ): void {
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + durationSec);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.01);
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType,
    gainPeak = 0.12,
    delaySec = 0
  ): void {
    const ctx = this.ensureSfxContext();
    if (!ctx || this.sfxVolume <= 0) return;
    this.playNoteOnContext(ctx, freqStart, freqEnd, durationSec, type, gainPeak * this.sfxVolume, delaySec);
  }

  playExit(): void {
    const jitter = 0.96 + Math.random() * 0.08;
    this.playTone(250 * jitter, 510 * jitter, 0.11, 'triangle', 0.11);
    this.vibrate(10);
  }

  playLand(): void {
    const jitter = 0.96 + Math.random() * 0.08;
    this.playTone(340 * jitter, 185 * jitter, 0.055, 'sine', 0.1);
  }

  playKeyUnlock(): void {
    this.playTone(659.25, 880.0, 0.11, 'triangle', 0.14, 0);
    this.playTone(987.77, 1318.5, 0.16, 'sine', 0.14, 0.08);
    this.vibrate(24);
  }

  playSignalFlip(isRed: boolean): void {
    if (isRed) {
      this.playTone(420, 310, 0.06, 'sine', 0.075);
    } else {
      this.playTone(480, 660, 0.065, 'sine', 0.08);
    }
  }

  playTarpReveal(): void {
    this.playTone(320, 640, 0.09, 'triangle', 0.10, 0);
    this.playTone(740, 920, 0.11, 'sine', 0.09, 0.055);
  }

  playStarChime(stars: number): void {
    const pitches = [587.33, 739.99, 880.0];
    for (let i = 0; i < Math.min(3, Math.max(1, stars)); i++) {
      this.playTone(pitches[i], pitches[i], 0.14, 'triangle', 0.11, i * 0.09);
    }
  }

  playBlocked(): void {
    this.playTone(145, 105, 0.07, 'triangle', 0.14, 0);
    this.playTone(115, 85, 0.08, 'triangle', 0.12, 0.065);
    this.vibrate(28);
  }

  playGarageSpawn(): void {
    this.playTone(210, 330, 0.085, 'sine', 0.09, 0.04);
  }

  playMatch(): void {
    this.playTone(523.25, 523.25, 0.11, 'triangle', 0.13, 0);
    this.playTone(659.25, 659.25, 0.12, 'triangle', 0.13, 0.045);
    this.playTone(783.99, 880.0, 0.18, 'sine', 0.15, 0.09);
    this.vibrate(22);
  }

  playBooster(): void {
    this.playTone(392.0, 587.33, 0.12, 'sine', 0.13, 0);
    this.playTone(587.33, 880.0, 0.16, 'triangle', 0.13, 0.07);
    this.vibrate(20);
  }

  playUiClick(): void {
    this.playTone(460, 560, 0.045, 'sine', 0.08);
  }

  playWin(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, n, 0.18, 'triangle', 0.13, idx * 0.08);
    });
    this.vibrate(40);
  }

  playLose(): void {
    this.playTone(330, 293.66, 0.16, 'triangle', 0.12, 0);
    this.playTone(277.18, 220, 0.28, 'triangle', 0.12, 0.15);
    this.vibrate(50);
  }
}

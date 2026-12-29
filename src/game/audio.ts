type SoundKey = 'buzz' | 'fire' | 'zap' | 'miss';

const SOUND_PATHS: Record<SoundKey, string> = {
  buzz: `${import.meta.env.BASE_URL}assets/audio/buzz.mp3`,
  fire: `${import.meta.env.BASE_URL}assets/audio/fire.mp3`,
  zap: `${import.meta.env.BASE_URL}assets/audio/zap.mp3`,
  miss: `${import.meta.env.BASE_URL}assets/audio/miss.mp3`,
};

/**
 * Reliable Web Audio manager using the exact uploaded MP3 assets.
 * Handles mobile/desktop autoplay unlocking, prevents duplicate BUZZ loops,
 * pauses/resumes cleanly, and respects the global sound toggle.
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private buffers = new Map<SoundKey, AudioBuffer>();
  private loadingPromise: Promise<void> | null = null;
  private buzzSource: AudioBufferSourceNode | null = null;
  private buzzGain: GainNode | null = null;
  private shouldBuzz = false;
  private paused = false;
  private enabled = true;
  private unlocked = false;

  constructor(initialEnabled: boolean) {
    this.enabled = initialEnabled;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(enabled ? 1 : 0, this.ctx.currentTime, 0.02);
    }
    if (!enabled) {
      this.stopBuzzInternal();
    } else if (this.shouldBuzz && !this.paused) {
      this.startBuzzInternal();
    }
  }

  public toggle(): boolean {
    this.setEnabled(!this.enabled);
    return this.enabled;
  }

  /**
   * Must be called inside a user gesture handler on mobile/desktop browsers.
   */
  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? 1 : 0;
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        // Retry gracefully on next interaction
      });
    }

    this.unlocked = true;
    void this.ensureLoaded();

    if (this.shouldBuzz && !this.paused && this.enabled) {
      this.startBuzzInternal();
    }
  }

  public ensureLoaded(): Promise<void> {
    if (this.loadingPromise) return this.loadingPromise;
    if (!this.ctx) return Promise.resolve();

    const ctx = this.ctx;
    this.loadingPromise = (async () => {
      const keys = Object.keys(SOUND_PATHS) as SoundKey[];
      await Promise.all(
        keys.map(async (key) => {
          if (this.buffers.has(key)) return;
          try {
            const res = await fetch(SOUND_PATHS[key]);
            if (!res.ok) return;
            const arrayBuffer = await res.arrayBuffer();
            const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
            this.buffers.set(key, decoded);
          } catch {
            // Leave missing buffer silent rather than substituting synthetic sound
          }
        })
      );

      if (this.shouldBuzz && !this.paused && this.enabled) {
        this.startBuzzInternal();
      }
    })();

    return this.loadingPromise;
  }

  public setBuzzActive(active: boolean): void {
    this.shouldBuzz = active;
    if (active && !this.paused && this.enabled && this.unlocked) {
      this.startBuzzInternal();
    } else {
      this.stopBuzzInternal();
    }
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.stopBuzzInternal();
      if (this.ctx && this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => {});
      }
    } else {
      if (this.ctx && this.ctx.state === 'suspended' && this.unlocked) {
        void this.ctx.resume().catch(() => {});
      }
      if (this.shouldBuzz && this.enabled && this.unlocked) {
        this.startBuzzInternal();
      }
    }
  }

  public playFire(): void {
    this.playOneShot('fire', 0.95);
  }

  public playZap(): void {
    this.playOneShot('zap', 1.0);
  }

  public playMiss(): void {
    this.playOneShot('miss', 0.9);
  }

  public stopAll(): void {
    this.shouldBuzz = false;
    this.stopBuzzInternal();
  }

  public destroy(): void {
    this.stopAll();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
    }
  }

  private playOneShot(key: SoundKey, volume: number): void {
    if (!this.enabled || this.paused) return;
    if (!this.ctx || !this.masterGain) {
      this.unlock();
    }
    if (!this.ctx || !this.masterGain) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }

    const buffer = this.buffers.get(key);
    if (!buffer) {
      void this.ensureLoaded();
      return;
    }

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;

    const gain = this.ctx.createGain();
    gain.gain.value = volume;

    source.connect(gain);
    gain.connect(this.masterGain);
    source.start(0);
  }

  private startBuzzInternal(): void {
    if (this.buzzSource) return; // Prevent overlapping duplicate buzz loops
    if (!this.ctx || !this.masterGain || !this.enabled || this.paused) return;
    const buffer = this.buffers.get('buzz');
    if (!buffer) return;

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.001;
    gain.gain.setTargetAtTime(0.45, this.ctx.currentTime, 0.06);

    source.connect(gain);
    gain.connect(this.masterGain);
    source.start(0);

    source.onended = () => {
      if (this.buzzSource === source) {
        this.buzzSource = null;
        this.buzzGain = null;
      }
    };

    this.buzzSource = source;
    this.buzzGain = gain;
  }

  private stopBuzzInternal(): void {
    if (!this.buzzSource) return;
    const src = this.buzzSource;
    const gn = this.buzzGain;
    this.buzzSource = null;
    this.buzzGain = null;

    if (this.ctx && gn) {
      try {
        gn.gain.cancelScheduledValues(this.ctx.currentTime);
        gn.gain.setValueAtTime(gn.gain.value, this.ctx.currentTime);
        gn.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.035);
        src.stop(this.ctx.currentTime + 0.045);
      } catch {
        try {
          src.stop();
        } catch {
          // Already stopped
        }
      }
    } else {
      try {
        src.stop();
      } catch {
        // Already stopped
      }
    }
  }
}

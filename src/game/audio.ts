type SoundKey = 'buzz' | 'fire' | 'zap' | 'miss' | 'ghee' | 'mg';

const SOUND_PATHS: Record<SoundKey, string> = {
  buzz: `${import.meta.env.BASE_URL}assets/audio/buzz.mp3`,
  fire: `${import.meta.env.BASE_URL}assets/audio/fire.mp3`,
  zap: `${import.meta.env.BASE_URL}assets/audio/zap.mp3`,
  miss: `${import.meta.env.BASE_URL}assets/audio/miss.mp3`,
  ghee: `${import.meta.env.BASE_URL}assets/audio/ghee.mp3`,
  mg: `${import.meta.env.BASE_URL}assets/audio/mg.mp3`,
};

/**
 * Reliable hybrid AudioManager using the exact uploaded MP3 assets.
 *
 * Uses Web Audio API (when unlocked & decoded) for ultra-low-latency mixing,
 * with automatic HTML5 <audio> fallback so sound plays reliably across iOS
 * Safari, Android Chrome, and desktop browsers regardless of codec/autoplay
 * quirks. Prevents duplicate BUZZ loops and respects pause/mute state.
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private rawBytes = new Map<SoundKey, ArrayBuffer>();
  private buffers = new Map<SoundKey, AudioBuffer>();
  private htmlPools = new Map<SoundKey, HTMLAudioElement[]>();
  private htmlBuzz: HTMLAudioElement | null = null;

  private fetchPromise: Promise<void> | null = null;
  private decodePromise: Promise<void> | null = null;
  private buzzSource: AudioBufferSourceNode | null = null;
  private activeBuzzEngine: 'none' | 'webaudio' | 'html' = 'none';

  private shouldBuzz = false;
  private paused = false;
  private enabled = true;
  private unlocked = false;
  private htmlPrimed = false;

  constructor(initialEnabled: boolean) {
    this.enabled = initialEnabled;
    this.initHtmlAudio();
    void this.prefetchRawBytes();
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.value = enabled ? 1 : 0;
    }
    if (!enabled) {
      this.stopBuzzInternal();
      this.stopHtmlOneShots();
    } else if (this.shouldBuzz && !this.paused) {
      this.startBuzzInternal();
    }
  }

  public toggle(): boolean {
    this.setEnabled(!this.enabled);
    return this.enabled;
  }

  /**
   * Call inside any user gesture handler (pointerdown / touchstart / click / keydown).
   * Plays a tiny silent Web Audio pulse + unlocks HTML5 audio so both engines
   * are immediately authorized on iOS Safari, Android Chrome, and desktop.
   */
  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        try {
          this.ctx = new AudioCtx();
          this.masterGain = this.ctx.createGain();
          this.masterGain.gain.value = this.enabled ? 1 : 0;
          this.masterGain.connect(this.ctx.destination);
        } catch (err) {
          console.warn('Web Audio init failed, using HTML5 audio fallback:', err);
          this.ctx = null;
          this.masterGain = null;
        }
      }
    }

    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx
          .resume()
          .then(() => {
            this.unlocked = true;
            if (this.shouldBuzz && !this.paused && this.enabled) {
              this.startBuzzInternal();
            }
          })
          .catch((err) => {
            console.warn('AudioContext resume failed:', err);
          });
      }

      // 1-sample silent buffer pulse unlocks Web Audio strictly on iOS Safari
      if (!this.unlocked) {
        try {
          const silent = this.ctx.createBuffer(1, 1, 22050);
          const src = this.ctx.createBufferSource();
          src.buffer = silent;
          src.connect(this.ctx.destination);
          src.start(0);
        } catch {
          // Ignore silent unlock errors
        }
      }

      void this.decodeAllBuffers();
    }

    this.primeHtmlAudio();
    this.unlocked = true;

    if (this.shouldBuzz && !this.paused && this.enabled) {
      this.startBuzzInternal();
    }
  }

  public setBuzzActive(active: boolean): void {
    this.shouldBuzz = active;
    if (active && !this.paused && this.enabled) {
      this.startBuzzInternal();
    } else {
      this.stopBuzzInternal();
    }
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.stopBuzzInternal();
      this.stopHtmlOneShots();
      if (this.ctx && this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => {});
      }
    } else {
      if (this.ctx && this.ctx.state === 'suspended' && this.unlocked) {
        void this.ctx
          .resume()
          .then(() => {
            if (this.shouldBuzz && !this.paused && this.enabled) {
              this.startBuzzInternal();
            }
          })
          .catch(() => {});
      }
      if (this.shouldBuzz && this.enabled && this.unlocked) {
        this.startBuzzInternal();
      }
    }
  }

  public playFire(volume = 1.0): void {
    this.playOneShot('fire', volume);
  }

  public playZap(): void {
    this.playOneShot('zap', 1.0);
  }

  public playMiss(): void {
    this.playOneShot('miss', 0.95);
  }

  public playGhee(): void {
    this.playOneShot('ghee', 1.0);
  }

  public playMg(): void {
    this.playOneShot('mg', 1.0);
  }

  public stopAll(): void {
    this.shouldBuzz = false;
    this.stopBuzzInternal();
    this.stopHtmlOneShots();
  }

  public destroy(): void {
    this.stopAll();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
    }
    this.htmlBuzz = null;
    this.htmlPools.clear();
  }

  private initHtmlAudio(): void {
    if (typeof Audio === 'undefined') return;

    const buzz = new Audio(SOUND_PATHS.buzz);
    buzz.preload = 'auto';
    buzz.loop = true;
    buzz.volume = 0.52;
    buzz.setAttribute('playsinline', '');
    buzz.load();
    this.htmlBuzz = buzz;

    // Small element pools allow overlapping rapid fire/zap/miss/ghee/mg effects cleanly
    const oneShots: SoundKey[] = ['fire', 'zap', 'miss', 'ghee', 'mg'];
    for (const key of oneShots) {
      const pool: HTMLAudioElement[] = [];
      const count = key === 'fire' || key === 'mg' ? 5 : 3;
      for (let i = 0; i < count; i++) {
        const el = new Audio(SOUND_PATHS[key]);
        el.preload = 'auto';
        el.setAttribute('playsinline', '');
        el.load();
        pool.push(el);
      }
      this.htmlPools.set(key, pool);
    }
  }

  private primeHtmlAudio(): void {
    if (this.htmlPrimed || !this.htmlBuzz) return;
    this.htmlPrimed = true;
    // Brief muted play/pause on gesture unlocks HTML5 audio playback on iOS/Android
    try {
      const b = this.htmlBuzz;
      b.muted = true;
      const p = b.play();
      if (p && typeof p.then === 'function') {
        void p
          .then(() => {
            if (!this.enabled || this.activeBuzzEngine !== 'html') {
              b.pause();
              b.currentTime = 0;
            }
            b.muted = false;
          })
          .catch(() => {
            b.muted = false;
            this.htmlPrimed = false;
          });
      } else {
        b.muted = false;
      }
    } catch {
      this.htmlPrimed = false;
    }
  }

  private prefetchRawBytes(): Promise<void> {
    if (this.fetchPromise) return this.fetchPromise;
    const keys = Object.keys(SOUND_PATHS) as SoundKey[];
    this.fetchPromise = Promise.all(
      keys.map(async (key) => {
        try {
          const res = await fetch(SOUND_PATHS[key]);
          if (!res.ok) {
            console.warn(`Audio fetch failed (${res.status}): ${SOUND_PATHS[key]}`);
            return;
          }
          const ab = await res.arrayBuffer();
          this.rawBytes.set(key, ab);
        } catch (err) {
          console.warn(`Audio fetch error for ${key}:`, err);
        }
      })
    ).then(() => {
      if (this.ctx) {
        void this.decodeAllBuffers();
      }
    });
    return this.fetchPromise;
  }

  private decodeAllBuffers(): Promise<void> {
    if (!this.ctx) return Promise.resolve();
    if (this.decodePromise) return this.decodePromise;

    const ctx = this.ctx;
    this.decodePromise = (async () => {
      await this.prefetchRawBytes();
      const keys = Object.keys(SOUND_PATHS) as SoundKey[];
      await Promise.all(
        keys.map(async (key) => {
          if (this.buffers.has(key)) return;
          const raw = this.rawBytes.get(key);
          if (!raw) return;
          try {
            const decoded = await ctx.decodeAudioData(raw.slice(0));
            this.buffers.set(key, decoded);
          } catch (err) {
            console.warn(`Web Audio decode failed for ${key}, using HTML5 fallback:`, err);
          }
        })
      );

      // If buzz should already be active, upgrade or start it now!
      if (this.shouldBuzz && !this.paused && this.enabled && this.activeBuzzEngine !== 'webaudio') {
        this.startBuzzInternal();
      }
    })();

    return this.decodePromise;
  }

  private playOneShot(key: SoundKey, volume: number): void {
    if (!this.enabled || this.paused) return;
    if (!this.unlocked) {
      this.unlock();
    }

    // Prefer Web Audio only when context is actively running AND buffer is decoded
    if (
      this.ctx &&
      this.masterGain &&
      this.ctx.state === 'running' &&
      this.buffers.has(key)
    ) {
      try {
        const buffer = this.buffers.get(key)!;
        const source = this.ctx.createBufferSource();
        source.buffer = buffer;

        const gain = this.ctx.createGain();
        gain.gain.value = volume;

        source.connect(gain);
        gain.connect(this.masterGain);
        source.start(0);
        return;
      } catch (err) {
        console.warn(`Web Audio play failed for ${key}, falling back to HTML5:`, err);
      }
    }

    // Fallback: HTML5 <audio> pool (works reliably even if Web Audio is still resuming)
    this.playHtmlOneShot(key, volume);
  }

  private playHtmlOneShot(key: SoundKey, volume: number): void {
    const pool = this.htmlPools.get(key);
    if (!pool || pool.length === 0) return;
    if ((key === 'ghee' || key === 'mg') && !this.rawBytes.has(key)) return;

    // Pick an idle element, or recycle the first one
    let el = pool.find((item) => item.paused || item.ended);
    if (!el) {
      el = pool[0];
    }

    try {
      el.pause();
      el.currentTime = 0;
      el.volume = Math.max(0, Math.min(1, volume));
      el.muted = false;
      const p = el.play();
      if (p && typeof p.catch === 'function') {
        void p.catch((err) => {
          console.warn(`HTML5 audio play blocked for ${key}:`, err);
        });
      }
    } catch (err) {
      console.warn(`HTML5 audio error for ${key}:`, err);
    }
  }

  private stopHtmlOneShots(): void {
    for (const pool of this.htmlPools.values()) {
      for (const el of pool) {
        try {
          el.pause();
          el.currentTime = 0;
        } catch {
          // Ignore
        }
      }
    }
  }

  private startBuzzInternal(): void {
    if (!this.enabled || this.paused) return;

    const webAudioReady =
      Boolean(this.ctx) &&
      Boolean(this.masterGain) &&
      this.ctx!.state === 'running' &&
      this.buffers.has('buzz');

    if (webAudioReady) {
      if (this.activeBuzzEngine === 'webaudio' && this.buzzSource) return;
      // Stop HTML buzz cleanly before switching so loops NEVER overlap
      this.stopHtmlBuzz();

      try {
        const buffer = this.buffers.get('buzz')!;
        const source = this.ctx!.createBufferSource();
        source.buffer = buffer;
        source.loop = true;

        const gain = this.ctx!.createGain();
        gain.gain.value = 0.52;

        source.connect(gain);
        gain.connect(this.masterGain!);
        source.start(0);

        source.onended = () => {
            if (this.buzzSource === source) {
              this.buzzSource = null;
              if (this.activeBuzzEngine === 'webaudio') {
                this.activeBuzzEngine = 'none';
              }
            }
          };

          this.buzzSource = source;
          this.activeBuzzEngine = 'webaudio';
        return;
      } catch (err) {
        console.warn('Web Audio buzz failed, falling back to HTML5:', err);
      }
    }

    // Fallback to HTML5 looping buzz
    if (this.activeBuzzEngine === 'html' && this.htmlBuzz && !this.htmlBuzz.paused) return;
    this.stopWebAudioBuzz();

    if (this.htmlBuzz) {
      try {
        this.htmlBuzz.loop = true;
        this.htmlBuzz.volume = 0.52;
        this.htmlBuzz.muted = false;
        const p = this.htmlBuzz.play();
        if (p && typeof p.then === 'function') {
          this.activeBuzzEngine = 'html';
          void p.catch(() => {
            if (this.activeBuzzEngine === 'html') {
              this.activeBuzzEngine = 'none';
            }
          });
        } else {
          this.activeBuzzEngine = 'html';
        }
      } catch {
        this.activeBuzzEngine = 'none';
      }
    }
  }

  private stopBuzzInternal(): void {
    this.stopWebAudioBuzz();
    this.stopHtmlBuzz();
    this.activeBuzzEngine = 'none';
  }

  private stopWebAudioBuzz(): void {
    if (!this.buzzSource) return;
    const src = this.buzzSource;
    this.buzzSource = null;
    try {
      src.stop();
      src.disconnect();
    } catch {
      // Already stopped
    }
  }

  private stopHtmlBuzz(): void {
    if (!this.htmlBuzz) return;
    try {
      this.htmlBuzz.pause();
      this.htmlBuzz.currentTime = 0;
    } catch {
      // Ignore
    }
  }
}

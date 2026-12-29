import Phaser from 'phaser';
import { AimingController } from '../game/aiming';
import { AudioManager } from '../game/audio';
import { CharacterRig } from '../game/character';
import { rayBoundsEnd, rayCircleIntersect } from '../game/collision';
import {
  GAME_HEIGHT,
  GAME_WIDTH,
  GHEE_BEAM_HALF_WIDTH,
  GHEE_POWERUP_DURATION,
  GHEE_SPAWN_MAX,
  GHEE_SPAWN_MIN,
  MAX_DELTA_SECONDS,
  NORMAL_BEAM_HALF_WIDTH,
  PIVOT_X,
  PIVOT_Y,
  TIME_ATTACK_DURATION,
} from '../game/constants';
import { getDifficultyConfig } from '../game/difficulty';
import { EffectsManager } from '../game/effects';
import { GheeBottle } from '../game/ghee';
import { Mosquito } from '../game/mosquito';
import { ScoreManager } from '../game/scoring';
import { loadPreferences, savePreferences } from '../game/storage';
import type { GameMode, GameSnapshot, ScreenState, StoredPreferences } from '../game/types';

export type SnapshotListener = (snapshot: GameSnapshot) => void;

export class MainScene extends Phaser.Scene {
  private prefs: StoredPreferences;
  private audio: AudioManager;
  private scoring: ScoreManager;
  private character!: CharacterRig;
  private aiming!: AimingController;
  private effects!: EffectsManager;

  private mosquitoes: Mosquito[] = [];
  private gheeBottle: GheeBottle | null = null;
  private gheeSpawnTimer = 18;
  private gheeActive = false;
  private gheeRemaining = 0;
  private screen: ScreenState = 'menu';
  private mode: GameMode = 'endless';
  private timeRemaining = TIME_ATTACK_DURATION;
  private spawnTimer = 0.2;
  private activePointerId: number | null = null;
  private spaceHeld = false;
  private steerLeftHeld = false;
  private steerRightHeld = false;
  private lastReportedSecond = TIME_ATTACK_DURATION;

  private onSnapshot: SnapshotListener | null = null;
  private onGheeTick: ((remaining: number, duration: number, active: boolean) => void) | null = null;
  private cleanupFns: Array<() => void> = [];

  constructor() {
    super({ key: 'MainScene' });
    this.prefs = loadPreferences();
    this.mode = this.prefs.lastMode;
    this.audio = new AudioManager(this.prefs.soundEnabled);
    this.scoring = new ScoreManager(this.prefs);
  }

  public setSnapshotListener(listener: SnapshotListener): void {
    this.onSnapshot = listener;
    this.emitSnapshot();
  }

  public setGheeTickListener(
    listener: (remaining: number, duration: number, active: boolean) => void
  ): void {
    this.onGheeTick = listener;
  }

  public create(): void {
    this.character = new CharacterRig(this);
    this.aiming = new AimingController(this);
    this.effects = new EffectsManager(this);

    this.bindInputs();
    this.spawnMenuAmbientMosquitoes();
    this.emitSnapshot();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.cleanup());
    this.events.once(Phaser.Scenes.Events.DESTROY, () => this.cleanup());
  }

  public update(_time: number, deltaMs: number): void {
    const dt = Math.min(MAX_DELTA_SECONDS, Math.max(0, deltaMs / 1000));

    if (this.screen === 'paused') {
      // Freeze character? Let subtle pause freeze EVERYTHING cleanly.
      return;
    }

    if (this.screen === 'menu' || this.screen === 'gameover') {
      this.character.setAimAngle(null);
      this.character.update(dt);
      this.effects.update(dt);
      this.updateMosquitoesMenu(dt);
      return;
    }

    // ACTIVE GAMEPLAY
    const diff = getDifficultyConfig(this.scoring.getTotalKills());

    // Time Attack countdown
    if (this.mode === 'time-attack') {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      const ceilSec = Math.ceil(this.timeRemaining);
      if (ceilSec !== this.lastReportedSecond) {
        this.lastReportedSecond = ceilSec;
        this.emitSnapshot();
      }
      if (this.timeRemaining <= 0) {
        this.finishGame();
        return;
      }
    }

    // Update drag-aim line (and keyboard steering if holding Space)
    const steerDir = (this.steerRightHeld ? 1 : 0) - (this.steerLeftHeld ? 1 : 0);
    this.aiming.update(dt, steerDir, diff.aimSweepSpeedRad);
    this.character.setAimAngle(this.aiming.isAiming() ? this.aiming.getAngle() : null);

    // Update flying mosquitoes even while aiming
    for (let i = this.mosquitoes.length - 1; i >= 0; i--) {
      const m = this.mosquitoes[i];
      const res = m.update(dt);
      if (res.exited) {
        m.destroy();
        this.mosquitoes.splice(i, 1);
      }
    }

    // Spawner: keep 1 initially, scale up with difficulty
    if (this.mosquitoes.length < diff.maxSimultaneous) {
      this.spawnTimer -= dt;
      if (this.mosquitoes.length === 0 && this.spawnTimer > 0.35) {
        this.spawnTimer = 0.35;
      }
      if (this.spawnTimer <= 0) {
        this.mosquitoes.push(new Mosquito(this, diff));
        this.spawnTimer = Phaser.Math.FloatBetween(diff.spawnDelayMin, diff.spawnDelayMax);
      }
    } else {
      this.spawnTimer = Math.max(0.25, this.spawnTimer);
    }

    // Sync BUZZ loop strictly with active mosquito presence
    this.audio.setBuzzActive(this.mosquitoes.length > 0);

    // NANNUMAL GHEE power-up duration countdown & random bottle spawner
    this.updateGheeSystem(dt);

    // Character & VFX
    this.character.update(dt);
    this.effects.update(dt);
  }

  public setMode(mode: GameMode): void {
    this.mode = mode;
    this.prefs.lastMode = mode;
    savePreferences(this.prefs);
    this.emitSnapshot();
  }

  public startGame(mode?: GameMode): void {
    this.audio.unlock();
    if (mode) {
      this.mode = mode;
      this.prefs.lastMode = mode;
      savePreferences(this.prefs);
    }

    this.clearMosquitoes();
    this.clearGheeState();
    this.effects.clearAll();
    this.aiming.reset();
    this.character.reset();
    this.scoring.reset(this.mode);

    this.activePointerId = null;
    this.spaceHeld = false;
    this.steerLeftHeld = false;
    this.steerRightHeld = false;
    this.timeRemaining = TIME_ATTACK_DURATION;
    this.lastReportedSecond = TIME_ATTACK_DURATION;
    this.screen = 'playing';

    this.audio.setPaused(false);

    // Spawn the first mosquito immediately so gameplay feels snappy!
    const initialDiff = getDifficultyConfig(0);
    this.mosquitoes.push(new Mosquito(this, initialDiff));
    this.spawnTimer = Phaser.Math.FloatBetween(0.55, 0.9);
    this.audio.setBuzzActive(true);

    this.emitSnapshot();
  }

  public pauseGame(): void {
    if (this.screen !== 'playing') return;
    this.screen = 'paused';
    this.activePointerId = null;
    this.spaceHeld = false;
    this.aiming.cancelAiming();
    this.audio.setPaused(true);
    this.emitSnapshot();
  }

  public resumeGame(): void {
    if (this.screen !== 'paused') return;
    this.screen = 'playing';
    // Clear any stale held input so resuming never fires unintentionally
    this.activePointerId = null;
    this.spaceHeld = false;
    this.aiming.cancelAiming();
    this.audio.setPaused(false);
    this.audio.setBuzzActive(this.mosquitoes.length > 0);
    this.emitSnapshot();
  }

  public restartGame(): void {
    this.startGame(this.mode);
  }

  public returnToMenu(): void {
    this.screen = 'menu';
    this.activePointerId = null;
    this.spaceHeld = false;
    this.aiming.reset();
    this.effects.clearAll();
    this.character.reset();
    this.clearMosquitoes();
    this.clearGheeState();
    this.audio.setPaused(false);
    this.audio.setBuzzActive(false);
    this.spawnMenuAmbientMosquitoes();
    this.emitSnapshot();
  }

  public toggleSound(): void {
    this.audio.unlock();
    const enabled = this.audio.toggle();
    this.prefs.soundEnabled = enabled;
    savePreferences(this.prefs);
    if (enabled && this.screen === 'playing') {
      this.audio.setBuzzActive(this.mosquitoes.length > 0);
    }
    this.emitSnapshot();
  }

  public getSnapshot(): GameSnapshot {
    return {
      screen: this.screen,
      mode: this.mode,
      timeRemaining: this.timeRemaining,
      stats: this.scoring.getStats(),
      bestEndless: this.prefs.bestEndless,
      bestTimeAttack: this.prefs.bestTimeAttack,
      soundEnabled: this.prefs.soundEnabled,
      gheeActive: this.gheeActive,
      gheeRemaining: this.gheeRemaining,
      gheeDuration: GHEE_POWERUP_DURATION,
    };
  }

  private finishGame(): void {
    this.screen = 'gameover';
    this.activePointerId = null;
    this.spaceHeld = false;
    this.aiming.cancelAiming();
    this.clearGheeBottleOnly();
    this.audio.setBuzzActive(false);
    this.emitSnapshot();
  }

  private updateGheeSystem(dt: number): void {
    if (this.gheeActive) {
      this.gheeRemaining = Math.max(0, this.gheeRemaining - dt);
      if (this.onGheeTick) {
        this.onGheeTick(this.gheeRemaining, GHEE_POWERUP_DURATION, true);
      }
      if (this.gheeRemaining <= 0) {
        this.gheeActive = false;
        this.gheeRemaining = 0;
        this.aiming.setGheeActive(false);
        this.scheduleNextGheeSpawn();
        this.emitSnapshot();
      }
      return;
    }

    if (this.gheeBottle) {
      const res = this.gheeBottle.update(dt);
      if (res.expired) {
        this.clearGheeBottleOnly();
        this.scheduleNextGheeSpawn();
      }
      return;
    }

    this.gheeSpawnTimer -= dt;
    if (this.gheeSpawnTimer <= 0) {
      this.gheeBottle = new GheeBottle(this);
    }
  }

  private scheduleNextGheeSpawn(): void {
    this.gheeSpawnTimer = Phaser.Math.FloatBetween(GHEE_SPAWN_MIN, GHEE_SPAWN_MAX);
  }

  private clearGheeBottleOnly(): void {
    if (this.gheeBottle) {
      this.gheeBottle.destroy();
      this.gheeBottle = null;
    }
  }

  private clearGheeState(): void {
    this.clearGheeBottleOnly();
    this.gheeActive = false;
    this.gheeRemaining = 0;
    this.aiming?.setGheeActive(false);
    this.scheduleNextGheeSpawn();
    if (this.onGheeTick) {
      this.onGheeTick(0, GHEE_POWERUP_DURATION, false);
    }
  }

  private fireShot(angle: number): void {
    this.audio.playFire();
    this.scoring.recordShot();
    this.character.triggerFire();

    const wasGheeActive = this.gheeActive;
    const beamHalfWidth = wasGheeActive ? GHEE_BEAM_HALF_WIDTH : NORMAL_BEAM_HALF_WIDTH;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const edge = rayBoundsEnd(PIVOT_X, PIVOT_Y, dx, dy, GAME_WIDTH, GAME_HEIGHT, 24);

    // 1. Check NANNUMAL GHEE bottle hit (must NOT increase Total Kills!)
    let hitBottle = false;
    let bottleX = 0;
    let bottleY = 0;
    if (this.gheeBottle && this.gheeBottle.alive) {
      const bHit = rayCircleIntersect(
        PIVOT_X,
        PIVOT_Y,
        dx,
        dy,
        this.gheeBottle.x,
        this.gheeBottle.y,
        this.gheeBottle.hitboxRadius + beamHalfWidth
      );
      if (bHit.hit) {
        hitBottle = true;
        bottleX = this.gheeBottle.x;
        bottleY = this.gheeBottle.y;
        this.clearGheeBottleOnly();
        this.gheeActive = true;
        this.gheeRemaining = GHEE_POWERUP_DURATION;
        this.aiming.setGheeActive(true);
        this.effects.spawnGheeActivation(bottleX, bottleY);
        this.character.triggerHitCelebration();
      }
    }

    // 2. Check mosquito hits (4x wider multi-kill beam in Ghee mode!)
    if (wasGheeActive) {
      const hitIndices: number[] = [];
      for (let i = 0; i < this.mosquitoes.length; i++) {
        const m = this.mosquitoes[i];
        if (!m.alive) continue;
        const result = rayCircleIntersect(
          PIVOT_X,
          PIVOT_Y,
          dx,
          dy,
          m.x,
          m.y,
          m.hitboxRadius + GHEE_BEAM_HALF_WIDTH
        );
        if (result.hit) {
          hitIndices.push(i);
        }
      }

      // Always render the full 4x golden-orange beam piercing across the screen
      this.effects.spawnBeam(edge.x, edge.y, hitIndices.length > 0 || hitBottle, true);

      if (hitIndices.length > 0) {
        // Remove from highest index downward so array indices remain valid
        for (let k = hitIndices.length - 1; k >= 0; k--) {
          const idx = hitIndices[k];
          const target = this.mosquitoes[idx];
          target.alive = false;
          const ex = target.x;
          const ey = target.y;
          target.destroy();
          this.mosquitoes.splice(idx, 1);

          this.scoring.recordHit();
          this.effects.spawnHitExplosion(ex, ey);
        }
        // Play Ghee sound ONCE per shot even when multiple mosquitoes are eliminated!
        this.audio.playGhee();
        this.character.triggerHitCelebration();

        this.audio.setBuzzActive(this.mosquitoes.length > 0);
        if (this.mosquitoes.length === 0) {
          const diff = getDifficultyConfig(this.scoring.getTotalKills());
          this.spawnTimer = Phaser.Math.FloatBetween(
            diff.spawnDelayMin * 0.85,
            diff.spawnDelayMax * 0.85
          );
        }
      } else if (hitBottle) {
        this.audio.playZap();
      } else {
        this.effects.spawnMissPuff(PIVOT_X, PIVOT_Y);
        this.audio.playMiss();
        this.character.triggerMissReaction();
      }

      this.emitSnapshot();
      return;
    }

    // Normal mode: single closest mosquito intersection along exact ray
    let closestIndex = -1;
    let closestDist = Infinity;
    let hitX = 0;
    let hitY = 0;

    for (let i = 0; i < this.mosquitoes.length; i++) {
      const m = this.mosquitoes[i];
      if (!m.alive) continue;
      const result = rayCircleIntersect(
        PIVOT_X,
        PIVOT_Y,
        dx,
        dy,
        m.x,
        m.y,
        m.hitboxRadius + NORMAL_BEAM_HALF_WIDTH
      );
      if (result.hit && result.distance < closestDist) {
        closestDist = result.distance;
        closestIndex = i;
        hitX = result.x;
        hitY = result.y;
      }
    }

    if (closestIndex !== -1) {
      const target = this.mosquitoes[closestIndex];
      target.alive = false;
      const explodeX = target.x;
      const explodeY = target.y;
      target.destroy();
      this.mosquitoes.splice(closestIndex, 1);

      this.scoring.recordHit();
      this.effects.spawnBeam(hitBottle ? edge.x : hitX, hitBottle ? edge.y : hitY, true, false);
      this.effects.spawnHitExplosion(explodeX, explodeY);
      this.audio.playZap();
      this.character.triggerHitCelebration();

      // Update buzz immediately if that was the last mosquito
      this.audio.setBuzzActive(this.mosquitoes.length > 0);
      if (this.mosquitoes.length === 0) {
        const diff = getDifficultyConfig(this.scoring.getTotalKills());
        this.spawnTimer = Phaser.Math.FloatBetween(
          diff.spawnDelayMin * 0.85,
          diff.spawnDelayMax * 0.85
        );
      }
    } else if (hitBottle) {
      // Hitting bottle plays Fire (on release) + Zap (on hit), does NOT increase Total Kills!
      this.effects.spawnBeam(bottleX, bottleY, true, true);
      this.audio.playZap();
    } else {
      this.effects.spawnBeam(edge.x, edge.y, false, false);
      this.effects.spawnMissPuff(PIVOT_X, PIVOT_Y);
      this.audio.playMiss();
      this.character.triggerMissReaction();
    }

    this.emitSnapshot();
  }

  private spawnMenuAmbientMosquitoes(): void {
    this.clearMosquitoes();
    const diff = getDifficultyConfig(0);
    for (let i = 0; i < 2; i++) {
      this.mosquitoes.push(new Mosquito(this, diff));
    }
    this.audio.setBuzzActive(false);
  }

  private updateMosquitoesMenu(dt: number): void {
    for (let i = this.mosquitoes.length - 1; i >= 0; i--) {
      const m = this.mosquitoes[i];
      const res = m.update(dt);
      if (res.exited) {
        m.destroy();
        this.mosquitoes.splice(i, 1);
      }
    }
    if (this.mosquitoes.length < 2) {
      this.mosquitoes.push(new Mosquito(this, getDifficultyConfig(0)));
    }
  }

  private clearMosquitoes(): void {
    for (const m of this.mosquitoes) {
      m.destroy();
    }
    this.mosquitoes = [];
  }

  private emitSnapshot(): void {
    if (this.onSnapshot) {
      this.onSnapshot(this.getSnapshot());
    }
  }

  private bindInputs(): void {
    const canvas = this.game.canvas;

    const toGameCoords = (clientX: number, clientY: number): { x: number; y: number } => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        return { x: PIVOT_X, y: PIVOT_Y - 200 };
      }
      return {
        x: ((clientX - rect.left) / rect.width) * GAME_WIDTH,
        y: ((clientY - rect.top) / rect.height) * GAME_HEIGHT,
      };
    };

    const unlockAudioAnyGesture = () => {
      this.audio.unlock();
    };

    const handlePointerDown = (e: PointerEvent) => {
      this.audio.unlock();
      if (this.screen !== 'playing') return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault();
      if (this.activePointerId !== null || this.spaceHeld) return;
      const pt = toGameCoords(e.clientX, e.clientY);
      if (this.aiming.startAimingAt(pt.x, pt.y)) {
        this.activePointerId = e.pointerId;
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch {
          // Safe fallback if browser declines capture
        }
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (this.activePointerId !== e.pointerId) return;
      if (this.screen !== 'playing') {
        this.activePointerId = null;
        this.aiming.cancelAiming();
        return;
      }
      e.preventDefault();
      const pt = toGameCoords(e.clientX, e.clientY);
      this.aiming.updateAimTarget(pt.x, pt.y);
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (this.activePointerId !== e.pointerId) return;
      this.activePointerId = null;
      if (this.screen !== 'playing') {
        this.aiming.cancelAiming();
        return;
      }
      const pt = toGameCoords(e.clientX, e.clientY);
      this.aiming.updateAimTarget(pt.x, pt.y);
      const angle = this.aiming.releaseAndFire();
      if (angle !== null) {
        this.fireShot(angle);
      }
    };

    const handlePointerCancel = (e: PointerEvent) => {
      if (this.activePointerId !== e.pointerId) return;
      // Interrupted touch must NEVER fire accidentally!
      this.activePointerId = null;
      this.aiming.cancelAiming();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        this.steerLeftHeld = true;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        this.steerRightHeld = true;
      } else if (e.code === 'Space') {
        if (this.screen === 'playing') {
          e.preventDefault();
          if (e.repeat) return;
          this.audio.unlock();
          if (this.spaceHeld || this.activePointerId !== null) return;
          if (this.aiming.startKeyboardAiming()) {
            this.spaceHeld = true;
          }
        }
      } else if (e.code === 'Escape' || e.code === 'KeyP') {
        if (this.screen === 'playing') {
          this.pauseGame();
        } else if (this.screen === 'paused') {
          this.resumeGame();
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        this.steerLeftHeld = false;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        this.steerRightHeld = false;
      } else if (e.code === 'Space' && this.spaceHeld) {
        e.preventDefault();
        this.spaceHeld = false;
        if (this.screen !== 'playing') {
          this.aiming.cancelAiming();
          return;
        }
        const angle = this.aiming.releaseAndFire();
        if (angle !== null) {
          this.fireShot(angle);
        }
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden && this.screen === 'playing') {
        this.pauseGame();
      }
    };

    const handleBlur = () => {
      this.steerLeftHeld = false;
      this.steerRightHeld = false;
      if (this.screen === 'playing') {
        this.pauseGame();
      } else if (this.aiming.isAiming()) {
        this.activePointerId = null;
        this.spaceHeld = false;
        this.aiming.cancelAiming();
      }
    };

    const preventContext = (e: Event) => e.preventDefault();

    window.addEventListener('pointerdown', unlockAudioAnyGesture, { passive: true });
    window.addEventListener('touchstart', unlockAudioAnyGesture, { passive: true });
    canvas.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove, { passive: false });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);
    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('keyup', handleKeyUp, { passive: false });
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleBlur);
    canvas.addEventListener('contextmenu', preventContext);

    this.cleanupFns.push(() => {
      window.removeEventListener('pointerdown', unlockAudioAnyGesture);
      window.removeEventListener('touchstart', unlockAudioAnyGesture);
      canvas.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleBlur);
      canvas.removeEventListener('contextmenu', preventContext);
    });
  }

  private cleanup(): void {
    for (const fn of this.cleanupFns) fn();
    this.cleanupFns = [];
    this.clearMosquitoes();
    this.clearGheeBottleOnly();
    this.audio.stopAll();
    this.effects?.destroy();
    this.aiming?.destroy();
    this.character?.destroy();
  }
}

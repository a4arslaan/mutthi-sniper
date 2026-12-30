import Phaser from 'phaser';
import { AimingController } from '../game/aiming';
import { AudioManager } from '../game/audio';
import { CharacterRig } from '../game/character';
import { rayBoundsEnd, rayCircleIntersect } from '../game/collision';
import {
  AIM_CENTER_ANGLE,
  GAME_HEIGHT,
  GAME_WIDTH,
  GHEE_BEAM_HALF_WIDTH,
  GHEE_POWERUP_DURATION,
  GHEE_SPAWN_MAX,
  GHEE_SPAWN_MIN,
  MAX_DELTA_SECONDS,
  NORMAL_BEAM_HALF_WIDTH,
  OIL_FIRE_INTERVAL,
  OIL_POWERUP_DURATION,
  OIL_SPREAD_RAD,
  PIVOT_X,
  PIVOT_Y,
  TIME_ATTACK_DURATION,
} from '../game/constants';
import { getDifficultyConfig } from '../game/difficulty';
import { EffectsManager } from '../game/effects';
import { GheeBottle } from '../game/ghee';
import { Mosquito } from '../game/mosquito';
import { OilBottle } from '../game/oil';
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

  private oilBottle: OilBottle | null = null;
  private oilSpawnTimer = 24;
  private oilActive = false;
  private oilRemaining = 0;
  private oilFireTimer = 0;
  private lastAimAngle = AIM_CENTER_ANGLE;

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
  private onOilTick: ((remaining: number, duration: number, active: boolean) => void) | null = null;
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

  public setOilTickListener(
    listener: (remaining: number, duration: number, active: boolean) => void
  ): void {
    this.onOilTick = listener;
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

    // Update drag-aim line (and keyboard steering if holding Space or during Oil machine-gun mode)
    const steerDir = (this.steerRightHeld ? 1 : 0) - (this.steerLeftHeld ? 1 : 0);
    this.aiming.update(dt, steerDir, diff.aimSweepSpeedRad);
    if (this.aiming.isAiming()) {
      this.lastAimAngle = this.aiming.getAngle();
    } else if (this.oilActive && steerDir !== 0) {
      this.lastAimAngle = Phaser.Math.Clamp(
        this.lastAimAngle + steerDir * diff.aimSweepSpeedRad * dt,
        (-170 * Math.PI) / 180,
        (-10 * Math.PI) / 180
      );
    }
    this.character.setAimAngle(
      this.aiming.isAiming()
        ? this.aiming.getAngle()
        : this.oilActive
          ? this.lastAimAngle
          : null
    );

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

    // NANNUMAL GHEE & TELI MUTH OIL bonus power-up timers & spawners
    this.updateBonusSystems(dt);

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
    this.clearBonusState();
    this.effects.clearAll();
    this.aiming.reset();
    this.character.reset();
    this.scoring.reset(this.mode);
    this.lastAimAngle = AIM_CENTER_ANGLE;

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
    this.clearBonusState();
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
      oilActive: this.oilActive,
      oilRemaining: this.oilRemaining,
      oilDuration: OIL_POWERUP_DURATION,
    };
  }

  private finishGame(): void {
    this.screen = 'gameover';
    this.activePointerId = null;
    this.spaceHeld = false;
    this.aiming.cancelAiming();
    this.clearBonusBottlesOnly();
    this.audio.setBuzzActive(false);
    this.emitSnapshot();
  }

  /**
   * Unpredictable non-uniform random delay mixing short surprise spawns,
   * medium intervals, and occasional long waits so players can't predict it.
   */
  private pickUnpredictableOilDelay(): number {
    const roll = Math.random();
    if (roll < 0.34) return Phaser.Math.FloatBetween(10, 17);
    if (roll < 0.72) return Phaser.Math.FloatBetween(18, 31);
    return Phaser.Math.FloatBetween(32, 46);
  }

  private updateBonusSystems(dt: number): void {
    // Active NANNUMAL GHEE power-up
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

    // Active TELI MUTH OIL (8s continuous machine-gun rapid fire!)
    if (this.oilActive) {
      this.oilRemaining = Math.max(0, this.oilRemaining - dt);
      if (this.onOilTick) {
        this.onOilTick(this.oilRemaining, OIL_POWERUP_DURATION, true);
      }

      // Continuous endless machine-gun shots fired automatically!
      this.oilFireTimer -= dt;
      if (this.oilFireTimer <= 0) {
        this.oilFireTimer = OIL_FIRE_INTERVAL;
        const jitter = Phaser.Math.FloatBetween(-OIL_SPREAD_RAD, OIL_SPREAD_RAD);
        const angle = Phaser.Math.Clamp(
          this.lastAimAngle + jitter,
          (-170 * Math.PI) / 180,
          (-10 * Math.PI) / 180
        );
        this.fireMachineGunShot(angle);
      }

      if (this.oilRemaining <= 0) {
        this.oilActive = false;
        this.oilRemaining = 0;
        this.oilFireTimer = 0;
        this.aiming.setOilActive(false);
        this.scheduleNextOilSpawn();
        this.emitSnapshot();
      }
      return;
    }

    // Update currently spawned bonus bottles
    if (this.gheeBottle) {
      const res = this.gheeBottle.update(dt);
      if (res.expired) {
        this.clearGheeBottleOnly();
        this.scheduleNextGheeSpawn();
      }
      return;
    }

    if (this.oilBottle) {
      const res = this.oilBottle.update(dt);
      if (res.expired) {
        this.clearOilBottleOnly();
        this.scheduleNextOilSpawn();
      }
      return;
    }

    // Countdown both independent random timers (whichever hits first spawns!)
    this.gheeSpawnTimer -= dt;
    this.oilSpawnTimer -= dt;

    if (this.oilSpawnTimer <= 0) {
      this.oilBottle = new OilBottle(this);
      // Push ghee timer out slightly so bottles never collide right after
      this.gheeSpawnTimer = Math.max(this.gheeSpawnTimer, 8);
    } else if (this.gheeSpawnTimer <= 0) {
      this.gheeBottle = new GheeBottle(this);
      this.oilSpawnTimer = Math.max(this.oilSpawnTimer, 8);
    }
  }

  private scheduleNextGheeSpawn(): void {
    this.gheeSpawnTimer = Phaser.Math.FloatBetween(GHEE_SPAWN_MIN, GHEE_SPAWN_MAX);
  }

  private scheduleNextOilSpawn(): void {
    this.oilSpawnTimer = this.pickUnpredictableOilDelay();
  }

  private clearGheeBottleOnly(): void {
    if (this.gheeBottle) {
      this.gheeBottle.destroy();
      this.gheeBottle = null;
    }
  }

  private clearOilBottleOnly(): void {
    if (this.oilBottle) {
      this.oilBottle.destroy();
      this.oilBottle = null;
    }
  }

  private clearBonusBottlesOnly(): void {
    this.clearGheeBottleOnly();
    this.clearOilBottleOnly();
  }

  private clearBonusState(): void {
    this.clearBonusBottlesOnly();
    this.gheeActive = false;
    this.gheeRemaining = 0;
    this.oilActive = false;
    this.oilRemaining = 0;
    this.oilFireTimer = 0;
    this.aiming?.setGheeActive(false);
    this.aiming?.setOilActive(false);
    this.scheduleNextGheeSpawn();
    this.scheduleNextOilSpawn();
    if (this.onGheeTick) {
      this.onGheeTick(0, GHEE_POWERUP_DURATION, false);
    }
    if (this.onOilTick) {
      this.onOilTick(0, OIL_POWERUP_DURATION, false);
    }
  }

  private fireMachineGunShot(angle: number): void {
    this.audio.playFire(0.45);
    this.scoring.recordShot();
    this.character.triggerFire();

    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const edge = rayBoundsEnd(PIVOT_X, PIVOT_Y, dx, dy, GAME_WIDTH, GAME_HEIGHT, 24);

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
        m.hitboxRadius + NORMAL_BEAM_HALF_WIDTH + 3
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
      const ex = target.x;
      const ey = target.y;
      target.destroy();
      this.mosquitoes.splice(closestIndex, 1);

      this.scoring.recordHit();
      this.effects.spawnBeam(hitX, hitY, true, false, true);
      this.effects.spawnHitExplosion(ex, ey);
      // Exact uploaded MG.zip sound whenever a mosquito zaps during TELI MUTH OIL mode!
      this.audio.playMg();
      this.character.triggerHitCelebration();

      this.audio.setBuzzActive(this.mosquitoes.length > 0);
      if (this.mosquitoes.length === 0) {
        const diff = getDifficultyConfig(this.scoring.getTotalKills());
        this.spawnTimer = Phaser.Math.FloatBetween(
          diff.spawnDelayMin * 0.65,
          diff.spawnDelayMax * 0.65
        );
      }
      this.emitSnapshot();
    } else {
      this.effects.spawnBeam(edge.x, edge.y, false, false, true);
      // Suppress Miss audio spam during rapid machine-gun barrage
    }
  }

  private fireShot(angle: number): void {
    this.lastAimAngle = angle;

    // During TELI MUTH OIL machine-gun mode, continuous auto-fire handles shots
    if (this.oilActive) {
      return;
    }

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

    // 1b. Check TELI MUTH OIL bottle hit (must NOT increase Total Kills!)
    let hitOilBottle = false;
    if (!hitBottle && this.oilBottle && this.oilBottle.alive) {
      const oHit = rayCircleIntersect(
        PIVOT_X,
        PIVOT_Y,
        dx,
        dy,
        this.oilBottle.x,
        this.oilBottle.y,
        this.oilBottle.hitboxRadius + beamHalfWidth
      );
      if (oHit.hit) {
        hitOilBottle = true;
        bottleX = this.oilBottle.x;
        bottleY = this.oilBottle.y;
        this.clearOilBottleOnly();
        this.oilActive = true;
        this.oilRemaining = OIL_POWERUP_DURATION;
        this.oilFireTimer = 0.02; // Start firing almost instantaneously!
        this.aiming.setOilActive(true);
        this.effects.spawnOilActivation(bottleX, bottleY);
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
    } else if (hitOilBottle) {
      // Hitting TELI MUTH OIL bottle plays Fire + Zap, does NOT increase Total Kills!
      this.effects.spawnBeam(bottleX, bottleY, true, false, true);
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
    this.clearBonusBottlesOnly();
    this.audio.stopAll();
    this.effects?.destroy();
    this.aiming?.destroy();
    this.character?.destroy();
  }
}

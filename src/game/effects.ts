import Phaser from 'phaser';
import {
  BEAM_DURATION,
  COLORS,
  GAME_WIDTH,
  GHEE_BEAM_MULTIPLIER,
  NORMAL_BEAM_CORE_WIDTH,
  NORMAL_BEAM_MID_WIDTH,
  NORMAL_BEAM_OUTER_WIDTH,
  PIVOT_X,
  PIVOT_Y,
} from './constants';

interface ActiveBeam {
  graphics: Phaser.GameObjects.Graphics;
  endX: number;
  endY: number;
  age: number;
  duration: number;
  isGhee: boolean;
  isMg: boolean;
}

interface ActiveShockwave {
  graphics: Phaser.GameObjects.Graphics;
  x: number;
  y: number;
  age: number;
  duration: number;
  maxRadius: number;
}

interface ActiveParticle {
  graphics: Phaser.GameObjects.Graphics;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: number;
  age: number;
  duration: number;
  rot: number;
  vrot: number;
  isStar: boolean;
}

interface ActivePopup {
  text: Phaser.GameObjects.Text;
  x: number;
  y: number;
  age: number;
  duration: number;
}

const EXPLOSION_COLORS = [
  0xff6b35,
  0xffc928,
  0xff4d6d,
  0x00d2ff,
  0x7ae582,
  0xffffff,
];

/**
 * Delta-time driven visual effects manager so pausing cleanly freezes every
 * beam, particle explosion, shockwave, and floating "+1" popup mid-frame.
 */
export class EffectsManager {
  private scene: Phaser.Scene;
  private beams: ActiveBeam[] = [];
  private shockwaves: ActiveShockwave[] = [];
  private particles: ActiveParticle[] = [];
  private popups: ActivePopup[] = [];
  private shakeTime = 0;
  private shakeIntensity = 0;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  public spawnBeam(
    endX: number,
    endY: number,
    isHit: boolean,
    isGhee = false,
    isMg = false
  ): void {
    const graphics = this.scene.add.graphics();
    graphics.setDepth(35);
    const beam: ActiveBeam = {
      graphics,
      endX,
      endY,
      age: 0,
      duration: isMg
        ? 0.085
        : isGhee
          ? BEAM_DURATION + 0.08
          : isHit
            ? BEAM_DURATION + 0.03
            : BEAM_DURATION,
      isGhee,
      isMg,
    };
    this.renderBeam(beam);
    this.beams.push(beam);
  }

  public spawnOilActivation(x: number, y: number): void {
    // 1. Fiery double shockwaves
    for (const cfg of [
      { maxRadius: 155, duration: 0.54 },
      { maxRadius: 96, duration: 0.36 },
    ]) {
      const ring = this.scene.add.graphics();
      ring.setDepth(37);
      this.shockwaves.push({
        graphics: ring,
        x,
        y,
        age: 0,
        duration: cfg.duration,
        maxRadius: cfg.maxRadius,
      });
    }

    // 2. Fiery orange-red spark explosion
    const firePalette = [0xff1e00, 0xff5a00, 0xff9e00, 0xffd700, 0xffffff, 0xd00000];
    const count = 34;
    for (let i = 0; i < count; i++) {
      const g = this.scene.add.graphics();
      g.setDepth(39);
      const angle = (Math.PI * 2 * i) / count + Phaser.Math.FloatBetween(-0.18, 0.18);
      const speed = Phaser.Math.FloatBetween(130, 400);
      this.particles.push({
        graphics: g,
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        size: Phaser.Math.FloatBetween(6, 12),
        color: firePalette[i % firePalette.length],
        age: 0,
        duration: Phaser.Math.FloatBetween(0.5, 0.88),
        rot: Math.random() * Math.PI * 2,
        vrot: Phaser.Math.FloatBetween(-14, 14),
        isStar: i % 2 === 0,
      });
    }

    // 3. Bold floating activation banner
    const bannerY = Math.max(150, Math.min(340, y - 30));
    const banner = this.scene.add.text(
      GAME_WIDTH * 0.5,
      bannerY,
      'TELI MUTH OIL!\nMACHINE GUN!',
      {
        fontFamily: 'Fredoka, Outfit, sans-serif',
        fontSize: '34px',
        fontStyle: 'bold',
        color: '#ff4d00',
        stroke: '#2a211b',
        strokeThickness: 8,
        align: 'center',
        lineSpacing: 2,
      }
    );
    banner.setOrigin(0.5, 0.5);
    banner.setDepth(45);
    this.popups.push({
      text: banner,
      x: GAME_WIDTH * 0.5,
      y: bannerY,
      age: 0,
      duration: 1.5,
    });

    this.shakeTime = 0.24;
    this.shakeIntensity = 9;
  }

  public spawnGheeActivation(x: number, y: number): void {
    // 1. Double golden shockwave rings
    for (const cfg of [
      { maxRadius: 155, duration: 0.56 },
      { maxRadius: 96, duration: 0.38 },
    ]) {
      const ring = this.scene.add.graphics();
      ring.setDepth(37);
      this.shockwaves.push({
        graphics: ring,
        x,
        y,
        age: 0,
        duration: cfg.duration,
        maxRadius: cfg.maxRadius,
      });
    }

    // 2. Rich golden particle burst
    const goldPalette = [0xffd700, 0xffbe0b, 0xff9f1c, 0xfff3b0, 0xffffff, 0xff7b00];
    const count = 34;
    for (let i = 0; i < count; i++) {
      const g = this.scene.add.graphics();
      g.setDepth(39);
      const angle = (Math.PI * 2 * i) / count + Phaser.Math.FloatBetween(-0.18, 0.18);
      const speed = Phaser.Math.FloatBetween(120, 380);
      this.particles.push({
        graphics: g,
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        size: Phaser.Math.FloatBetween(6, 12),
        color: goldPalette[i % goldPalette.length],
        age: 0,
        duration: Phaser.Math.FloatBetween(0.55, 0.92),
        rot: Math.random() * Math.PI * 2,
        vrot: Phaser.Math.FloatBetween(-12, 12),
        isStar: i % 2 === 0,
      });
    }

    // 3. Bold floating activation banner
    const banner = this.scene.add.text(GAME_WIDTH * 0.5, Math.max(150, Math.min(340, y - 30)), 'NANNUMAL GHEE\nACTIVATED!', {
      fontFamily: 'Fredoka, Outfit, sans-serif',
      fontSize: '34px',
      fontStyle: 'bold',
      color: '#ffd700',
      stroke: '#2a211b',
      strokeThickness: 8,
      align: 'center',
      lineSpacing: 2,
    });
    banner.setOrigin(0.5, 0.5);
    banner.setDepth(45);
    this.popups.push({
      text: banner,
      x: GAME_WIDTH * 0.5,
      y: Math.max(150, Math.min(340, y - 30)),
      age: 0,
      duration: 1.55,
    });

    this.shakeTime = 0.22;
    this.shakeIntensity = 8;
  }

  public spawnHitExplosion(x: number, y: number): void {
    // 1. Expanding circular shockwave rings
    const ring = this.scene.add.graphics();
    ring.setDepth(36);
    this.shockwaves.push({
      graphics: ring,
      x,
      y,
      age: 0,
      duration: 0.42,
      maxRadius: 88,
    });

    const innerRing = this.scene.add.graphics();
    innerRing.setDepth(36);
    this.shockwaves.push({
      graphics: innerRing,
      x,
      y,
      age: 0,
      duration: 0.28,
      maxRadius: 52,
    });

    // 2. Colorful cartoon particle explosion (sparks, confetti, stars)
    const count = 22;
    for (let i = 0; i < count; i++) {
      const g = this.scene.add.graphics();
      g.setDepth(38);
      const angle = (Math.PI * 2 * i) / count + Phaser.Math.FloatBetween(-0.22, 0.22);
      const speed = Phaser.Math.FloatBetween(110, 320);
      const color = EXPLOSION_COLORS[i % EXPLOSION_COLORS.length];
      const isStar = i % 3 === 0;
      const size = Phaser.Math.FloatBetween(4.5, 9.5);
      this.particles.push({
        graphics: g,
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 35,
        size,
        color,
        age: 0,
        duration: Phaser.Math.FloatBetween(0.38, 0.68),
        rot: Math.random() * Math.PI * 2,
        vrot: Phaser.Math.FloatBetween(-10, 10),
        isStar,
      });
    }

    // 3. Floating "+1" cartoon score popup
    const txt = this.scene.add.text(x, y - 12, '+1', {
      fontFamily: 'Fredoka, Outfit, sans-serif',
      fontSize: '42px',
      fontStyle: 'bold',
      color: '#ffd22b',
      stroke: '#2a211b',
      strokeThickness: 7,
    });
    txt.setOrigin(0.5, 0.5);
    txt.setDepth(42);
    this.popups.push({
      text: txt,
      x,
      y: y - 12,
      age: 0,
      duration: 0.78,
    });

    // 4. Tiny crisp screen shake
    this.shakeTime = 0.14;
    this.shakeIntensity = 5;
  }

  public spawnMissPuff(x: number, y: number): void {
    // Small muzzle puff right at pivot for playful tactile feedback
    for (let i = 0; i < 6; i++) {
      const g = this.scene.add.graphics();
      g.setDepth(34);
      const angle = Phaser.Math.FloatBetween(-Math.PI, 0);
      const speed = Phaser.Math.FloatBetween(40, 110);
      this.particles.push({
        graphics: g,
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: Phaser.Math.FloatBetween(4, 7),
        color: 0xffd27d,
        age: 0,
        duration: 0.28,
        rot: 0,
        vrot: 0,
        isStar: false,
      });
    }
  }

  public update(dt: number): void {
    // Beams
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.age += dt;
      if (b.age >= b.duration) {
        b.graphics.destroy();
        this.beams.splice(i, 1);
      } else {
        this.renderBeam(b);
      }
    }

    // Shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.age += dt;
      if (s.age >= s.duration) {
        s.graphics.destroy();
        this.shockwaves.splice(i, 1);
      } else {
        const t = s.age / s.duration;
        const ease = 1 - Math.pow(1 - t, 3);
        const radius = 10 + ease * s.maxRadius;
        const alpha = 1 - t;
        const g = s.graphics;
        g.clear();
        g.lineStyle(Math.max(1.5, 9 * (1 - t)), COLORS.beamMid, alpha * 0.9);
        g.strokeCircle(s.x, s.y, radius);
        g.lineStyle(Math.max(1, 3.5 * (1 - t)), COLORS.beamCore, alpha);
        g.strokeCircle(s.x, s.y, radius);
      }
    }

    // Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.duration) {
        p.graphics.destroy();
        this.particles.splice(i, 1);
      } else {
        const t = p.age / p.duration;
        p.vy += 420 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;

        const g = p.graphics;
        g.clear();
        const alpha = 1 - t;
        const scale = Math.max(0.15, 1 - t * 0.6);
        g.setPosition(p.x, p.y);
        g.setRotation(p.rot);
        g.setScale(scale);

        if (p.isStar) {
          this.drawStar(g, p.size, p.color, alpha);
        } else {
          g.fillStyle(p.color, alpha);
          g.lineStyle(1.5, COLORS.ink, alpha * 0.65);
          g.fillCircle(0, 0, p.size);
          g.strokeCircle(0, 0, p.size);
        }
      }
    }

    // Floating "+1" popups
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.age += dt;
      if (pop.age >= pop.duration) {
        pop.text.destroy();
        this.popups.splice(i, 1);
      } else {
        const t = pop.age / pop.duration;
        const easeOut = 1 - Math.pow(1 - t, 3);
        const popScale =
          t < 0.18
            ? Phaser.Math.Linear(0.45, 1.32, t / 0.18)
            : Phaser.Math.Linear(1.32, 0.96, (t - 0.18) / 0.82);
        pop.text.setPosition(pop.x, pop.y - easeOut * 74);
        pop.text.setScale(popScale);
        pop.text.setAlpha(t < 0.62 ? 1 : 1 - (t - 0.62) / 0.38);
      }
    }

    // Subtle camera shake
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      const mag = (this.shakeTime / 0.14) * this.shakeIntensity;
      this.scene.cameras.main.setScroll(
        Phaser.Math.FloatBetween(-mag, mag),
        Phaser.Math.FloatBetween(-mag, mag)
      );
    } else {
      this.scene.cameras.main.setScroll(0, 0);
    }
  }

  private renderBeam(b: ActiveBeam): void {
    const t = b.age / b.duration;
    const alpha = Math.max(0, 1 - Math.pow(t, 1.5));
    const widthScale = Math.max(0.25, 1 - t * 0.5);
    const mult = b.isGhee ? GHEE_BEAM_MULTIPLIER : 1;
    const g = b.graphics;
    g.clear();

    const outerColor = b.isMg ? 0xff1e00 : b.isGhee ? 0xff8c00 : COLORS.beamOuter;
    const midColor = b.isMg ? 0xff7b00 : b.isGhee ? 0xffd700 : COLORS.beamMid;

    // Outer warm orange glow (4x thicker in Ghee mode!)
    g.lineStyle(NORMAL_BEAM_OUTER_WIDTH * mult * widthScale, outerColor, alpha * (b.isGhee ? 0.48 : 0.42));
    g.beginPath();
    g.moveTo(PIVOT_X, PIVOT_Y);
    g.lineTo(b.endX, b.endY);
    g.strokePath();

    // Golden mid beam (4x thicker in Ghee mode!)
    g.lineStyle(NORMAL_BEAM_MID_WIDTH * mult * widthScale, midColor, alpha * (b.isGhee ? 0.9 : 0.85));
    g.beginPath();
    g.moveTo(PIVOT_X, PIVOT_Y);
    g.lineTo(b.endX, b.endY);
    g.strokePath();

    // Incandescent core (4x thicker in Ghee mode!)
    g.lineStyle(NORMAL_BEAM_CORE_WIDTH * mult * widthScale, COLORS.beamCore, alpha);
    g.beginPath();
    g.moveTo(PIVOT_X, PIVOT_Y);
    g.lineTo(b.endX, b.endY);
    g.strokePath();

    // Glowing muzzle burst at pelvic pivot
    const muzzleScale = b.isGhee ? 2.1 : 1;
    g.fillStyle(outerColor, alpha * 0.55);
    g.fillCircle(PIVOT_X, PIVOT_Y, 24 * muzzleScale * widthScale);
    g.fillStyle(midColor, alpha * 0.88);
    g.fillCircle(PIVOT_X, PIVOT_Y, 14 * muzzleScale * widthScale);
    g.fillStyle(COLORS.beamCore, alpha);
    g.fillCircle(PIVOT_X, PIVOT_Y, 8 * muzzleScale * widthScale);

    // Impact glow flash at end point
    g.fillStyle(midColor, alpha * 0.8);
    g.fillCircle(b.endX, b.endY, 16 * muzzleScale * widthScale);
    g.fillStyle(COLORS.beamCore, alpha);
    g.fillCircle(b.endX, b.endY, 8 * muzzleScale * widthScale);
  }

  private drawStar(
    g: Phaser.GameObjects.Graphics,
    radius: number,
    color: number,
    alpha: number
  ): void {
    const pts: Phaser.Types.Math.Vector2Like[] = [];
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? radius * 1.25 : radius * 0.5;
      const a = (Math.PI * i) / 4;
      pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
    }
    g.fillStyle(color, alpha);
    g.lineStyle(1.5, COLORS.ink, alpha * 0.7);
    g.fillPoints(pts, true);
    g.strokePoints(pts, true);
  }

  public clearAll(): void {
    for (const b of this.beams) b.graphics.destroy();
    for (const s of this.shockwaves) s.graphics.destroy();
    for (const p of this.particles) p.graphics.destroy();
    for (const pop of this.popups) pop.text.destroy();
    this.beams = [];
    this.shockwaves = [];
    this.particles = [];
    this.popups = [];
    this.shakeTime = 0;
    this.scene.cameras.main.setScroll(0, 0);
  }

  public destroy(): void {
    this.clearAll();
  }
}

import Phaser from 'phaser';
import {
  COLORS,
  GHEE_SPAWN_MAX_X,
  GHEE_SPAWN_MAX_Y,
  GHEE_SPAWN_MIN_X,
  GHEE_SPAWN_MIN_Y,
  OIL_BOTTLE_COUNTDOWN,
  OIL_HITBOX_RADIUS,
} from './constants';

export interface OilUpdateResult {
  expired: boolean;
}

/**
 * Collectible humorous illustrated oil bottle ("TELI MUTH OIL") with a tall
 * vintage tonic silhouette, brass cap, crimson-amber label, crackling sparks,
 * and a visible 3-second countdown badge + draining arc above the bottle.
 */
export class OilBottle {
  public readonly container: Phaser.GameObjects.Container;
  public readonly x: number;
  public readonly y: number;
  public readonly hitboxRadius = OIL_HITBOX_RADIUS;
  public alive = true;

  private bottleGroup: Phaser.GameObjects.Container;
  private auraGraphic: Phaser.GameObjects.Graphics;
  private countdownArc: Phaser.GameObjects.Graphics;
  private countdownText: Phaser.GameObjects.Text;
  private remaining = OIL_BOTTLE_COUNTDOWN;
  private elapsed = 0;

  constructor(scene: Phaser.Scene) {
    this.x = Phaser.Math.FloatBetween(GHEE_SPAWN_MIN_X, GHEE_SPAWN_MAX_X);
    this.y = Phaser.Math.FloatBetween(GHEE_SPAWN_MIN_Y, GHEE_SPAWN_MAX_Y);

    this.container = scene.add.container(this.x, this.y);
    this.container.setDepth(26);

    this.auraGraphic = scene.add.graphics();
    this.bottleGroup = scene.add.container(0, 0);
    this.countdownArc = scene.add.graphics();

    this.drawBottle();

    this.countdownText = scene.add.text(0, -72, '3', {
      fontFamily: 'Fredoka, Outfit, sans-serif',
      fontSize: '20px',
      fontStyle: 'bold',
      color: '#2a211b',
    });
    this.countdownText.setOrigin(0.5, 0.5);

    this.container.add([
      this.auraGraphic,
      this.bottleGroup,
      this.countdownArc,
      this.countdownText,
    ]);

    this.container.setScale(0.2);
    this.renderCountdown();
    this.renderAura();
  }

  private drawBottle(): void {
    const g = this.bottleGroup;
    const art = this.container.scene.add.graphics();

    // Soft cast shadow behind bottle
    art.fillStyle(0x2a211b, 0.16);
    art.fillRoundedRect(-24, -28, 48, 72, 16);

    // Tall vintage amber-crimson oil bottle body
    art.fillStyle(0xe85d04, 1);
    art.lineStyle(3.5, COLORS.ink, 1);
    art.fillRoundedRect(-23, -20, 46, 62, 14);
    art.strokeRoundedRect(-23, -20, 46, 62, 14);

    // Curved shoulder slopes into tall neck
    art.fillStyle(0xdc2f02, 0.9);
    art.lineStyle(3.5, COLORS.ink, 1);
    art.beginPath();
    art.moveTo(-22, -16);
    art.lineTo(-10, -32);
    art.lineTo(10, -32);
    art.lineTo(22, -16);
    art.closePath();
    art.fillPath();
    art.strokePath();

    // Rich dark oil fill highlight & sheen
    art.fillStyle(0x9d0208, 0.45);
    art.fillRoundedRect(-20, 14, 40, 25, 10);
    art.fillStyle(0xffba08, 0.65);
    art.fillRoundedRect(-17, -14, 9, 48, 5);

    // Tall narrow neck
    art.fillStyle(0xf48c06, 1);
    art.lineStyle(3.2, COLORS.ink, 1);
    art.fillRoundedRect(-10, -42, 20, 13, 3);
    art.strokeRoundedRect(-10, -42, 20, 13, 3);

    // Shiny brass/black flip-top cap
    art.fillStyle(0x2a211b, 1);
    art.lineStyle(3, COLORS.ink, 1);
    art.fillRoundedRect(-12, -52, 24, 12, 4);
    art.strokeRoundedRect(-12, -52, 24, 12, 4);
    art.fillStyle(0xffd026, 1);
    art.fillRect(-10, -48, 20, 3);

    // Crisp vintage oil label ("TELI MUTH OIL")
    art.fillStyle(0xfff9e6, 1);
    art.lineStyle(2.4, COLORS.ink, 1);
    art.fillRoundedRect(-21, -8, 42, 36, 5);
    art.strokeRoundedRect(-21, -8, 42, 36, 5);

    // Fiery red border inside label
    art.lineStyle(1.6, 0xd00000, 0.9);
    art.strokeRoundedRect(-18.5, -5.5, 37, 31, 3);

    // Fiery bottom ribbon behind "OIL"
    art.fillStyle(0xd00000, 1);
    art.fillRoundedRect(-16, 12, 32, 11, 3);

    const topLabel = this.container.scene.add.text(0, 1.5, 'TELI\nMUTH', {
      fontFamily: 'Outfit, sans-serif',
      fontSize: '7.5px',
      fontStyle: 'bold',
      color: '#2a211b',
      align: 'center',
      lineSpacing: -1,
    });
    topLabel.setOrigin(0.5, 0.5);
    topLabel.setResolution(3);

    const botLabel = this.container.scene.add.text(0, 17.5, 'OIL', {
      fontFamily: 'Fredoka, Outfit, sans-serif',
      fontSize: '9.5px',
      fontStyle: 'bold',
      color: '#ffd700',
      letterSpacing: 1.1,
    });
    botLabel.setOrigin(0.5, 0.5);
    botLabel.setResolution(3);

    // Glossy glass corner sparkles
    art.fillStyle(0xffffff, 0.9);
    art.fillCircle(-13, -12, 2.8);
    art.fillCircle(-9, -16, 1.7);

    g.add([art, topLabel, botLabel]);
  }

  public update(dt: number): OilUpdateResult {
    if (!this.alive) return { expired: true };

    this.elapsed += dt;
    this.remaining = Math.max(0, this.remaining - dt);

    const popIn = Math.min(1, this.elapsed / 0.18);
    const easePop = popIn < 1 ? 0.2 + 0.88 * Math.sin(popIn * Math.PI * 0.6) : 1;
    const urgency = this.remaining < 1.0 ? 1 : 0;
    const pulse = 1 + Math.sin(this.elapsed * (urgency ? 20 : 8)) * (urgency ? 0.09 : 0.045);

    this.container.setScale(easePop * pulse);
    this.bottleGroup.y = Math.sin(this.elapsed * 6.5) * 4;
    this.bottleGroup.rotation = Math.sin(this.elapsed * (urgency ? 19 : 5)) * (urgency ? 0.14 : 0.07);

    this.renderAura();
    this.renderCountdown();

    if (this.remaining <= 0) {
      return { expired: true };
    }

    return { expired: false };
  }

  private renderAura(): void {
    const g = this.auraGraphic;
    g.clear();
    const glow = 0.22 + Math.sin(this.elapsed * 11) * 0.08;
    g.fillStyle(0xff4d00, glow);
    g.fillCircle(0, 2, 50);
    g.fillStyle(0xffbe0b, glow * 0.72);
    g.fillCircle(0, 2, 36);

    // Crackling fiery sparks orbiting faster than Ghee
    for (let i = 0; i < 5; i++) {
      const a = -this.elapsed * 4.2 + (i * Math.PI * 2) / 5;
      const sx = Math.cos(a) * (40 + Math.sin(this.elapsed * 14 + i) * 4);
      const sy = Math.sin(a) * (42 + Math.cos(this.elapsed * 14 + i) * 4);
      g.fillStyle(i % 2 === 0 ? 0xffd026 : 0xff4500, 0.95);
      g.fillCircle(sx, sy, 3.2);
    }
  }

  private renderCountdown(): void {
    const g = this.countdownArc;
    g.clear();
    const cy = -72;
    const r = 17;
    const frac = Math.max(0, Math.min(1, this.remaining / OIL_BOTTLE_COUNTDOWN));
    const urgent = this.remaining <= 1.0;

    g.fillStyle(urgent ? 0xffe3df : 0xfff9e6, 0.96);
    g.lineStyle(3, COLORS.ink, 1);
    g.fillCircle(0, cy, r);
    g.strokeCircle(0, cy, r);

    g.lineStyle(4.5, urgent ? 0xff1e00 : 0xe85d04, 1);
    g.beginPath();
    g.arc(0, cy, r - 3.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac, false);
    g.strokePath();

    const secs = Math.max(1, Math.ceil(this.remaining));
    this.countdownText.setText(String(secs));
    this.countdownText.setColor(urgent ? '#c81d25' : '#2a211b');
  }

  public getRemaining(): number {
    return this.remaining;
  }

  public destroy(): void {
    this.alive = false;
    this.container.destroy(true);
  }
}

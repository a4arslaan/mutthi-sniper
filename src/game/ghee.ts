import Phaser from 'phaser';
import {
  COLORS,
  GHEE_BOTTLE_COUNTDOWN,
  GHEE_HITBOX_RADIUS,
  GHEE_SPAWN_MAX_X,
  GHEE_SPAWN_MAX_Y,
  GHEE_SPAWN_MIN_X,
  GHEE_SPAWN_MIN_Y,
} from './constants';

export interface GheeUpdateResult {
  expired: boolean;
}

/**
 * Collectible humorous illustrated ghee jar ("NANNUMAL GHEE") with a shiny
 * golden lid, amber ghee fill, vintage cream/maroon label, sparkle aura,
 * and a visible 3-second countdown badge + draining arc above the bottle.
 */
export class GheeBottle {
  public readonly container: Phaser.GameObjects.Container;
  public readonly x: number;
  public readonly y: number;
  public readonly hitboxRadius = GHEE_HITBOX_RADIUS;
  public alive = true;

  private bottleGroup: Phaser.GameObjects.Container;
  private auraGraphic: Phaser.GameObjects.Graphics;
  private countdownArc: Phaser.GameObjects.Graphics;
  private countdownText: Phaser.GameObjects.Text;
  private remaining = GHEE_BOTTLE_COUNTDOWN;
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

    // Countdown number pill directly above bottle
    this.countdownText = scene.add.text(0, -64, '3', {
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

    // Start with playful pop-in scale
    this.container.setScale(0.2);
    this.renderCountdown();
    this.renderAura();
  }

  private drawBottle(): void {
    const g = this.bottleGroup;
    const art = this.container.scene.add.graphics();

    // Soft cast shadow behind jar
    art.fillStyle(0x2a211b, 0.14);
    art.fillRoundedRect(-30, -28, 60, 68, 16);

    // Classic stout glass ghee jar body filled with glowing golden desi ghee
    art.fillStyle(0xffbe2e, 1);
    art.lineStyle(3.5, COLORS.ink, 1);
    art.fillRoundedRect(-29, -24, 58, 62, 14);
    art.strokeRoundedRect(-29, -24, 58, 62, 14);

    // Rich amber ghee depth gradient on bottom & right side
    art.fillStyle(0xe88b00, 0.55);
    art.fillRoundedRect(-26, 12, 52, 23, 10);
    art.fillStyle(0xffeb85, 0.72);
    art.fillRoundedRect(-23, -18, 12, 46, 6);

    // Jar neck
    art.fillStyle(0xfff3c4, 1);
    art.lineStyle(3.2, COLORS.ink, 1);
    art.fillRoundedRect(-19, -33, 38, 12, 4);
    art.strokeRoundedRect(-19, -33, 38, 12, 4);

    // Glossy metallic red/gold cap lid
    art.fillStyle(0xc81d25, 1);
    art.lineStyle(3.2, COLORS.ink, 1);
    art.fillRoundedRect(-22, -43, 44, 14, 5);
    art.strokeRoundedRect(-22, -43, 44, 14, 5);

    // Gold cap stripe ridges
    art.fillStyle(0xffd23f, 1);
    art.fillRect(-19, -39, 38, 3.5);
    art.lineStyle(1.8, COLORS.ink, 0.45);
    for (const rx of [-12, -4, 4, 12]) {
      art.beginPath();
      art.moveTo(rx, -42);
      art.lineTo(rx, -30);
      art.strokePath();
    }

    // Vintage desi label card ("NANNUMAL GHEE")
    art.fillStyle(0xfffaf0, 1);
    art.lineStyle(2.5, COLORS.ink, 1);
    art.fillRoundedRect(-25, -10, 50, 34, 5);
    art.strokeRoundedRect(-25, -10, 50, 34, 5);

    // Thin maroon label border trim
    art.lineStyle(1.6, 0xa4161a, 0.9);
    art.strokeRoundedRect(-22, -7, 44, 28, 3);

    // Tiny golden ribbon banner behind "GHEE"
    art.fillStyle(0xffca28, 0.92);
    art.fillRoundedRect(-20, 7, 40, 11, 3);

    const topLabel = this.container.scene.add.text(0, -1, 'NANNUMAL', {
      fontFamily: 'Outfit, sans-serif',
      fontSize: '7.5px',
      fontStyle: 'bold',
      color: '#a4161a',
      letterSpacing: 0.2,
    });
    topLabel.setOrigin(0.5, 0.5);
    topLabel.setResolution(3);

    const botLabel = this.container.scene.add.text(0, 12.5, 'GHEE', {
      fontFamily: 'Fredoka, Outfit, sans-serif',
      fontSize: '10px',
      fontStyle: 'bold',
      color: '#2a211b',
      letterSpacing: 0.8,
    });
    botLabel.setOrigin(0.5, 0.5);
    botLabel.setResolution(3);

    // Cartoon sparkle glint on glass corner
    art.fillStyle(0xffffff, 0.9);
    art.fillCircle(-17, -15, 3);
    art.fillCircle(-12, -19, 1.8);

    g.add([art, topLabel, botLabel]);
  }

  public update(dt: number): GheeUpdateResult {
    if (!this.alive) return { expired: true };

    this.elapsed += dt;
    this.remaining = Math.max(0, this.remaining - dt);

    // Playful pop-in scale & urgent wiggle in last second
    const popIn = Math.min(1, this.elapsed / 0.18);
    const easePop = popIn < 1 ? 0.2 + 0.88 * Math.sin(popIn * Math.PI * 0.6) : 1;
    const urgency = this.remaining < 1.0 ? 1 : 0;
    const pulse = 1 + Math.sin(this.elapsed * (urgency ? 18 : 6)) * (urgency ? 0.08 : 0.04);

    this.container.setScale(easePop * pulse);
    this.bottleGroup.y = Math.sin(this.elapsed * 5) * 4;
    this.bottleGroup.rotation = Math.sin(this.elapsed * (urgency ? 16 : 3.4)) * (urgency ? 0.13 : 0.06);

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
    const glow = 0.22 + Math.sin(this.elapsed * 8) * 0.08;
    g.fillStyle(0xffd026, glow);
    g.fillCircle(0, 4, 48);
    g.fillStyle(0xff9f1c, glow * 0.8);
    g.fillCircle(0, 4, 38);

    // Orbiting mini golden sparkles
    for (let i = 0; i < 4; i++) {
      const a = this.elapsed * 2.8 + (i * Math.PI) / 2;
      const sx = Math.cos(a) * 42;
      const sy = Math.sin(a) * 42 + 2;
      g.fillStyle(0xfff8c4, 0.9);
      g.fillCircle(sx, sy, 3.2);
    }
  }

  private renderCountdown(): void {
    const g = this.countdownArc;
    g.clear();
    const cy = -64;
    const r = 17;
    const frac = Math.max(0, Math.min(1, this.remaining / GHEE_BOTTLE_COUNTDOWN));
    const urgent = this.remaining <= 1.0;

    // Cream pill background
    g.fillStyle(urgent ? 0xffe3df : 0xfffaf0, 0.96);
    g.lineStyle(3, COLORS.ink, 1);
    g.fillCircle(0, cy, r);
    g.strokeCircle(0, cy, r);

    // Draining countdown arc
    g.lineStyle(4.5, urgent ? 0xff3b30 : 0xff9f1c, 1);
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

import Phaser from 'phaser';
import { COLORS, GAME_HEIGHT, GAME_WIDTH, PIVOT_X, PIVOT_Y } from './constants';

/**
 * Draws the minimalist warm cream bedroom backdrop and manages the humorous,
 * hand-drawn cartoon character lying on the bed with the untouched uploaded
 * head photograph integrated seamlessly (100% facial consistency lock).
 *
 * All coordinates are anchored around PIVOT_X = 50% (270), PIVOT_Y = 67% (643.2).
 */
export class CharacterRig {
  private scene: Phaser.Scene;
  private root: Phaser.GameObjects.Container;
  private torsoGroup: Phaser.GameObjects.Container;
  private headGroup: Phaser.GameObjects.Container;
  private leftArmGroup: Phaser.GameObjects.Container;
  private rightArmGroup: Phaser.GameObjects.Container;
  private legsGroup: Phaser.GameObjects.Container;
  private pivotGlow: Phaser.GameObjects.Graphics;

  private elapsed = 0;
  private recoil = 0;
  private celebrate = 0;
  private shrug = 0;
  private aimLook = 0;
  private targetAimLook = 0;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.root = scene.add.container(0, 0);
    this.root.setDepth(10);

    // 1. Minimalist warm background + subtle baseboard
    this.buildBackdrop();

    // 2. Bed frame, headboard, mattress, striped sheet, and pillow
    this.buildBed();

    // 3. Lower body / legs / cozy socks (in front of pillow & sheet)
    this.legsGroup = scene.add.container(PIVOT_X, PIVOT_Y);
    this.buildLegs();
    this.root.add(this.legsGroup);

    // 4. Torso in warm amber-yellow collared shirt matching the uploaded photo
    this.torsoGroup = scene.add.container(PIVOT_X, 608);
    this.buildTorso();
    this.root.add(this.torsoGroup);

    // 5. Real uploaded photo head (100% untouched pixels, seamless collar blend)
    this.headGroup = scene.add.container(PIVOT_X, 558);
    this.buildHead();
    this.root.add(this.headGroup);

    // 6. Both articulated arms & hands clearly visible near lap
    this.leftArmGroup = scene.add.container(PIVOT_X - 72, 588);
    this.buildArm(this.leftArmGroup, -1);
    this.root.add(this.leftArmGroup);

    this.rightArmGroup = scene.add.container(PIVOT_X + 72, 588);
    this.buildArm(this.rightArmGroup, 1);
    this.root.add(this.rightArmGroup);

    // 7. Soft light-up flash ring at the exact pelvic aiming origin (above character)
    this.pivotGlow = scene.add.graphics();
    this.pivotGlow.setDepth(28);
    this.pivotGlow.setAlpha(0);
  }

  private buildBackdrop(): void {
    const bg = this.scene.add.graphics();
    bg.setDepth(0);

    // Clean warm cream gradient sky/wall
    bg.fillGradientStyle(
      COLORS.bgTop,
      COLORS.bgTop,
      COLORS.bgBottom,
      COLORS.bgBottom,
      1
    );
    bg.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // Subtle sunlit halo in upper area (clean, unobtrusive)
    bg.fillStyle(0xffffff, 0.45);
    bg.fillCircle(GAME_WIDTH * 0.78, 120, 180);
    bg.fillStyle(0xffffff, 0.25);
    bg.fillCircle(GAME_WIDTH * 0.2, 220, 130);

    // Subtle minimalist wall wainscot line behind the bed
    bg.lineStyle(2, COLORS.wallLine, 0.85);
    bg.beginPath();
    bg.moveTo(0, 646);
    bg.lineTo(GAME_WIDTH, 646);
    bg.strokePath();

    // Very soft wooden floor strip peeking beside the bed
    bg.fillStyle(0xe8ddcb, 0.75);
    bg.fillRect(0, 646, GAME_WIDTH, GAME_HEIGHT - 646);
  }

  private buildBed(): void {
    const g = this.scene.add.graphics();

    // Soft ground shadow under bed
    g.fillStyle(0x2a211b, 0.08);
    g.fillRoundedRect(24, 650, GAME_WIDTH - 48, 325, 28);

    // Wooden headboard behind pillow (rounded cartoon shape)
    g.fillStyle(COLORS.bedWood, 1);
    g.lineStyle(4, COLORS.ink, 1);
    g.fillRoundedRect(82, 488, 376, 178, 36);
    g.strokeRoundedRect(82, 488, 376, 178, 36);

    // Inner headboard highlight panel
    g.fillStyle(COLORS.bedWoodLight, 0.55);
    g.fillRoundedRect(102, 504, 336, 146, 24);
    g.lineStyle(2.5, COLORS.bedWoodDark, 0.6);
    g.strokeRoundedRect(108, 510, 324, 134, 20);

    // Hand-drawn subtle wood grain lines
    g.lineStyle(2, COLORS.bedWoodDark, 0.28);
    g.beginPath();
    g.moveTo(124, 535);
    g.lineTo(190, 533);
    g.moveTo(352, 538);
    g.lineTo(416, 536);
    g.moveTo(118, 588);
    g.lineTo(164, 590);
    g.moveTo(380, 584);
    g.lineTo(422, 586);
    g.strokePath();

    // Side rails + mattress base (slightly flared toward viewer/bottom)
    g.fillStyle(COLORS.bedWoodDark, 1);
    g.lineStyle(4, COLORS.ink, 1);
    g.beginPath();
    g.moveTo(64, 636);
    g.lineTo(476, 636);
    g.lineTo(506, 980);
    g.lineTo(34, 980);
    g.closePath();
    g.fillPath();
    g.strokePath();

    // Soft sky-blue mattress & sheet top surface
    g.fillStyle(COLORS.sheetMain, 1);
    g.lineStyle(4, COLORS.ink, 1);
    g.beginPath();
    g.moveTo(74, 622);
    g.lineTo(466, 622);
    g.lineTo(492, 976);
    g.lineTo(48, 976);
    g.closePath();
    g.fillPath();
    g.strokePath();

    // Subtle hand-drawn vertical stripes on the bedsheet
    g.fillStyle(COLORS.sheetStripe, 0.52);
    const stripeOffsets = [-160, -106, -52, 2, 56, 110, 164];
    for (const ox of stripeOffsets) {
      g.beginPath();
      g.moveTo(PIVOT_X + ox * 0.92 - 12, 624);
      g.lineTo(PIVOT_X + ox * 0.92 + 12, 624);
      g.lineTo(PIVOT_X + ox * 1.12 + 14, 974);
      g.lineTo(PIVOT_X + ox * 1.12 - 14, 974);
      g.closePath();
      g.fillPath();
    }

    // Top sheet fold lip right below the pillow
    g.fillStyle(0xfdfaf3, 0.95);
    g.lineStyle(3.5, COLORS.ink, 1);
    g.beginPath();
    g.moveTo(72, 622);
    g.lineTo(468, 622);
    g.lineTo(474, 650);
    g.lineTo(66, 650);
    g.closePath();
    g.fillPath();
    g.strokePath();

    // Subtle crease lines along bedsheet edge
    g.lineStyle(2, COLORS.sheetEdge, 0.7);
    g.beginPath();
    g.moveTo(92, 636);
    g.lineTo(148, 637);
    g.moveTo(392, 636);
    g.lineTo(448, 637);
    g.strokePath();

    // Fluffy cream pillow behind the character's head
    g.fillStyle(0x2a211b, 0.14);
    g.fillRoundedRect(138, 524, 264, 106, 38);

    g.fillStyle(COLORS.pillow, 1);
    g.lineStyle(4, COLORS.ink, 1);
    g.fillRoundedRect(142, 514, 256, 106, 38);
    g.strokeRoundedRect(142, 514, 256, 106, 38);

    // Pillow soft inner shade and dimple lines
    g.fillStyle(COLORS.pillowShade, 0.55);
    g.fillRoundedRect(154, 578, 232, 34, 18);
    g.lineStyle(2.5, COLORS.ink, 0.25);
    g.beginPath();
    g.arc(178, 560, 26, 0.3, 1.5);
    g.strokePath();
    g.beginPath();
    g.arc(362, 560, 26, 1.6, 2.8);
    g.strokePath();

    this.root.add(g);
  }

  private buildLegs(): void {
    const g = this.scene.add.graphics();

    // Soft cast shadow on the sheet under pants/legs
    g.fillStyle(0x2a211b, 0.13);
    g.fillEllipse(-58, 128, 134, 262);
    g.fillEllipse(58, 128, 134, 262);

    // Left trouser leg (navy lounge pajamas, relaxed slight bend)
    g.fillStyle(COLORS.pantsMain, 1);
    g.lineStyle(4, COLORS.ink, 1);
    g.beginPath();
    g.moveTo(-84, -8);
    g.lineTo(-4, -8);
    g.lineTo(-10, 238);
    g.lineTo(-116, 234);
    g.closePath();
    g.fillPath();
    g.strokePath();

    // Right trouser leg
    g.fillStyle(COLORS.pantsMain, 1);
    g.lineStyle(4, COLORS.ink, 1);
    g.beginPath();
    g.moveTo(4, -8);
    g.lineTo(84, -8);
    g.lineTo(116, 234);
    g.lineTo(10, 238);
    g.closePath();
    g.fillPath();
    g.strokePath();

    // Pelvic/hip bridge so pants form one cohesive comfortable garment
    g.fillStyle(COLORS.pantsMain, 1);
    g.fillRoundedRect(-86, -24, 172, 68, 22);
    g.lineStyle(4, COLORS.ink, 1);
    g.strokeRoundedRect(-86, -24, 172, 68, 22);

    // Subtle knee & fabric highlights
    g.fillStyle(COLORS.pantsHighlight, 0.55);
    g.fillEllipse(-56, 98, 48, 86);
    g.fillEllipse(56, 98, 48, 86);

    // Subtle trouser shadow folds between knees
    g.fillStyle(COLORS.pantsShadow, 0.48);
    g.fillEllipse(-16, 138, 24, 150);
    g.fillEllipse(16, 138, 24, 150);

    // Waistband elastic + cute white drawstring bow
    g.fillStyle(COLORS.pantsShadow, 1);
    g.lineStyle(3.5, COLORS.ink, 1);
    g.fillRoundedRect(-84, -24, 168, 20, 8);
    g.strokeRoundedRect(-84, -24, 168, 20, 8);

    g.lineStyle(3, 0xfdf7e9, 0.95);
    g.beginPath();
    g.moveTo(-6, -12);
    g.lineTo(-14, 12);
    g.moveTo(6, -12);
    g.lineTo(14, 12);
    g.strokePath();

    // Subtle cloth folds near knees
    g.lineStyle(2.5, COLORS.ink, 0.28);
    g.beginPath();
    g.moveTo(-78, 88);
    g.lineTo(-34, 94);
    g.moveTo(34, 94);
    g.lineTo(78, 88);
    g.moveTo(-88, 172);
    g.lineTo(-26, 166);
    g.moveTo(26, 166);
    g.lineTo(88, 172);
    g.strokePath();

    // Cozy cartoon striped socks at bottom edge (clearly clothed, hilarious finishing touch)
    for (const side of [-1, 1] as const) {
      const fx = side * 68;
      g.fillStyle(0xfdf8ee, 1);
      g.lineStyle(4, COLORS.ink, 1);
      g.fillRoundedRect(fx - 36, 224, 72, 68, 26);
      g.strokeRoundedRect(fx - 36, 224, 72, 68, 26);

      // Warm amber stripe on socks matching the shirt
      g.fillStyle(COLORS.shirtMain, 1);
      g.fillRect(fx - 32, 238, 64, 10);
      g.fillStyle(0x2a384f, 0.85);
      g.fillRect(fx - 32, 253, 64, 7);
    }

    this.legsGroup.add(g);
  }

  private buildTorso(): void {
    const g = this.scene.add.graphics();

    // Soft shadow onto bed/pants
    g.fillStyle(0x2a211b, 0.14);
    g.fillRoundedRect(-88, -32, 176, 88, 28);

    // Main shirt torso (warm amber-yellow matching exact photo shirt collar)
    g.fillStyle(COLORS.shirtMain, 1);
    g.lineStyle(4, COLORS.ink, 1);
    g.beginPath();
    g.moveTo(-78, -38);
    g.lineTo(78, -38);
    g.lineTo(88, 36);
    g.lineTo(-88, 36);
    g.closePath();
    g.fillPath();
    g.strokePath();

    // Rounded belly highlight for humorous cartoon volume
    g.fillStyle(COLORS.shirtHighlight, 0.65);
    g.fillEllipse(0, -2, 114, 52);

    // Side shading creases
    g.fillStyle(COLORS.shirtShadow, 0.42);
    g.beginPath();
    g.moveTo(-84, 34);
    g.lineTo(-76, -34);
    g.lineTo(-56, -34);
    g.lineTo(-62, 34);
    g.closePath();
    g.fillPath();

    g.beginPath();
    g.moveTo(84, 34);
    g.lineTo(76, -34);
    g.lineTo(56, -34);
    g.lineTo(62, 34);
    g.closePath();
    g.fillPath();

    // Button placket down center
    g.fillStyle(COLORS.shirtHighlight, 0.45);
    g.fillRect(-7, -34, 14, 70);
    g.lineStyle(2.5, COLORS.ink, 0.4);
    g.beginPath();
    g.moveTo(-7, -34);
    g.lineTo(-7, 36);
    g.moveTo(7, -34);
    g.lineTo(7, 36);
    g.strokePath();

    // Small pearl buttons
    for (const by of [-14, 6, 24]) {
      g.fillStyle(0xfffdf5, 1);
      g.lineStyle(2, COLORS.ink, 0.85);
      g.fillCircle(0, by, 3.6);
      g.strokeCircle(0, by, 3.6);
    }

    // Chest pocket
    g.fillStyle(COLORS.shirtShadow, 0.25);
    g.lineStyle(2.5, COLORS.ink, 0.7);
    g.fillRoundedRect(26, -16, 32, 26, 4);
    g.strokeRoundedRect(26, -16, 32, 26, 4);

    // Open collared shirt flaps seamlessly cradling the real photo collar
    g.fillStyle(COLORS.shirtHighlight, 1);
    g.lineStyle(3.5, COLORS.ink, 1);
    g.beginPath();
    g.moveTo(-48, -42);
    g.lineTo(-10, -24);
    g.lineTo(-28, -4);
    g.lineTo(-62, -26);
    g.closePath();
    g.fillPath();
    g.strokePath();

    g.beginPath();
    g.moveTo(48, -42);
    g.lineTo(10, -24);
    g.lineTo(28, -4);
    g.lineTo(62, -26);
    g.closePath();
    g.fillPath();
    g.strokePath();

    this.torsoGroup.add(g);
  }

  private buildHead(): void {
    // Soft ambient shadow cast onto the pillow behind the head
    const shadow = this.scene.add.graphics();
    shadow.fillStyle(0x2a211b, 0.14);
    shadow.fillEllipse(0, -64, 118, 134);
    this.headGroup.add(shadow);

    // Subtle neck anchor tucked seamlessly behind shirt collar
    const neck = this.scene.add.graphics();
    neck.fillStyle(COLORS.skinShadow, 1);
    neck.lineStyle(3, COLORS.ink, 0.85);
    neck.fillRoundedRect(-24, -18, 48, 36, 14);
    neck.strokeRoundedRect(-24, -18, 48, 36, 14);
    this.headGroup.add(neck);

    // Exact untouched uploaded photograph — strict 100% facial consistency lock!
    const photo = this.scene.add.image(0, 12, 'player-head');
    // Origin near bottom-center of collar so head pivots naturally from neck
    photo.setOrigin(0.5, 0.96);
    const targetHeight = 166;
    const scale = targetHeight / photo.height;
    photo.setScale(scale);
    this.headGroup.add(photo);
  }

  private buildArm(group: Phaser.GameObjects.Container, side: -1 | 1): void {
    const g = this.scene.add.graphics();

    // Soft arm shadow on mattress/shorts
    g.fillStyle(0x2a211b, 0.13);
    g.fillEllipse(side * 12, 48, 48, 86);

    // Yellow short sleeve coming naturally from shoulder
    g.fillStyle(COLORS.shirtMain, 1);
    g.lineStyle(4, COLORS.ink, 1);
    g.beginPath();
    g.moveTo(-side * 10, -14);
    g.lineTo(side * 22, -4);
    g.lineTo(side * 34, 42);
    g.lineTo(side * 2, 46);
    g.closePath();
    g.fillPath();
    g.strokePath();

    // Sleeve highlight
    g.fillStyle(COLORS.shirtHighlight, 0.55);
    g.fillEllipse(side * 14, 16, 14, 34);

    // Forearm curving inward naturally toward his lap
    g.fillStyle(COLORS.skin, 1);
    g.lineStyle(4, COLORS.ink, 1);
    g.beginPath();
    g.moveTo(side * 30, 34);
    g.lineTo(side * 8, 40);
    g.lineTo(-side * 22, 68);
    g.lineTo(-side * 10, 92);
    g.closePath();
    g.fillPath();
    g.strokePath();

    // Clearly visible hand with rounded cartoon fingers resting near lap!
    const hx = -side * 24;
    const hy = 80;

    // Palm
    g.fillStyle(COLORS.skin, 1);
    g.lineStyle(3.8, COLORS.ink, 1);
    g.fillCircle(hx, hy, 18);
    g.strokeCircle(hx, hy, 18);

    // Thumb slightly tucked upward
    g.fillStyle(COLORS.skin, 1);
    g.fillEllipse(hx - side * 8, hy - 14, 13, 18);
    g.strokeEllipse(hx - side * 8, hy - 14, 13, 18);

    // 4 visible fingers resting cleanly on the pajama thigh
    const fingerOffsets = [-11, -3, 5, 12];
    for (let i = 0; i < fingerOffsets.length; i++) {
      const fy = hy + fingerOffsets[i] * 0.72;
      const fx = hx - side * (16 - Math.abs(i - 1.5) * 2.5);
      g.fillStyle(COLORS.skin, 1);
      g.fillEllipse(fx, fy, 15, 8.5);
      g.strokeEllipse(fx, fy, 15, 8.5);
    }

    // Gentle knuckle detail lines
    g.lineStyle(1.8, COLORS.skinShadow, 0.75);
    g.beginPath();
    g.arc(hx + side * 2, hy, 10, side === -1 ? -0.8 : 2.3, side === -1 ? 0.8 : 3.9);
    g.strokePath();

    group.add(g);
  }

  public setAimAngle(angle: number | null): void {
    if (angle === null) {
      this.targetAimLook = 0;
    } else {
      // Normalized [-1, 1] look tilt matching aim sweep
      this.targetAimLook = Phaser.Math.Clamp((angle + Math.PI / 2) / 1.15, -1, 1);
    }
  }

  public triggerFire(): void {
    this.recoil = 1;
  }

  public triggerHitCelebration(): void {
    this.celebrate = 1;
    this.recoil = Math.max(this.recoil, 0.65);
  }

  public triggerMissReaction(): void {
    this.shrug = 1;
  }

  public reset(): void {
    this.recoil = 0;
    this.celebrate = 0;
    this.shrug = 0;
    this.aimLook = 0;
    this.targetAimLook = 0;
    this.pivotGlow.clear();
    this.pivotGlow.setAlpha(0);
    this.update(0);
  }

  public update(dt: number): void {
    this.elapsed += dt;

    // Decay impulses smoothly
    this.recoil = Math.max(0, this.recoil - dt * 5.2);
    this.celebrate = Math.max(0, this.celebrate - dt * 2.8);
    this.shrug = Math.max(0, this.shrug - dt * 3.2);
    this.aimLook += (this.targetAimLook - this.aimLook) * Math.min(1, dt * 10);

    // Subtle organic breathing rhythm
    const breath = Math.sin(this.elapsed * 2.3);
    const recoilKick = Math.sin(this.recoil * Math.PI);
    const cheerBounce = Math.sin(this.celebrate * Math.PI * 2.5) * this.celebrate;
    const shrugWobble = Math.sin(this.shrug * Math.PI * 3) * this.shrug;

    // Torso breathing + snappy fire recoil
    this.torsoGroup.y = 608 - breath * 2.6 + recoilKick * 6 - Math.abs(cheerBounce) * 5;
    this.torsoGroup.scaleY = 1 + breath * 0.022 - recoilKick * 0.055;
    this.torsoGroup.scaleX = 1 - breath * 0.012 + recoilKick * 0.04;

    // Head natural bob + subtle aim tracking + celebration wiggle / miss shrug
    this.headGroup.y = 558 - breath * 3.2 + recoilKick * 9 - Math.abs(cheerBounce) * 10;
    this.headGroup.rotation =
      this.aimLook * 0.095 + cheerBounce * 0.09 + shrugWobble * 0.085;
    const headPop = 1 + Math.max(0, cheerBounce) * 0.075 + recoilKick * 0.03;
    this.headGroup.setScale(headPop);

    // Arms naturally sway with breathing, cheer lightly on hits, kick slightly on fire
    const armBreath = breath * 2.1;
    const armCheer = Math.abs(cheerBounce) * 12;
    this.leftArmGroup.y = 588 - armBreath + recoilKick * 5 - armCheer * 0.35;
    this.leftArmGroup.rotation =
      this.aimLook * 0.04 + recoilKick * 0.09 + Math.abs(cheerBounce) * 0.24 - shrugWobble * 0.06;

    this.rightArmGroup.y = 588 - armBreath + recoilKick * 5 - armCheer * 0.35;
    this.rightArmGroup.rotation =
      this.aimLook * 0.04 - recoilKick * 0.09 - Math.abs(cheerBounce) * 0.24 - shrugWobble * 0.06;

    // Legs settle subtly on recoil
    this.legsGroup.y = PIVOT_Y + recoilKick * 3;
    this.legsGroup.scaleX = 1 + recoilKick * 0.012;

    // Pelvic launch flash glow
    if (this.recoil > 0.02) {
      this.pivotGlow.clear();
      const r = 18 + (1 - this.recoil) * 32;
      this.pivotGlow.fillStyle(COLORS.beamOuter, this.recoil * 0.42);
      this.pivotGlow.fillCircle(PIVOT_X, PIVOT_Y, r);
      this.pivotGlow.fillStyle(COLORS.beamMid, this.recoil * 0.65);
      this.pivotGlow.fillCircle(PIVOT_X, PIVOT_Y, r * 0.56);
      this.pivotGlow.fillStyle(COLORS.beamCore, this.recoil * 0.9);
      this.pivotGlow.fillCircle(PIVOT_X, PIVOT_Y, r * 0.28);
      this.pivotGlow.setAlpha(1);
    } else if (this.pivotGlow.alpha > 0) {
      this.pivotGlow.clear();
      this.pivotGlow.setAlpha(0);
    }
  }

  public destroy(): void {
    this.root.destroy(true);
    this.pivotGlow.destroy();
  }
}

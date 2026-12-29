import Phaser from 'phaser';

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  public preload(): void {
    const base = import.meta.env.BASE_URL;
    this.load.image('player-head', `${base}assets/images/head.png`);
  }

  public create(): void {
    this.scene.start('MainScene');
  }
}

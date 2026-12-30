import Phaser from 'phaser';
import './style.css';
import { GAME_HEIGHT, GAME_WIDTH } from './game/constants';
import { BootScene } from './scenes/BootScene';
import { MainScene } from './scenes/MainScene';
import { OverlayUI } from './ui/overlay';

const rootEl = document.getElementById('game-root');
const overlayEl = document.getElementById('ui-overlay');

if (!rootEl || !overlayEl) {
  throw new Error('Missing root mount elements');
}

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: rootEl,
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: '#fefcf6',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  input: {
    activePointers: 2,
    touch: {
      capture: true,
    },
  },
  scene: [BootScene, MainScene],
};

const game = new Phaser.Game(config);

const getMainScene = (): MainScene | null => {
  const scene = game.scene.getScene('MainScene');
  return scene instanceof MainScene ? scene : null;
};

const ui = new OverlayUI(overlayEl, {
  onPlay: () => getMainScene()?.startGame(),
  onSelectMode: (mode) => getMainScene()?.setMode(mode),
  onPause: () => getMainScene()?.pauseGame(),
  onResume: () => getMainScene()?.resumeGame(),
  onRestart: () => getMainScene()?.restartGame(),
  onMainMenu: () => getMainScene()?.returnToMenu(),
  onToggleSound: () => getMainScene()?.toggleSound(),
});

// Wire listener as soon as MainScene is ready
const attachInterval = window.setInterval(() => {
  const mainScene = getMainScene();
  if (mainScene && mainScene.sys.isActive()) {
    mainScene.setSnapshotListener((snap) => ui.render(snap));
    mainScene.setGheeTickListener((remaining, duration, active) =>
      ui.updateGheeBar(remaining, duration, active)
    );
    mainScene.setOilTickListener((remaining, duration, active) =>
      ui.updateOilBar(remaining, duration, active)
    );
    window.clearInterval(attachInterval);
  }
}, 25);

// Prevent accidental pinch-zoom / page scrolling on iOS Safari during gameplay
document.addEventListener(
  'touchmove',
  (e) => {
    if (e.touches.length > 1) {
      e.preventDefault();
    }
  },
  { passive: false }
);

// Clean up handle if Vite HMR disposes
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    window.clearInterval(attachInterval);
    game.destroy(true);
  });
}

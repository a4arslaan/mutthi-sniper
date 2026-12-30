import type { GameMode, GameSnapshot } from '../game/types';

export interface OverlayActions {
  onPlay: () => void;
  onSelectMode: (mode: GameMode) => void;
  onPause: () => void;
  onResume: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
  onToggleSound: () => void;
}

const SOUND_ON_ICON = `
<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"></polygon>
  <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
  <path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path>
</svg>`;

const SOUND_OFF_ICON = `
<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"></polygon>
  <line x1="23" y1="9" x2="17" y2="15"></line>
  <line x1="17" y1="9" x2="23" y2="15"></line>
</svg>`;

const PAUSE_ICON = `
<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">
  <rect x="6" y="4" width="4.5" height="16" rx="1.8"></rect>
  <rect x="13.5" y="4" width="4.5" height="16" rx="1.8"></rect>
</svg>`;

const EXIT_ICON = `
<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
  <polyline points="16 17 21 12 16 7"></polyline>
  <line x1="21" y1="12" x2="9" y2="12"></line>
</svg>`;

export class OverlayUI {
  private root: HTMLElement;
  private actions: OverlayActions;
  private lastScreen: string = '';

  constructor(root: HTMLElement, actions: OverlayActions) {
    this.root = root;
    this.actions = actions;
  }

  public render(snap: GameSnapshot): void {
    const modeBest =
      snap.mode === 'time-attack' ? snap.bestTimeAttack : snap.bestEndless;
    const screenChanged = this.lastScreen !== snap.screen;
    this.lastScreen = snap.screen;

    if (snap.screen === 'menu') {
      this.root.innerHTML = `
        <div class="screen menu-screen ${screenChanged ? 'fade-in' : ''}">
          <div class="menu-top-bar">
            <div class="best-pill" title="Personal Best">
              <span class="best-pill-label">BEST</span>
              <span class="best-pill-val">${modeBest}</span>
            </div>
            <button type="button" class="icon-btn sound-btn" data-action="sound" aria-label="Toggle sound">
              ${snap.soundEnabled ? SOUND_ON_ICON : SOUND_OFF_ICON}
            </button>
          </div>

          <div class="title-block">
            <h1 class="game-title">
              <span class="title-top">MUTHMANTRI</span>
              <span class="title-bottom">SHOOTOUT</span>
            </h1>
            <p class="instruction-pill">DRAG TO AIM. RELEASE TO FIRE.</p>
          </div>

          <div class="menu-bottom-panel">
            <div class="mode-switch" role="group" aria-label="Game mode">
              <button
                type="button"
                class="mode-btn ${snap.mode === 'endless' ? 'active' : ''}"
                data-action="mode-endless"
              >
                ENDLESS
              </button>
              <button
                type="button"
                class="mode-btn ${snap.mode === 'time-attack' ? 'active' : ''}"
                data-action="mode-time"
              >
                60s ATTACK
              </button>
            </div>
            <button type="button" class="play-btn" data-action="play">PLAY</button>
          </div>
        </div>
      `;
    } else if (snap.screen === 'playing') {
      const secs = Math.max(0, Math.ceil(snap.timeRemaining));
      const lowTime = snap.mode === 'time-attack' && secs <= 10;
      this.root.innerHTML = `
        <div class="screen hud-screen">
          <div class="hud-top">
            <div class="hud-left">
              <button type="button" class="icon-btn hud-btn" data-action="pause" aria-label="Pause game">
                ${PAUSE_ICON}
              </button>
            </div>

            <div class="hud-center">
              <div class="score-badge">
                <span class="score-num">${snap.stats.totalKills}</span>
                ${
                  snap.mode === 'time-attack'
                    ? `<span class="timer-pill ${lowTime ? 'urgent' : ''}">${secs}s</span>`
                    : ''
                }
              </div>
            </div>

            <div class="hud-right">
              <button type="button" class="icon-btn hud-btn" data-action="menu" aria-label="Exit to main menu">
                ${EXIT_ICON}
              </button>
            </div>
          </div>
          ${
            snap.gheeActive
              ? `
            <div class="ghee-bar-wrap" aria-live="polite">
              <div class="ghee-bar-meta">
                <span class="ghee-bar-label">NANNUMAL GHEE</span>
                <span class="ghee-bar-time" id="ghee-bar-time">${snap.gheeRemaining.toFixed(1)}s</span>
              </div>
              <div class="ghee-bar-track">
                <div
                  class="ghee-bar-fill"
                  id="ghee-bar-fill"
                  style="width: ${Math.max(0, Math.min(100, (snap.gheeRemaining / snap.gheeDuration) * 100))}%;"
                ></div>
              </div>
            </div>
          `
              : ''
          }
          ${
            snap.oilActive
              ? `
            <div class="ghee-bar-wrap" aria-live="polite">
              <div class="ghee-bar-meta">
                <span class="ghee-bar-label oil-label">TELI MUTH OIL</span>
                <span class="ghee-bar-time" id="oil-bar-time">${snap.oilRemaining.toFixed(1)}s</span>
              </div>
              <div class="ghee-bar-track">
                <div
                  class="ghee-bar-fill oil-fill"
                  id="oil-bar-fill"
                  style="width: ${Math.max(0, Math.min(100, (snap.oilRemaining / snap.oilDuration) * 100))}%;"
                ></div>
              </div>
            </div>
          `
              : ''
          }
        </div>
      `;
    } else if (snap.screen === 'paused') {
      this.root.innerHTML = `
        <div class="screen modal-backdrop ${screenChanged ? 'fade-in' : ''}">
          <div class="modal-card">
            <h2 class="modal-title">PAUSED</h2>
            <div class="modal-stats-mini">
              <span>Kills: <strong>${snap.stats.totalKills}</strong></span>
              <span>Accuracy: <strong>${snap.stats.accuracy.toFixed(1)}%</strong></span>
            </div>
            <div class="modal-actions">
              <button type="button" class="btn-primary" data-action="resume">RESUME</button>
              <button type="button" class="btn-secondary" data-action="restart">RESTART</button>
              <button type="button" class="btn-secondary" data-action="sound">
                SOUND: ${snap.soundEnabled ? 'ON' : 'OFF'}
              </button>
              <button type="button" class="btn-ghost" data-action="menu">MAIN MENU</button>
            </div>
          </div>
        </div>
      `;
    } else {
      const heading = snap.mode === 'time-attack' ? "TIME'S UP!" : 'ROUND OVER';
      this.root.innerHTML = `
        <div class="screen modal-backdrop ${screenChanged ? 'fade-in' : ''}">
          <div class="modal-card">
            ${snap.stats.isNewBest ? '<div class="new-best-ribbon">NEW BEST!</div>' : ''}
            <h2 class="modal-title">${heading}</h2>
            <div class="stats-grid">
              <div class="stat-box">
                <span class="stat-label">TOTAL KILLS</span>
                <span class="stat-value accent">${snap.stats.totalKills}</span>
              </div>
              <div class="stat-box">
                <span class="stat-label">PERSONAL BEST</span>
                <span class="stat-value">${snap.stats.bestScore}</span>
              </div>
              <div class="stat-box">
                <span class="stat-label">TOTAL SHOTS</span>
                <span class="stat-value">${snap.stats.totalShots}</span>
              </div>
              <div class="stat-box">
                <span class="stat-label">HITS</span>
                <span class="stat-value">${snap.stats.successfulHits}</span>
              </div>
              <div class="stat-box span-2">
                <span class="stat-label">ACCURACY</span>
                <span class="stat-value">${snap.stats.accuracy.toFixed(1)}%</span>
              </div>
            </div>
            <div class="modal-actions">
              <button type="button" class="btn-primary" data-action="restart">PLAY AGAIN</button>
              <button type="button" class="btn-ghost" data-action="menu">MAIN MENU</button>
            </div>
          </div>
        </div>
      `;
    }

    this.bindButtons();
  }

  public updateGheeBar(remaining: number, duration: number, active: boolean): void {
    const fill = this.root.querySelector<HTMLElement>('#ghee-bar-fill');
    const timeEl = this.root.querySelector<HTMLElement>('#ghee-bar-time');
    if (!active || !fill || !timeEl) return;
    const pct = Math.max(0, Math.min(100, (remaining / duration) * 100));
    fill.style.width = `${pct}%`;
    timeEl.textContent = `${Math.max(0, remaining).toFixed(1)}s`;
  }

  public updateOilBar(remaining: number, duration: number, active: boolean): void {
    const fill = this.root.querySelector<HTMLElement>('#oil-bar-fill');
    const timeEl = this.root.querySelector<HTMLElement>('#oil-bar-time');
    if (!active || !fill || !timeEl) return;
    const pct = Math.max(0, Math.min(100, (remaining / duration) * 100));
    fill.style.width = `${pct}%`;
    timeEl.textContent = `${Math.max(0, remaining).toFixed(1)}s`;
  }

  private bindButtons(): void {
    const buttons = this.root.querySelectorAll<HTMLButtonElement>('[data-action]');
    buttons.forEach((btn) => {
      btn.addEventListener('pointerdown', (e) => e.stopPropagation());
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const action = btn.dataset.action;
        switch (action) {
          case 'play':
            this.actions.onPlay();
            break;
          case 'mode-endless':
            this.actions.onSelectMode('endless');
            break;
          case 'mode-time':
            this.actions.onSelectMode('time-attack');
            break;
          case 'pause':
            this.actions.onPause();
            break;
          case 'resume':
            this.actions.onResume();
            break;
          case 'restart':
            this.actions.onRestart();
            break;
          case 'menu':
            this.actions.onMainMenu();
            break;
          case 'sound':
            this.actions.onToggleSound();
            break;
        }
      });
    });
  }
}

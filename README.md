# MUTHMANTRI SHOOTOUT

A fast, humorous, portrait-first 2D arcade mosquito shootout game built with **Phaser 3**, **TypeScript**, and **Vite**.

## Features

- **Drag-to-Aim, Release-to-Fire** mechanics — drag toward any mosquito to aim the dashed trajectory line from the pelvic pivot, then release to fire.
- **Custom Character Art**: Hand-drawn cartoon body lying on a bed with seamless head photo integration, visible hands near the lap, breathing, firing recoil, hit celebration, and miss reactions.
- **Pelvic Pivot Aiming**: Dashed aiming line and glowing orange-yellow firing beam both anchored consistently at `50%` left / `67%` top across all screen sizes.
- **Two Game Modes**:
  - **Endless**: Survive and rack up your highest score.
  - **60s Attack**: Eliminate as many mosquitoes as possible before time runs out.
- **Progressive Difficulty**: Mosquito speed, aiming rotation speed, unpredictability, hitbox tightness, and simultaneous spawns scale smoothly with Total Kills.
- **Exact Custom Sound Effects**: `buzz.mp3` (non-overlapping active loop), `fire.mp3`, `zap.mp3`, and `miss.mp3` with browser autoplay unlock, pause handling, and global mute toggle.
- **LocalStorage Persistence**: Personal best scores for both modes and sound preferences persist locally.
- **Responsive Mobile & Desktop Controls**: Touch/mouse drag to aim and release to fire, or hold `Space` + `Arrow`/`A`/`D` keys and release `Space`. Press `Esc`/`P` to pause; auto-pauses when switching browser tabs.

## Local Development

```bash
npm install
npm run dev
```

Open the URL printed by Vite (typically `http://localhost:5173/mutthi-sniper/`).

## Production Build

```bash
npm run build
npm run preview
```

## Updating & Redeploying

GitHub Actions automatically builds and deploys the site to GitHub Pages on every push to `main`:

```bash
git add .
git commit -m "Describe your update"
git push origin main
```

Watch deployment progress under the repository's **Actions** tab.

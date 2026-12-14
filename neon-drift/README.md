# Neon Drift

A fast, synthwave-styled top-down arena shooter that runs in the browser. Plain JavaScript and HTML5 Canvas: no libraries, no build step.

**Play online:** https://kumarpraveen7.github.io/Headshots4Free/neon-drift/ (once GitHub Pages is enabled)

## Controls

| Key | Action |
| --- | --- |
| WASD / Arrow keys | Move |
| Mouse | Aim |
| Click / hold | Fire |
| Space | Dash (short burst of speed and invulnerability) |
| P / Esc | Pause |
| M | Mute |

## Gameplay

- Survive endless waves of enemies. Every 5th wave has a boss.
- Get kills in quick succession to build a combo multiplier of up to x8.
- Pickups: **heal** restores health, **power** upgrades your shot to a wider spread (up to level 3).
- Your high score is saved in the browser.

### Enemies

| Enemy | Shape | Behaviour |
| --- | --- | --- |
| Chaser | Triangle | Heads straight for you |
| Drifter | Square | Bounces off the walls |
| Shooter | Hexagon | Keeps its distance and fires at you |
| Splitter | Diamond | Splits into two chasers when destroyed |
| Boss | Rotating star | Takes a lot of hits and cycles through bullet patterns |

## Run locally

Browsers block the scripts when the file is opened straight from disk, so serve the folder:

```bash
cd neon-drift
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Project structure

| File | Purpose |
| --- | --- |
| `index.html` | Page and script loading |
| `engine.js` | Game loop, input, collisions, scoring, wave flow |
| `entities.js` | Player, enemies, bullets, particles, pickups |
| `waves.js` | Wave designs and difficulty curve |
| `ui.js` | HUD, menus, background, crosshair |
| `sfx.js` | Synthesized sound effects (Web Audio API) |
| `CONTRACT.md` | The interface spec shared by all modules |

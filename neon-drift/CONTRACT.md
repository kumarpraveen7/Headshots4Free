# NEON DRIFT — module contract

Original top-down twin-stick arena shooter. Plain JS, no build step, no libraries.
All modules attach ONE global object to `window`. Load order in index.html:
`sfx.js, entities.js, waves.js, ui.js, engine.js` (engine starts the game).

Canvas: 960x640 logical size, `<canvas id="game">`. Palette: background #07060f,
player #3cf2ff, enemies magenta/orange/lime/violet, bullets white/cyan, glow via `ctx.shadowBlur`.

## Shared world object (owned by engine.js)
```js
world = {
  w: 960, h: 640, time: 0,          // seconds since run start
  player,                           // see Entities.createPlayer
  enemies: [], bullets: [], enemyBullets: [], particles: [], pickups: [],
  score: 0, wave: 0, combo: 1, comboTimer: 0,
  shake: 0,                         // screen shake amount, engine decays it
  state: 'menu' | 'playing' | 'paused' | 'waveclear' | 'gameover',
  highScore: number,                // engine stores in localStorage 'neondrift_hi'
}
input = { up, down, left, right: bool, mouseX, mouseY: number, firing: bool, dash: bool (space, edge-triggered) }
```
Every entity: `{ x, y, vx, vy, r, dead: false, ... }`. Setting `dead = true` removes it next frame.

## sfx.js → `window.Sfx`
- `Sfx.init()` — create AudioContext lazily (call on first user click/key).
- `Sfx.play(name)` — names: `shoot, hit, explode, pickup, dash, wave, hurt, gameover`. Synthesized with WebAudio oscillators/noise only. Must never throw if not initialised.
- `Sfx.setMuted(bool)`, `Sfx.muted` (bool).

## entities.js → `window.Entities`
- `createPlayer(x, y)` → `{x,y,vx,vy,r:12,hp:5,maxHp:5,fireCooldown:0,dashCooldown:0,invuln:0,angle,power:1}`
- `updatePlayer(p, input, dt, world)` — movement (WASD/arrows, accel+friction), aim toward mouse, firing (pushes into `world.bullets` via createBullet, calls `Sfx.play('shoot')`), dash (space: burst of speed + short invuln, `Sfx.play('dash')`), clamp to arena. `power` 1–3 = spread shot level.
- `createBullet(x, y, angle, speed, fromEnemy)` → `{x,y,vx,vy,r,life,dmg,fromEnemy}`
- `updateBullet(b, dt, world)` — move, die when out of bounds or life ≤ 0.
- `createEnemy(type, x, y)` — types: `'chaser'` (beelines at player), `'drifter'` (bounces off walls), `'shooter'` (keeps distance, fires into `world.enemyBullets`), `'splitter'` (on death spawns 2 small chasers — do this in `onEnemyDeath`), `'boss'` (big, lots of hp, patterns). Each has `{type,hp,maxHp,r,speed,score,color}`.
- `updateEnemy(e, dt, world)`
- `onEnemyDeath(e, world)` — spawn particles, splitter children, maybe a pickup (15% chance).
- `createPickup(x, y, kind)` kinds: `'heal'`, `'power'`. `updatePickup(pk, dt, world)` (lifetime 8s, blink at end).
- `spawnParticles(world, x, y, color, count, speed)` + `updateParticle(pt, dt)`.
- Draw: `drawPlayer(ctx,p,world)`, `drawEnemy(ctx,e)`, `drawBullet(ctx,b)`, `drawParticle(ctx,pt)`, `drawPickup(ctx,pk,world)`. Neon glow style.

## waves.js → `window.Waves`
- `Waves.build(n, world)` → array of spawn events `{ t: secondsFromWaveStart, type, x, y }` for wave n (1-based). Spawn points just inside arena edges, never within 150px of player. Difficulty ramps; every 5th wave includes a `'boss'`. Waves should feel varied (themes like "swarm", "crossfire", "splitter storm").
- `Waves.name(n)` → short flavor title string for the wave banner.

## ui.js → `window.UI`
- `UI.drawHUD(ctx, world)` — hp pips, score, combo multiplier, wave number, high score, mute hint.
- `UI.drawMenu(ctx, world, t)` — animated title "NEON DRIFT", controls help, "click to start".
- `UI.drawPaused(ctx, world)`, `UI.drawGameOver(ctx, world, t)` (score, high score, "NEW BEST" if beaten, "click to restart").
- `UI.drawWaveBanner(ctx, world, text, progress0to1)` — big centered banner that fades in/out.
- `UI.drawBackground(ctx, world, t)` — animated neon grid / starfield behind everything.
- `UI.drawCrosshair(ctx, x, y, t)`.

## engine.js → `window.Engine`
Owns: canvas setup + DPR scaling + fit-to-window, input listeners (P = pause, M = mute), main loop with dt clamp 0.05, state machine, wave scheduler (uses Waves.build, banner 2s between waves), collisions (player bullets vs enemies: dmg, hit flash `e.flash=0.1`, `Sfx.play('hit')`, death → score*combo, `Entities.onEnemyDeath`, `Sfx.play('explode')`, shake; enemies/enemyBullets vs player: if `invuln<=0` hp−1, invuln 1s, `Sfx.play('hurt')`, shake; pickups vs player), combo (kills within 2s raise combo up to x8), screen shake, high score, draw order: background → pickups → particles → bullets → enemies → player → enemyBullets → HUD/overlays → crosshair. Hide system cursor over canvas.

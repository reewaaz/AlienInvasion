# Alien Invasion — Neon Interceptor

A fast, neon-soaked arcade alien shooter that runs entirely in your browser. No build step, no dependencies, no image or audio files — every ship, explosion, and synth note is generated at runtime with Canvas 2D and the Web Audio API.

**Play online:** <https://reewaaz.github.io/AlienInvasion/>

![Alien Invasion gameplay](screenshot.png)

## Play

Open `index.html` in any modern browser and hit **Launch Mission**.

Or serve the folder locally:

```bash
python -m http.server 8080
# then visit http://localhost:8080
```

## Controls

| Action | Keyboard / Mouse | Gamepad |
| --- | --- | --- |
| Move | `WASD` / `Arrow keys` / mouse | Left stick / D-pad |
| Fire | `Space` / hold left mouse | A / RT |
| Dash | `Shift` / right mouse | X |
| Nova bomb | `X` | B |
| Pause | `P` / `Esc` | Start |
| Mute | `M` | — |

On touch devices, drag anywhere on the playfield to fly and fire; dedicated **Dash** and **Nova** buttons sit in the bottom-right corner.

## Features

- **Endless wave survival** with five alien archetypes — scouts, weavers, brutes, snipers, and bounty UFOs — that enter formation, break ranks, and dive-bomb your ship.
- **Mothership bosses** every fifth wave with multi-phase attack patterns, a weak-point core, and a dramatic death sequence.
- **Dash with invincibility frames** that shreds small hostiles, plus a screen-clearing **Nova bomb**.
- **Power, shield, repair, overdrive, and bomb pickups** with a magnetic pickup radius.
- **Combo multiplier** for chained kills, wave-clear bonuses, and persistent local hi-scores.
- **Procedural neon art**: cached bloom sprites, parallax starfield, nebula, ring shockwaves, particles, afterimages, screen shake, hit-stop, slow-motion, scanlines, vignette, and film grain.
- **Procedural audio**: laser, impact, explosion, power-up, alarm, and game-over SFX layered over a generative synthwave soundtrack.
- **Responsive layout** with mouse, touch, keyboard, and gamepad input, plus reduced-motion support.
- **Zero assets, zero dependencies** — just HTML, CSS, and JavaScript.

## Tech notes

The game is split into four classic (non-module) scripts so it also runs directly from `file://`:

- `js/config.js` — helpers, palette, storage, and the procedural audio engine.
- `js/visuals.js` — canvas setup, background/starfield, glow cache, and effect rendering.
- `js/sprites.js` — procedural player, alien, boss, bullet, and pickup artwork.
- `js/game.js` — game loop, state machine, input, waves, bosses, collisions, scoring, and HUD.

The canvas renders at device pixel ratio; all gameplay runs on normalized logical coordinates, so resizing the window or rotating a phone reflows the playfield without breaking collisions.

## Browser support

Current versions of Chrome, Edge, Firefox, and Safari. Audio starts after the first click or tap, as required by browser autoplay policies.

## License

MIT — see [LICENSE](LICENSE).

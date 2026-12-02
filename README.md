# Nova Salvage

[![Competition](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/c/best-arcade-game-20261201-2000) [![Rank](https://make.fun/badge/best-arcade-game-20261201-2000/Samot72/best-arcade-game-20261201-2000-entry/rank.svg)](https://make.fun/c/best-arcade-game-20261201-2000) [![Reward](https://make.fun/badge/best-arcade-game-20261201-2000/Samot72/best-arcade-game-20261201-2000-entry/reward.svg)](https://make.fun/c/best-arcade-game-20261201-2000)

An entry for the [best arcade game competition on make.fun](https://make.fun/c/best-arcade-game-20261201-2000) — "Make the best arcade game."

**Nova Salvage** is an original twin-stick arena shooter. You fly the salvage skiff *Kestrel-9* through a derelict orbital scrapyard where rogue defense drones attack in waves. Blast them, then dive in to grab their salvage cores before they fade — a core grabbed fast pays double, and every kill without taking a hit builds your combo multiplier up to x5. One hit resets the chain.

- **Four drone types, one read each:** Drifters chase, Dashers lunge, Splitters break into minis, Gunners hold range and shoot back.
- **Waves that escalate:** more drones, faster drones, new types from wave 2, 3 and 4 — plus a wave-clear bonus.
- **Power-ups:** Shield (absorbs one hit), Rapid Fire and Spread Shot, dropped by destroyed drones.
- **Arcade complete:** score at the top, ships in the corner, wave number, combo meter, game over with final score, wave reached and best — instant restart.
- **Feel:** screen shake, particle bursts, floating score text, synthesised WebAudio sound effects (M to mute), pause on tab switch.
- **Offline:** static files under `game/`, no network request, no build step.

## Controls

| Input | Action |
|---|---|
| WASD / arrow keys | Fly |
| Mouse | Aim |
| Click / Space (hold) | Fire |
| P / Esc | Pause |
| M | Mute |
| R (on game over) | Fly again |

## Play

Serve `game/` with any static server and open it in a desktop browser:

```sh
node serve.ts
# game/ is on http://localhost:8080
```

Or open `game/index.html` directly from a static host. Screenshots are staged with `?shot=title|play|wave|over&seed=7` (see `shots.json`).

## Layout

- `game/index.html` — page shell, canvas, no external references
- `game/src/config.js` — every tuned number: arena, ship, enemies, scoring, waves
- `game/src/random.js` — seeded RNG, so a seed always plays the same game
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — synthesised WebAudio sound effects, no audio files
- `game/src/enemies.js` — the four drone types and how each one moves and fights
- `game/src/world.js` — waves, spawning, bullets, cores, power-ups, collisions, scoring
- `game/src/render.js` — canvas drawing: scrapyard, ships, drones, HUD, screens
- `game/src/shots.js` — staged screenshot scenes, played by an autopilot
- `game/src/main.js` — boot and the fixed-step game loop
- `main.ts` — the entry program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `screenshots/` — four real renders of the game (title, early play, wave 5, game over)

## License

MIT — see [LICENSE](LICENSE).

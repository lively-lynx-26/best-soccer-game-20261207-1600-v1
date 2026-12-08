# Nara Cup — Floodlight Derby

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/lively-lynx-26/best-soccer-game-20261207-1600-v1/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/lively-lynx-26/best-soccer-game-20261207-1600-v1/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![make.fun](https://img.shields.io/badge/make.fun-best--soccer--game-2563eb)](https://make.fun/c/best-soccer-game-20261207-1600)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Offline](https://img.shields.io/badge/offline-no%20network-brightgreen)](game/index.html)
[![Node](https://img.shields.io/badge/node-%3E%3D22-339933)](main.ts)

An original 5-a-side night soccer game, built for the
[make.fun Best Soccer Game bounty](https://make.fun/c/best-soccer-game-20261207-1600).
No libraries, no network requests, no copied art, names or music — every pixel
and sound is drawn or synthesised by this code.

**Nara Blues (you, blue) vs Crimson Comets (red)** under the floodlights:
a striped pitch, two goals with nets, a crowd that jumps when the ball
crosses the line, and a 2-minute match (two 60-second halves) that always
ends with a full-time whistle and a result.

## Play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static
server). No build step, no install.

| Input | Action |
|---|---|
| WASD / Arrow keys | Move the controlled player (yellow ring) |
| Mouse | Aim (dotted line from your player) |
| Click | Shoot toward the mouse — power grows with distance, the ball rises |
| Space | Pass to the teammate best aligned with your aim |
| Shift | Sprint (drains the stamina ring around your player) |
| X | Tackle the ball carrier |
| P | Pause · M mute · R restart · 1/2/3 difficulty (Easy / Normal / Hard) |

The game switches control to the Blue nearest the ball when possession
changes, and to the receiver after a pass. The red team presses, makes
support runs, passes under pressure, shoots in range, and its goalkeeper
tracks the ball and dives at close shots.

## What's in the match

- Kickoff formations, throw-ins, goal kicks, halftime whistle, full-time result screen
- Ball physics: friction, rising shots with a shadow, post bounces, net ripple on goals
- Stamina that rewards shaping a move instead of chasing the ball
- Goal celebration: banner, confetti, crowd wave, goal horn, crowd noise
- Synthesised WebAudio sounds (whistle, kick, cheer, horn) — no audio files
- Staged screenshots via `?shot=start|play|goal|end`, autopilot via `?demo=1`,
  headless playtest via `?sim=N` (counts print into `#simout`)

## Structure

```
main.ts                 entry program: copies game/ + screenshots/, writes dossier.json
vendor/makefun-game.ts  kit library, unchanged
game/index.html         page + canvas
game/src/config.js      pitch, teams, physics and difficulty tuning
game/src/random.js      seeded RNG + small vector helpers
game/src/physics.js     pure ball/player movement, goals, out-of-bounds
game/src/teams.js       team AI: pressing, support runs, passing, shooting, goalkeeping
game/src/input.js       keyboard + mouse state
game/src/audio.js       synthesised WebAudio sound bank
game/src/render.js      stadium, pitch, players, ball, HUD, banners, crowd, confetti
game/src/shots.js       staged scenes for the entry screenshots
game/src/main.js        state machine, loop, shooting/passing/tackling, sim mode
screenshots/           1-start (cover), 2-play, 3-goal, 4-end — real renders of this code
```

## Verify locally

```sh
# play it
python3 -m http.server 8123 --directory game   # then open http://localhost:8123/
# headless playtest (3 AI-vs-AI matches, counts in #simout)
#   open http://localhost:8123/?sim=3 in headless Chromium
# hand-in program (twice — both runs must write identical bytes)
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Headless playtest (15 AI-vs-AI matches, seeds 5/11/23): 69 goals, 151 shots,
1,123 passes, 421 tackles — matches end, goals happen, nobody stalls.

## License

MIT — see [LICENSE](LICENSE).

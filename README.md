[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Road to Glory: Tactics Edition

A complete 5v5 soccer career game that runs offline in a desktop browser from its
own static files — no network, no libraries, no build step. Open `game/index.html`
(or `node serve.ts` and visit http://localhost:8080).

## The game

You are **Raka Pratama (#9)**, striker for the **Nusantara Stars**, chasing the
**Piala Cakrawala**: quarter-final vs Pelita Rovers, semi-final vs Harimau United,
final vs Rajawali FC. Win and you earn **+3 skill points** to spend on speed, shot
or stamina. Lose and the run ends. Draw and it goes to a **30-second golden goal**.

## The twist: tactics between matches

Before every match you pick a formation — and it really changes how your AI
teammates play the next match:

| Formation | Shape | What changes |
|---|---|---|
| **2-1-1 Menyerang** | Attacking | Teammates press high, push up with the ball, forward runs and risky forward passes |
| **2-2-0 Seimbang** | Balanced | Striker drops as a false nine, midfield control, safe shape |
| **1-2-1 Bertahan** | Defensive | Low block, teammates sit behind the ball, wait for the counter |

## Controls

- **WASD / Arrow keys** — move
- **Shift** — sprint (drains stamina)
- **Space** — shoot (power scales with your Shot skill)
- **X** — pass to the best teammate (forward-biased by your tactic)
- **P / Esc** — pause
- **1 / 2 / 3** or click — pick a formation or a skill upgrade; **Enter** — continue

## What is in the match

- 2:00 matches with a live scoreboard and clock, golden goal on a draw
- Passing, pressing, shooting, stamina and sprinting that reward building a move
- Goalkeepers that track the ball and rush out, crowd that jumps on goals, a
  GOOOL! banner, synthesized WebAudio whistle/kick/cheer (no audio files)
- Skill-point upgrades that persist across the three rounds

## Structure

```
game/
  index.html            page + canvas
  src/
    config.js           tuning, teams, formations, rounds
    random.js           seeded RNG
    input.js            keyboard + mouse
    sound.js            WebAudio synth (no files)
    career.js           career state, formations, skill points
    match-core.js       match state machine, clock, goals, golden goal
    match-physics.js    ball physics, dribbling, shooting, passing
    match-ai.js         teammate/opponent AI, tactics behaviour, autopilot
    match-render.js     canvas drawing: pitch, crowd, HUD, all screens
    shots.js            staged screenshot scenes
    main.js             boot, game loop, screen flow
main.ts                 hands game/ + screenshots/ in as /output/dossier.json
```

## Screenshots

1. `1-live-play.jpg` — live match in progress (the cover)
2. `2-tactics.jpg` — formation/tactics picker between matches
3. `3-goal.jpg` — GOOOL! banner and celebrating crowd
4. `4-champions.jpg` — champions screen with the trophy

## License

MIT — see [LICENSE](LICENSE).

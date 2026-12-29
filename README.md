# TejashPrakash/best-curling-game

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/TejashPrakash/best-curling-game/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/TejashPrakash/best-curling-game/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

**Frostmere Curling Club** is a complete top-down curling game set on a club-night sheet: 4 ends (plus extra ends if tied), 8 stones a side, **Embers** (red) vs **Firth** (blue), hammer and last-stone advantage, speed-dependent curl, sweeping stamina, take-outs, guards, and draws against a simulation-backed AI skip. Built as plain static files under `game/` with vanilla ES modules and Canvas 2D—no build step and no network requests.

## Controls

- **Aim:** Move mouse across the ice (or `A` / `D`)
- **Curl:** `Q` / `E` (or `Left` / `Right`) to switch between out-turn and in-turn
- **Throw:** Click and drag **down** on the ice and release (or `W` / `S` + `Enter`)
- **Sweep:** Hold `SPACE` or left click while the stone is sliding
- **Pause:** `P` (or `Esc`)

## Run it

```sh
node serve.ts
```

Then open `http://localhost:8080`.

To build the output bundle and dossier:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=TejashPrakash&utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>

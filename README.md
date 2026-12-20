# Arunika Post — Island Mail Flight (v3)

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/sura19/flightgame-entry-v3/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/sura19/flightgame-entry-v3/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

Fly **PK-ARU**, the cream-and-red Arunika Post mail plane, over a golden-hour archipelago
with a living sky: three sun-warmed thermals spiralling up to cumulus caps, the red-rock
Sinta Gorge winding north of the field, and one slow storm cell dragging a rain shaft over
the south-east isle. Below: paddy-patchwork coasts, a harbour town with lit windows and a
church tower, a striped lighthouse, sailboats in the straits, palm shores, a snowcapped
northern island and one grey strip — Arunika Field, runway 36, with approach lights,
hangars and PAPI. A complete, original flight game that runs offline in a desktop browser
from its own files, played with keyboard and mouse. No network, no build step, no
libraries: hand-written canvas modules, one clear job per file.

## The sorties

Pick with **1–6** (or click the menu), or press **Enter** for free flight from the
threshold. Fuel and hull damage **carry between sorties**, so every mission is also a
decision about the next one — land and park on the home strip to refuel and patch up.

1. **Ring Course** — thread 8 glowing rings in order around the islands against the clock.
   Gold is next; the HUD arrow and radar keep you honest. 250 points a ring plus a time bonus.
2. **Mail Drop** — carry a parcel to the red-and-white bullseye on the Kala Bay meadow and
   drop it with **Space**. The parachute drifts east in the sea breeze, so lead the target.
   Then nurse the fuel home and land to complete the sortie.
3. **Precision Landing** — you start on final for runway 36. Flaps down, about 65 kt, aim
   past the numbers, watch the PAPI lights, and grease it: scored on sink rate, speed and
   touchdown point.
4. **Thermal Climb** — ride the three thermals gate to gate. The lift is real: centre the
   column, throttle back, and let the sun do the climbing while the fuel gauge barely moves.
5. **Canyon Slalom** — thread Sinta Gorge low between its red strata walls, five gates
   along the river. The rim is not a shortcut; the walls do not move.
6. **Storm Run** — round five beacons skirting the rain shaft. Sink under the cell, gusty
   outflow at its edge, rain drag on a wet wing and a hard crosswind the whole way round.

## Flying her

| Control | What it does |
| --- | --- |
| **W / S** or **Shift / Ctrl** | Throttle up / down (the lever stays where you leave it) |
| **← →** or **A / D** | Bank left / right — heading follows the bank |
| **↑ / ↓** | Pitch up / down |
| **Mouse** | Move away from centre to bank and pitch (keys take over when pressed) |
| **F** | Flaps — slower stall, steeper approach, visible on the wing |
| **Space** | Drop the mail parcel |
| **B** | Wheel brakes on the ground |
| **C** | Camera: chase view ⇄ cockpit with full dashboard and yoke |
| **P / R / M** | Pause / restart sortie / mute |

The weather is part of the flying: a sea breeze drifts every leg (wind chip on the HUD),
thermals give free height, the storm takes it away. The flight model rewards throttle and
turn discipline: banked turns and flaps cost energy,
climbing trades speed for height, and below about 52 kt (43 with flaps) the wing stalls —
buffet, nose drop, horn. Past 178 kt the airframe complains and takes damage. Touchdowns
are judged where, how fast, how hard and how straight: greased, firm, hard, off-strip,
sideways, ditched or crashed, each announced with its numbers. Instruments are all live —
airspeed with colour arcs, artificial horizon, altimeter, heading compass, vertical speed,
fuel and RPM — under a HUD that always shows ALT, SPD and HDG, the next target, fuel and
hull bars, score, clock and a radar minimap. Sound is procedural WebAudio: engine putter
following the throttle, wind following the airspeed, ring chimes, touchdown thuds, stall horn.

## Screenshots

Real renders of the game itself, taken from its deterministic shot setups
(`?shot=cover|cockpit|mission|landing&seed=1`, listed in `shots.json`): chase view banked
inside the Palm Coast thermal toward the gold gate, lift on the weather chip; the cockpit
dashboard facing the storm cell and its rain shaft on the Storm Run; low in Sinta Gorge
between the red walls on the Canyon Slalom; and short final down the approach lights,
flaps down at 66 kt.

## Layout

- `game/index.html` + `game/style.css` — the page shell; everything else is canvas.
- `game/src/main.js` — wires input → flight model → missions → rendering and audio.
- `game/src/flight-model.js` — throttle, pitch, bank, stall, overspeed, fuel, touchdown judgement.
- `game/src/terrain.js` — the archipelago: island heights, Sinta Gorge, runway, meadow, town, trees, clouds.
- `game/src/render-world.js` — sky, sun, low-poly ground mesh, runway, rings, bullseye, shadow.
- `game/src/aircraft.js` — PK-ARU herself, chase view and cockpit frame.
- `game/src/instruments.js` — the lit panel: six gauges, horizon, compass, warning lamps, yoke.
- `game/src/hud.js` — ALT/SPD/HDG chips, mission pill, fuel/hull bars, minimap, menu.
- `game/src/weather.js` — sea breeze, three thermals, the storm cell: what the air is doing.
- `game/src/missions.js` — the six sorties and their scoring.
- `game/src/input.js`, `game/src/audio.js`, `game/src/shots.js` — controls, procedural sound, shot setups.
- `main.ts` — Node 22 entry program: copies `game/` and `screenshots/` to the output and
  writes `dossier.json` with the vendored make.fun library in `vendor/makefun-game.ts`.

Run it locally by serving `game/` (any static server) and opening `index.html`, or check the
entry program with `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

## License

MIT — see `LICENSE`.

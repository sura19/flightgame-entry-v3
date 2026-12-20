// shots.js — deterministic screenshot setups (?shot=cover|cockpit|mission|landing&seed=1).
// Each one places the real aircraft in a real gameplay state — same physics values, same
// renderer, same HUD — then freezes the clock so the four screenshots are reproducible.
// Nothing here draws anything; it only deals the pilot a good hand. v3 deals the new
// sky: banked inside a sun-warmed thermal on the cover, the rain shaft dead ahead from
// the cockpit, low in Sinta Gorge between the red walls, and short final down the lights.

import { sampleWeather } from './weather.js';

export function applyShot(g, name) {
  const f = g.f;
  g.menu = false;
  g.paused = false;
  g.frozen = true;
  g.now = 10;
  f.crashed = false;
  f.airborne = true;
  f.propAngle = 0.7;
  f.message = '';
  f.messageUntil = 0;

  if (name === 'cover') {
    // Chase view banked inside the Palm Coast thermal: gold gate ahead, spiralling
    // lift round the wing, Sinta Gorge and the harbour town beyond, sea to port.
    Object.assign(f, { x: -1115, y: 448, z: 395, heading: 0.40, pitch: 0.07, roll: 0.42,
      speed: 44, throttle: 0.46, fuel: 71, damage: 5, flaps: false, vy: 6.8 });
    startMissionAt(g, 3, 0);
    f.message = 'In the thermal — throttle back, let the sun do the climbing.';
    f.messageUntil = 999;
  } else if (name === 'cockpit') {
    // From the pilot's seat on the Storm Run: full dashboard lit, rain shaft and
    // bruised cloud deck dead ahead, cyan beacon to round, crosswind on the chip.
    Object.assign(f, { x: -40, y: 560, z: -3150, heading: 1.24, pitch: 0.02, roll: -0.18,
      speed: 50, throttle: 0.82, fuel: 64, damage: 11, flaps: false, vy: -1.2 });
    g.mode = 'cockpit';
    startMissionAt(g, 5, 0);
    f.message = 'Storm Run — skirt the shaft, mind the sink on the far side.';
    f.messageUntil = 999;
  } else if (name === 'mission') {
    // Canyon Slalom, low in Sinta Gorge: red strata walls either side, river below,
    // ember gate ahead — terrain you must thread, not just look at.
    Object.assign(f, { x: -180, y: 152, z: 1030, heading: 0.12, pitch: -0.01, roll: -0.30,
      speed: 47, throttle: 0.68, fuel: 58, damage: 8, flaps: false, vy: 0.4 });
    startMissionAt(g, 4, 1);
    f.message = 'Sinta Gorge — stay low, the walls do not move.';
    f.messageUntil = 999;
  } else if (name === 'landing') {
    // Short final for runway 36 from the pilot's seat: flaps down, 66 kt, the strip
    // and its PAPI centred in the windshield, town to starboard, gorge to port.
    Object.assign(f, { x: -24, y: 108, z: -840, heading: 0.035, pitch: -0.055, roll: 0.06,
      speed: 34, throttle: 0.32, fuel: 49, damage: 9, flaps: true, vy: -1.7 });
    g.mode = 'cockpit';
    startMissionAt(g, 2, 0);
    f.message = 'Final — flaps down, 66 kt, aim past the numbers.';
    f.messageUntil = 999;
  }
  f.weather = sampleWeather(f, g.now);
  g.mission.score = name === 'cover' ? 350 : name === 'cockpit' ? 400 : name === 'mission' ? 700 : 1450;
}

function startMissionAt(g, index, ring) {
  g.mission.index = index;
  g.mission.ring = ring;
  g.mission.ringsDone = ring;
  g.mission.startedAt = g.now - 42;
  g.mission.done = false;
  g.mission.result = '';
}

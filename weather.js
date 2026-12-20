// weather.js — the living sky over the archipelago: a steady sea breeze, three
// sun-warmed thermals that genuinely lift the wing, and one slow storm cell dragging
// a rain shaft over the south-east isle. One job: answer "what is the air doing to
// the plane right here, right now?" for the flight model, the HUD and the renderer.
// Thermals reward throttle discipline (climb free, save fuel); the storm punishes
// greed with downdraft, gusts and rain drag. All deterministic — same sky every flight.

/** Thermal columns: centre, radius, top of the usable lift, peak climb in m/s. */
export const THERMALS = [
  { x: -980, z: 720, r: 360, top: 1350, strength: 8.2, name: 'Palm Coast thermal' },
  { x: 1780, z: 980, r: 330, top: 1250, strength: 7.4, name: 'Kala Road thermal' },
  { x: -2150, z: -1050, r: 390, top: 1450, strength: 8.8, name: 'Lighthouse thermal' },
];

/** The storm cell: a rain shaft with downdraft at its heart and gusty outflow round it. */
export const STORM = { x: 3250, z: -2550, r: 1180, top: 1180, name: 'the south-east squall' };

/** The red-rock gorge north of the field — carved in terrain.js, gated in missions.js. */
export const CANYON = {
  name: 'Sinta Gorge',
  path: [[-240, 780], [-90, 1360], [-230, 1960], [40, 2560], [290, 3120]],
};

/**
 * Sample the air at the aircraft. Returns wind drift (m/s east/north), thermal lift
 * and storm downdraft (m/s, signed), gust strength 0..1 for roll disturbance, rain
 * 0..1 for drag and streaks, and pilot-readable wind for the HUD chip.
 */
export function sampleWeather(f, now) {
  // Sea breeze off the western strait, breathing slowly; stronger aloft.
  const breeze = 2.6 + Math.min(3.4, f.y / 320) + Math.sin(now * 0.11) * 0.7;
  let wx = breeze;                 // blowing toward the east…
  let wz = breeze * 0.28;          // …and a little north, up the coast
  let lift = 0;
  let inThermal = null;

  for (const t of THERMALS) {
    const d = Math.hypot(f.x - t.x, f.z - t.z);
    if (d < t.r * 1.7 && f.y < t.top) {
      const core = Math.exp(-(d * d) / (t.r * t.r * 0.55));
      const fade = 1 - Math.max(0, (f.y - t.top * 0.72) / (t.top * 0.28));
      const here = t.strength * core * Math.max(0, fade);
      lift += here;
      if (here > 1.2) inThermal = t;
      // Air spirals gently into the column — centring the thermal is a skill.
      wx += (-(f.z - t.z) / (t.r * 6)) * core * 4;
      wz += ((f.x - t.x) / (t.r * 6)) * core * 4;
    }
  }

  // Storm: rain shaft, sinking air in the middle, gust front round the edge.
  const sd = Math.hypot(f.x - STORM.x, f.z - STORM.z);
  const rain = sd < STORM.r ? Math.min(1, (1 - sd / STORM.r) * 1.6) : 0;
  let gust = 0;
  if (sd < STORM.r * 1.9) {
    const edge = 1 - Math.abs(sd - STORM.r) / (STORM.r * 0.9);
    gust = Math.max(0, edge) * (0.55 + 0.45 * Math.sin(now * 2.3 + f.x * 0.004));
    lift -= rain * 6.5;                       // downdraft under the shaft
    const out = (1 - sd / (STORM.r * 1.9)) * 7;
    wx += ((f.x - STORM.x) / Math.max(sd, 1)) * out;   // outflow pushes you away
    wz += ((f.z - STORM.z) / Math.max(sd, 1)) * out;
  }
  // Ordinary low-level bumpiness over sun-heated fields, so no minute flies itself.
  gust += f.y < 420 ? 0.10 + 0.08 * Math.sin(now * 1.7 + f.z * 0.01) : 0.03;

  const windMs = Math.hypot(wx, wz);
  return {
    wx, wz, lift, gust: Math.min(1, gust), rain, inThermal,
    stormNear: sd < STORM.r * 1.9,
    windKt: windMs * 1.94384,
    // Meteorological convention: the direction the wind blows FROM, degrees.
    windFromDeg: ((Math.atan2(-wx, -wz) * 180 / Math.PI) + 360) % 360,
    liftFpm: lift * 3.28084 * 60,
  };
}

/** Short pilot-readable summary for the HUD weather chip, e.g. "WIND 270°/11kt · LIFT +1,240". */
export function weatherLabel(w) {
  const base = `WIND ${String(Math.round(w.windFromDeg)).padStart(3, '0')}°/${Math.round(w.windKt)}kt`;
  if (w.rain > 0.25) return `${base} · RAIN SHAFT`;
  if (w.liftFpm > 260) return `${base} · LIFT +${Math.round(w.liftFpm).toLocaleString('en-US')} fpm`;
  if (w.liftFpm < -260) return `${base} · SINK ${Math.round(w.liftFpm).toLocaleString('en-US')} fpm`;
  if (w.gust > 0.45) return `${base} · GUSTY`;
  return base;
}

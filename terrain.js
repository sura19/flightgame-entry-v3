// terrain.js — the archipelago itself: island heights, the red-rock Sinta Gorge carved
// north of the field, the home runway, the mail-drop meadow, the town and every scattered
// tree, all from fixed seeds so the world is the same every flight.
// One job: answer "how high is the ground here, and what colour is it?" for physics and drawing.

// World axes: x = east, z = north, y = up, all in metres. Heading 0 flies north (+z).
export const RUNWAY = { x: 0, z0: -460, z1: 460, halfWidth: 30, elev: 14, name: 'Arunika Field' };
export const MAIL_TARGET = { x: 2550, z: 1650, radius: 90, name: 'Kala Bay meadow' };

// Island humps: centre, peak height above the sea floor offset, radius.
const ISLANDS = [
  [0, 0, 195, 1500],        // home island: coast about 1.5 km out, sea in every frame
  [2600, 1900, 265, 1150],  // Kala Bay, east — mail meadow on its shore
  [-2900, 2300, 525, 1300], // big western peak
  [3300, -2500, 305, 1050], // south-east isle
  [-3100, -2700, 365, 1150],
  [900, 4400, 625, 1450],   // northern high island, snowcapped
  [-700, -5000, 245, 1000],
  [5200, 300, 265, 900],
  [-5400, -300, 305, 950],
];

function hills(x, z) {
  return Math.sin(x * 0.0016 + z * 0.0009) * 26
    + Math.sin(x * 0.0042 - z * 0.0031) * 13
    + Math.sin((x + z) * 0.009) * 5;
}

/** Ground height in metres at (x, z). Negative is sea floor; the water sits at y = 0. */
export function groundHeight(x, z) {
  let h = -38;
  for (const [cx, cz, peak, r] of ISLANDS) {
    const dx = x - cx, dz = z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 < r * r * 9) h += peak * Math.exp(-d2 / (2 * r * r * 0.36));
  }
  if (h > 4) h += hills(x, z) * Math.min(1, h / 160);
  // Flatten a shelf for the runway strip and its apron so landings read fairly.
  const rz = Math.max(RUNWAY.z0 - 260, Math.min(RUNWAY.z1 + 260, z));
  const rd = Math.hypot(x - RUNWAY.x, z - rz);
  if (rd < 620) {
    const t = Math.max(0, (rd - 240) / 380);
    h = RUNWAY.elev + (h - RUNWAY.elev) * t * t;
  }
  // Flatten the mail meadow the same way, a little higher up its island's shore.
  const md = Math.hypot(x - MAIL_TARGET.x, z - MAIL_TARGET.z);
  if (md < 760) {
    const t = Math.max(0, (md - 240) / 520);
    h = 46 + (h - 46) * t * t;
  }
  // Flatten a harbour shelf for the town so houses sit on ground, not on a slope.
  const td = Math.hypot(x - 730, z - 40);
  if (td < 780) {
    const t = Math.max(0, (td - 430) / 350);
    h = 36 + (h - 36) * t * t;
  }
  // Carve the approach/departure corridor along the runway centreline so short final
  // looks down a coastal valley at the strip, never into a hillside.
  const cz2 = Math.max(RUNWAY.z0 - 2500, Math.min(RUNWAY.z1 + 1500, z));
  const cd = Math.hypot(x - RUNWAY.x, z - cz2);
  if (cd < 560 && (z < RUNWAY.z0 - 200 || z > RUNWAY.z1 + 200)) {
    const target = z < RUNWAY.z0
      ? Math.max(2, RUNWAY.elev - (RUNWAY.z0 - z) * 0.006)
      : RUNWAY.elev + (z - RUNWAY.z1) * 0.03;
    const t = Math.max(0, (cd - 210) / 350);
    h = target + (h - target) * t * t;
  }
  // Sinta Gorge: raise red-rock rims either side, then carve the river floor between
  // them, so the canyon reads as walls from the cockpit, not a shallow ditch.
  const gd = gorgeDistance(x, z);
  if (gd < 720 && h > 6 && z > 620 && z < 3300) {
    h += 118 * Math.exp(-Math.pow((gd - 285) / 205, 2));
  }
  if (gd < 430 && h > 16) {
    const t = Math.max(0, (gd - 95) / 335);
    const floor = 17 + Math.max(0, z - 760) * 0.012;
    h = floor + (h - floor) * Math.pow(t, 1.7);
  }
  return h;
}

/** Distance to the Sinta Gorge centreline (kept in step with CANYON in weather.js). */
export function gorgeDistance(x, z) {
  const path = [[-240, 780], [-90, 1360], [-230, 1960], [40, 2560], [290, 3120]];
  let best = 1e9;
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, az] = path[i], [bx, bz] = path[i + 1];
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - (ax + dx * t), z - (az + dz * t)));
  }
  return best;
}

export function onRunway(x, z, margin = 0) {
  return Math.abs(x - RUNWAY.x) <= RUNWAY.halfWidth + margin
    && z >= RUNWAY.z0 - margin && z <= RUNWAY.z1 + margin;
}

/** Deterministic 0..1 hash for patchwork fields and scatter — same world every load. */
export function hash2(a, b) {
  let n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

const FIELD_GREENS = ['#6f9e42', '#82b04c', '#5d8f3a', '#97ba55', '#c2a94e', '#779c46', '#a9b95a'];

/** Colour of one ground cell, by height and use: sea, sand, rice-paddy patchwork, forest, rock. */
export function groundColour(x, z, h, shade) {
  let c;
  if (h < -26) c = hash2(Math.floor(x / 300), Math.floor(z / 300)) > 0.5 ? '#155e7d' : '#125473';
  else if (h < -6) c = '#1a6d8c';                     // open sea
  else if (h < 1.5) c = '#2f96b0';                    // turquoise shallows round the shore
  else if (h < 7) c = '#ecd29c';                      // sand
  else if (gorgeDistance(x, z) < 460 && h < 270) {    // Sinta Gorge strata walls
    const band = Math.floor(h / 26) % 4;
    c = ['#a85a38', '#c07a45', '#8f4a30', '#cf9455'][band];
    if (gorgeDistance(x, z) < 42) c = '#1f7d99';      // the river on the canyon floor
  }
  else if (h < 95) {                                  // paddy / field patchwork near the coast
    const cell = hash2(Math.floor(x / 190), Math.floor(z / 190));
    c = FIELD_GREENS[Math.floor(cell * FIELD_GREENS.length) % FIELD_GREENS.length];
    if (hash2(Math.floor(x / 80), Math.floor(z / 80)) > 0.84) c = '#416f30'; // hedgerows
  } else if (h < 240) c = hash2(Math.floor(x / 240), Math.floor(z / 240)) > 0.45 ? '#3f6d34' : '#4a7a3c';
  else if (h < 400) c = hash2(Math.floor(x / 200), Math.floor(z / 200)) > 0.5 ? '#5f7350' : '#687a55';
  else if (h < 540) c = '#7d7466';                    // bare rock near the peaks
  else c = '#e8e2d4';                                 // snowcap on the high northern island
  return shadeColour(c, shade * (0.92 + hash2(Math.floor(x / 120), Math.floor(z / 120)) * 0.16));
}

function shadeColour(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) * f);
  const g = Math.min(255, ((n >> 8) & 255) * f);
  const b = Math.min(255, (n & 255) * f);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

/** The little harbour town east of the runway: fixed plots, heights and roof colours. */
export const TOWN = (() => {
  const houses = [];
  for (let i = 0; i < 58; i++) {
    const gx = 400 + (i % 8) * 88 + hash2(i, 7) * 34;
    const gz = -460 + Math.floor(i / 8) * 138 + hash2(i, 13) * 48;
    houses.push({ x: gx, z: gz, w: 30 + hash2(i, 3) * 22, d: 27 + hash2(i, 5) * 18,
      h: 13 + hash2(i, 11) * 22, roof: ['#a84a34', '#8f4230', '#b55a3c', '#6f5040'][i % 4],
      wall: ['#e6d3ac', '#dcc096', '#cdb28a', '#efe2c4', '#d9b48c'][i % 5] });
  }
  return houses;
})();

/** Scattered palms and pines; the renderer culls by distance, physics ignores them. */
export const TREES = (() => {
  const trees = [];
  for (let i = 0; i < 950; i++) {
    const x = (hash2(i, 21) - 0.5) * 13000;
    const z = (hash2(i, 23) - 0.5) * 13000;
    const h = groundHeight(x, z);
    if (h > 9 && h < 300 && !onRunway(x, z, 130)) {
      trees.push({ x, z, h, s: 16 + hash2(i, 29) * 18, palm: h < 60 });
    }
  }
  return trees;
})();

/** Clouds drifting at fixed spots; drawn as soft billboards, never collided with. */
export const CLOUDS = (() => {
  const clouds = [];
  for (let i = 0; i < 66; i++) {
    clouds.push({
      x: (hash2(i, 31) - 0.5) * 15000,
      z: (hash2(i, 37) - 0.5) * 15000,
      y: 780 + hash2(i, 41) * 500,
      s: 210 + hash2(i, 43) * 330,
    });
  }
  return clouds;
})();

/** Sailboats working the straits between islands; hulls and sails drawn by the renderer. */
export const BOATS = [
  { x: -1750, z: -1350, heading: 0.7 }, { x: -2650, z: -650, heading: 2.4 },
  { x: 1850, z: -1250, heading: -0.5 }, { x: 1500, z: -2300, heading: 1.9 },
  { x: 3800, z: 900, heading: 3.0 }, { x: 4200, z: -300, heading: 0.2 },
  { x: -1600, z: -1600, heading: 1.2 }, { x: 3650, z: -700, heading: -1.4 },
];

/** The striped lighthouse on the point south-west of the field, and the harbour pier. */
export const LIGHTHOUSE = { x: -720, z: -1080 };
export const PIER = { x0: 1240, z0: -150, x1: 1780, z1: -30 };

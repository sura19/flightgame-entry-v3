// render-world.js — everything outside the aircraft: golden-hour sky and sun, the low-poly
// archipelago mesh (sea, sand, paddy patchwork, forest, rock, snowcap), harbour town with
// lit windows, lighthouse, pier and sailboats, trees, clouds, birds, the runway with
// approach lights, hangars and PAPI, the glowing ring course, the mail bullseye with its
// flags, and the plane's own shadow. One job: project the 3D world onto the canvas,
// far to near, with golden haze layering the distance. v2 flies the camera lower and
// closer behind the plane so terrain, coast and sea read with real depth.

import { groundHeight, groundColour, hash2, RUNWAY, MAIL_TARGET, TOWN, TREES, CLOUDS,
  BOATS, LIGHTHOUSE, PIER } from './terrain.js';
import { RINGS, GATE_COURSES } from './missions.js';
import { THERMALS, STORM } from './weather.js';

/** Camera basis for chase or cockpit view; project(x,y,z) -> screen point or null if behind. */
export function makeCamera(f, mode, W, H) {
  const camPitch = mode === 'cockpit' ? f.pitch : f.pitch * 0.5 - 0.018;
  const camRoll = f.roll * (mode === 'cockpit' ? 0.85 : 0.45);
  const sh = Math.sin(f.heading), ch = Math.cos(f.heading);
  const back = mode === 'cockpit' ? 0 : 58;
  const cam = {
    x: f.x - sh * back,
    y: f.y + (mode === 'cockpit' ? 2.2 : 8.5),
    z: f.z - ch * back,
  };
  const fwd = { x: sh * Math.cos(camPitch), y: Math.sin(camPitch), z: ch * Math.cos(camPitch) };
  let right = { x: ch, y: 0, z: -sh };
  let up = cross(fwd, right);
  const cr = Math.cos(camRoll), sr = Math.sin(camRoll);
  const r2 = { x: right.x * cr - up.x * sr, y: right.y * cr - up.y * sr, z: right.z * cr - up.z * sr };
  const u2 = { x: right.x * sr + up.x * cr, y: right.y * sr + up.y * cr, z: right.z * sr + up.z * cr };
  right = r2; up = u2;
  const focal = H * 1.04;
  return {
    cam, fwd,
    project(x, y, z) {
      const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
      const cz = dx * fwd.x + dy * fwd.y + dz * fwd.z;
      if (cz < 9) return null;
      const cx = dx * right.x + dy * right.y + dz * right.z;
      const cy = dx * up.x + dy * up.y + dz * up.z;
      return { x: W / 2 + (cx / cz) * focal, y: H / 2 - (cy / cz) * focal, z: cz, s: focal / cz };
    },
  };
}

function cross(a, b) {
  return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
}

export function drawWorld(ctx, W, H, f, mission, camera, now) {
  drawSky(ctx, W, H, camera, now);
  drawGround(ctx, W, H, f, camera);
  drawRiverAndRoad(ctx, camera);
  drawTownAndTrees(ctx, W, camera);
  drawHarbour(ctx, camera, now);
  drawRunway(ctx, camera, f, now);
  drawMailTarget(ctx, camera, mission, now);
  if (mission.index === 0 || mission.index === -1) drawRings(ctx, camera, mission, now);
  drawGateCourse(ctx, camera, mission, now);
  drawClouds(ctx, camera);
  drawWeather(ctx, W, H, camera, f, now);
  drawShadow(ctx, camera, f);
  if (mission.parcel === 'falling' && mission.parcelPos) drawParcel(ctx, camera, mission.parcelPos);
}

function drawSky(ctx, W, H, camera, now) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#16355e');
  g.addColorStop(0.30, '#3f74a8');
  g.addColorStop(0.48, '#8fb8cf');
  g.addColorStop(0.575, '#f0a868');
  g.addColorStop(0.625, '#ffd9a0');
  g.addColorStop(0.645, '#f9dcab');
  g.addColorStop(0.67, '#4d8aa3');
  g.addColorStop(1, '#1a5f7d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Low sun to the north-west: warm disc, halo, and thin cloud bands catching the light.
  const sun = camera.project(camera.cam.x - 5200, camera.cam.y + 1250, camera.cam.z + 7600);
  if (sun) {
    const halo = ctx.createRadialGradient(sun.x, sun.y, 8, sun.x, sun.y, H * 0.46);
    halo.addColorStop(0, 'rgba(255,238,196,0.95)');
    halo.addColorStop(0.12, 'rgba(255,205,130,0.55)');
    halo.addColorStop(1, 'rgba(255,190,110,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff3d0';
    ctx.beginPath(); ctx.arc(sun.x, sun.y, H * 0.037, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(249,214,164,0.5)';
    for (let i = 0; i < 5; i++) {
      const by = sun.y + (i - 1.6) * H * 0.055;
      ctx.beginPath();
      ctx.ellipse(sun.x + (i % 2 ? -1 : 1) * W * 0.10, by, W * (0.16 + i * 0.03), H * 0.012, 0, 0, 7);
      ctx.fill();
    }
  }
  drawBirds(ctx, camera, now);
}

/** A skein of seabirds crossing the strait — the sky is lived in, not empty. */
function drawBirds(ctx, camera, now) {
  const t = (now * 14) % 5200;
  const bx = -2600 + t, bz = 1500 - t * 0.35, by = 520 + Math.sin(now * 0.4) * 26;
  ctx.strokeStyle = 'rgba(38,48,58,0.75)';
  ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const side = i === 0 ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2);
    const p = camera.project(bx - Math.abs(side) * 46, by + Math.abs(side) * 7, bz + side * 52);
    if (!p || p.z > 6500) continue;
    const w = Math.max(3, p.s * 15);
    const flap = Math.sin(now * 7 + i * 1.3) * w * 0.42;
    ctx.lineWidth = Math.max(1.2, p.s * 2.4);
    ctx.beginPath();
    ctx.moveTo(p.x - w, p.y - flap);
    ctx.quadraticCurveTo(p.x - w * 0.4, p.y + w * 0.22, p.x, p.y);
    ctx.quadraticCurveTo(p.x + w * 0.4, p.y + w * 0.22, p.x + w, p.y - flap);
    ctx.stroke();
  }
}

// Height grid cache: the mesh only re-samples when its centre crosses a cell, so a
// steady flight reuses the same grid instead of re-asking the terrain every frame.
let gridCache = { cx: NaN, cz: NaN, heights: null };

function drawGround(ctx, W, H, f, camera) {
  const step = 120, half = 4560;
  const cx = Math.round((f.x + Math.sin(f.heading) * 2000) / step) * step;
  const cz = Math.round((f.z + Math.cos(f.heading) * 2000) / step) * step;
  const n = Math.floor((half * 2) / step) + 1;
  if (gridCache.cx !== cx || gridCache.cz !== cz || !gridCache.heights) {
    const heights = new Float32Array(n * n);
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        heights[j * n + i] = groundHeight(cx - half + i * step, cz - half + j * step);
      }
    }
    gridCache = { cx, cz, heights };
  }
  const heights = gridCache.heights;
  const quads = [];
  for (let j = 0; j < n - 1; j++) {
    for (let i = 0; i < n - 1; i++) {
      const x = cx - half + i * step, z = cz - half + j * step;
      const h00 = heights[j * n + i], h10 = heights[j * n + i + 1];
      const h01 = heights[(j + 1) * n + i], h11 = heights[(j + 1) * n + i + 1];
      const midH = (h00 + h10 + h01 + h11) / 4;
      const c = camera.project(x + step / 2, Math.max(midH, 0), z + step / 2);
      if (!c || c.x < -W * 0.7 || c.x > W * 1.7 || c.y < -H * 0.7 || c.y > H * 1.9) continue;
      quads.push({ x, z, h00, h10, h01, h11, midH, depth: c.z });
    }
  }
  quads.sort((a, b) => b.depth - a.depth);
  for (const q of quads) {
    const pts = [
      camera.project(q.x, Math.max(q.h00, 0), q.z),
      camera.project(q.x + step, Math.max(q.h10, 0), q.z),
      camera.project(q.x + step, Math.max(q.h11, 0), q.z + step),
      camera.project(q.x, Math.max(q.h01, 0), q.z + step),
    ];
    if (pts.some((p) => !p)) continue;
    // Slope shading: faces tilted toward the north-west sun read brighter, away darker.
    const shade = Math.max(0.72, Math.min(1.26, 1 + ((q.h01 + q.h11 - q.h00 - q.h10) / step) * 0.62
      - ((q.h10 + q.h11 - q.h00 - q.h01) / step) * 0.34));
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let k = 1; k < 4; k++) ctx.lineTo(pts[k].x, pts[k].y);
    ctx.closePath();
    ctx.fillStyle = groundColour(q.x + step / 2, q.z + step / 2, q.midH, shade);
    ctx.fill();
    // Sun glitter: a few sea facets catch the light and sparkle.
    if (q.midH < -3 && q.depth < 4200
        && hash2(Math.floor(q.x / step), Math.floor(q.z / step)) > 0.90) {
      ctx.fillStyle = 'rgba(255,226,170,0.28)';
      ctx.fill();
    }
    if (q.depth > 2100) {  // golden haze layers the far islands into the sky
      ctx.fillStyle = `rgba(248,208,158,${Math.min(0.62, (q.depth - 2100) / 6200)})`;
      ctx.fill();
    }
  }
}

/** A river winding down the home island and the coast road to town — landmarks to navigate by. */
function drawRiverAndRoad(ctx, camera) {
  const ribbon = (points, width, colour) => {
    for (let i = 0; i < points.length - 1; i++) {
      const [x1, z1] = points[i], [x2, z2] = points[i + 1];
      const dx = x2 - x1, dz = z2 - z1;
      const len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len * width / 2, nz = dx / len * width / 2;
      const y = (x, z) => Math.max(groundHeight(x, z), 0) + 1.6;
      poly(ctx, [
        camera.project(x1 + nx, y(x1, z1), z1 + nz), camera.project(x1 - nx, y(x1, z1), z1 - nz),
        camera.project(x2 - nx, y(x2, z2), z2 - nz), camera.project(x2 + nx, y(x2, z2), z2 + nz),
      ], colour);
    }
  };
  ribbon([[-230, 1960], [-90, 1360], [-240, 780], [-420, 120], [-640, -520], [-900, -1250]], 26, '#1f7d99');
  ribbon([[60, -60], [330, 10], [620, 60], [950, 10], [1240, -120]], 16, '#cbb086');
}

function drawTownAndTrees(ctx, W, camera) {
  for (const t of TREES) {
    const base = camera.project(t.x, t.h, t.z);
    if (!base || base.z > 3000 || base.x < -70 || base.x > W + 70) continue;
    const s = t.s * base.s;
    if (s < 3) continue;
    if (t.palm) {
      ctx.strokeStyle = '#6d5138';
      ctx.lineWidth = Math.max(1.2, s * 0.08);
      ctx.beginPath();
      ctx.moveTo(base.x, base.y);
      ctx.quadraticCurveTo(base.x + s * 0.1, base.y - s * 0.5, base.x + s * 0.2, base.y - s * 0.82);
      ctx.stroke();
      ctx.strokeStyle = '#3f7d3a';
      ctx.lineWidth = Math.max(1.2, s * 0.07);
      for (let k = 0; k < 6; k++) {
        const a = Math.PI * (0.05 + k * 0.19);
        ctx.beginPath();
        ctx.moveTo(base.x + s * 0.2, base.y - s * 0.82);
        ctx.quadraticCurveTo(base.x + s * 0.2 + Math.cos(a) * s * 0.42,
          base.y - s * 0.82 - Math.sin(a) * s * 0.36,
          base.x + s * 0.2 + Math.cos(a) * s * 0.68, base.y - s * 0.82 - Math.sin(a) * s * 0.1);
        ctx.stroke();
      }
    } else {
      ctx.strokeStyle = '#5d4630';
      ctx.lineWidth = Math.max(1.2, s * 0.09);
      ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(base.x, base.y - s * 0.42); ctx.stroke();
      // Canopy: three shaded lobes, sunlit on top, so trees read round, not triangular.
      for (const [dx, dy, r, c] of [[-0.24, -0.62, 0.34, '#2f5c33'], [0.24, -0.62, 0.34, '#35663a'],
          [0, -0.92, 0.42, '#41753f'], [-0.1, -1.02, 0.26, '#4f8a48']]) {
        ctx.fillStyle = c;
        ctx.beginPath(); ctx.arc(base.x + dx * s, base.y + dy * s, r * s, 0, 7); ctx.fill();
      }
    }
  }
  // Houses on their harbour shelf: shaded walls, lit windows, pitched two-tone roofs.
  const sorted = [...TOWN].sort((a, b) =>
    Math.hypot(b.x - camera.cam.x, b.z - camera.cam.z) - Math.hypot(a.x - camera.cam.x, a.z - camera.cam.z));
  for (const b of sorted) {
    const corners = [[-b.w / 2, -b.d / 2], [b.w / 2, -b.d / 2], [b.w / 2, b.d / 2], [-b.w / 2, b.d / 2]];
    const g = Math.min(...corners.map(([dx, dz]) => groundHeight(b.x + dx, b.z + dz))) - 4;
    const top = corners.map(([dx, dz]) => camera.project(b.x + dx, g + b.h, b.z + dz));
    const bot = corners.map(([dx, dz]) => camera.project(b.x + dx, g, b.z + dz));
    const ridgeA = camera.project(b.x - b.w * 0.34, g + b.h * 1.42, b.z);
    const ridgeB = camera.project(b.x + b.w * 0.34, g + b.h * 1.42, b.z);
    if (top.some((p) => !p) || bot.some((p) => !p) || !ridgeA || !ridgeB || top[0].z > 4600) continue;
    const faceShade = [0.82, 0.66, 1.0, 0.74];   // south face brightest at golden hour
    for (let k = 0; k < 4; k++) {
      const k2 = (k + 1) % 4;
      ctx.fillStyle = shadeHex(b.wall, faceShade[k]);
      ctx.beginPath();
      ctx.moveTo(bot[k].x, bot[k].y); ctx.lineTo(bot[k2].x, bot[k2].y);
      ctx.lineTo(top[k2].x, top[k2].y); ctx.lineTo(top[k].x, top[k].y);
      ctx.closePath(); ctx.fill();
      if (top[0].z < 1900 && (k === 0 || k === 2)) drawWindows(ctx, bot[k], bot[k2], top[k], top[k2]);
    }
    // Pitched roof: two slopes meeting at a ridge line, eaves overhanging the walls.
    poly(ctx, [top[3], top[2], ridgeB, ridgeA], shadeHex(b.roof, 1.08));
    poly(ctx, [top[1], top[0], ridgeA, ridgeB], shadeHex(b.roof, 0.78));
    poly(ctx, [top[0], top[3], ridgeA], shadeHex(b.wall, 0.92));
    poly(ctx, [top[2], top[1], ridgeB], shadeHex(b.wall, 0.8));
  }
  drawChurch(ctx, camera);
}

/** Warm windows on the two faces a pilot actually sees. */
function drawWindows(ctx, b0, b1, t0, t1) {
  ctx.fillStyle = 'rgba(255,205,120,0.92)';
  for (const u of [0.28, 0.55, 0.8]) {
    for (const v of [0.34, 0.62]) {
      const x = (b0.x + (b1.x - b0.x) * u) * (1 - v) + (t0.x + (t1.x - t0.x) * u) * v;
      const y = (b0.y + (b1.y - b0.y) * u) * (1 - v) + (t0.y + (t1.y - t0.y) * u) * v;
      const w = Math.max(1.6, Math.abs(b1.x - b0.x) * 0.07);
      ctx.fillRect(x - w / 2, y - w * 0.7, w, w * 1.4);
    }
  }
}

/** The little white church whose tower marks the town from the air. */
function drawChurch(ctx, camera) {
  const x = 760, z = 300, g = groundHeight(x, z) - 3;
  const tower = [[-13, -13], [13, -13], [13, 13], [-13, 13]];
  const top = tower.map(([dx, dz]) => camera.project(x + dx, g + 52, z + dz));
  const bot = tower.map(([dx, dz]) => camera.project(x + dx, g, z + dz));
  const spire = camera.project(x, g + 88, z);
  if (top.some((p) => !p) || bot.some((p) => !p) || !spire || top[0].z > 4600) return;
  for (let k = 0; k < 4; k++) {
    const k2 = (k + 1) % 4;
    poly(ctx, [bot[k], bot[k2], top[k2], top[k]], ['#e8dcc0', '#cdbb96', '#f4ecd6', '#dcc9a4'][k]);
    poly(ctx, [top[k], top[k2], spire], '#5d6d7a');
  }
}

/** Lighthouse, pier and sailboats: the coast is a working harbour, not a backdrop. */
function drawHarbour(ctx, camera, now) {
  const { x, z } = LIGHTHOUSE;
  const g = groundHeight(x, z) - 2;
  const bands = ['#c93b2e', '#f4ecd6', '#c93b2e', '#f4ecd6', '#c93b2e'];
  for (let i = 0; i < bands.length; i++) {
    const y0 = g + i * 15, y1 = y0 + 15, r0 = 13 - i * 1.1, r1 = 13 - (i + 1) * 1.1;
    poly(ctx, [camera.project(x - r0, y0, z), camera.project(x + r0, y0, z),
      camera.project(x + r1, y1, z), camera.project(x - r1, y1, z)], bands[i]);
  }
  const lamp = camera.project(x, g + 80, z);
  const cap = camera.project(x, g + 92, z);
  if (lamp && cap) {
    ctx.fillStyle = '#2c2c30';
    ctx.beginPath();
    ctx.moveTo(lamp.x - 9 * lamp.s, lamp.y);
    ctx.lineTo(lamp.x + 9 * lamp.s, lamp.y);
    ctx.lineTo(cap.x, cap.y);
    ctx.closePath(); ctx.fill();
    const pulse = 0.55 + 0.45 * Math.sin(now * 1.7);
    ctx.fillStyle = `rgba(255,224,150,${0.75 * pulse})`;
    ctx.shadowColor = '#ffd98a'; ctx.shadowBlur = 26;
    ctx.beginPath(); ctx.arc(lamp.x, lamp.y + 4 * lamp.s, Math.max(2.4, lamp.s * 5), 0, 7); ctx.fill();
    ctx.shadowBlur = 0;
  }
  // Pier reaching into the strait, boats moored along it.
  const p0 = camera.project(PIER.x0, 4, PIER.z0), p1 = camera.project(PIER.x1, 4, PIER.z1);
  if (p0 && p1) {
    ctx.strokeStyle = '#8a6b4a';
    ctx.lineWidth = Math.max(1.6, p0.s * 9);
    ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
  }
  for (const boat of BOATS) drawSailboat(ctx, camera, boat, now);
}

function drawSailboat(ctx, camera, boat, now) {
  const bob = Math.sin(now * 0.9 + boat.x * 0.01) * 0.8;
  const base = camera.project(boat.x, 1 + bob, boat.z);
  if (!base || base.z > 6200) return;
  const s = base.s;
  const hx = Math.sin(boat.heading), hz = Math.cos(boat.heading);
  const bow = camera.project(boat.x + hx * 26, 3 + bob, boat.z + hz * 26);
  const stern = camera.project(boat.x - hx * 26, 3 + bob, boat.z - hz * 26);
  const mast = camera.project(boat.x, 52 + bob, boat.z);
  if (!bow || !stern || !mast) return;
  ctx.strokeStyle = '#5d4630';
  ctx.lineWidth = Math.max(1.4, s * 5);
  ctx.beginPath(); ctx.moveTo(stern.x, stern.y); ctx.lineTo(bow.x, bow.y); ctx.stroke();
  ctx.lineWidth = Math.max(1, s * 2.2);
  ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(mast.x, mast.y); ctx.stroke();
  // Two white sails catching the evening light.
  poly(ctx, [mast, bow, base], 'rgba(250,244,228,0.95)');
  poly(ctx, [mast, base, stern], 'rgba(238,226,202,0.9)');
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.ellipse(base.x, base.y + 3 * s, 30 * s, 5 * s, 0, 0, 7); ctx.fill();
}

function poly(ctx, pts, fill) {
  if (pts.some((p) => !p)) return false;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k].x, pts[k].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  return true;
}

function shadeHex(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) * f);
  const g = Math.min(255, ((n >> 8) & 255) * f);
  const b = Math.min(255, (n & 255) * f);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

function drawRunway(ctx, camera, f, now) {
  const { x, z0, z1, halfWidth, elev } = RUNWAY;
  const y = elev + 0.6;
  // Lead-in approach lights reaching out over the coast toward short final.
  for (let i = 1; i <= 7; i++) {
    const p = camera.project(x, y + 2.2, z0 - i * 92);
    if (!p) continue;
    const flash = (now * 2 + i * 0.35) % 2.4 < 0.5;
    ctx.fillStyle = flash ? '#ffffff' : 'rgba(255,240,210,0.75)';
    ctx.shadowColor = '#ffe9b8'; ctx.shadowBlur = flash ? 16 : 6;
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.6, p.s * 2.6), 0, 7); ctx.fill();
    ctx.shadowBlur = 0;
  }
  // Asphalt in segments so perspective and the far end read correctly.
  for (let z = z0; z < z1; z += 92) {
    poly(ctx, [
      camera.project(x - halfWidth, y, z), camera.project(x + halfWidth, y, z),
      camera.project(x + halfWidth, y, z + 92), camera.project(x - halfWidth, y, z + 92),
    ], '#3a3f46');
  }
  // Blast-pad chevrons before the threshold.
  for (let i = 0; i < 3; i++) {
    poly(ctx, [
      camera.project(x - halfWidth + 4, y + 0.15, z0 - 26 - i * 30),
      camera.project(x, y + 0.15, z0 - 52 - i * 30),
      camera.project(x + halfWidth - 4, y + 0.15, z0 - 26 - i * 30),
      camera.project(x, y + 0.15, z0 - 40 - i * 30),
    ], 'rgba(244,209,120,0.8)');
  }
  // Apron, two arched hangars and fuel drums by the town side.
  poly(ctx, [
    camera.project(x + halfWidth, y, -170), camera.project(x + 210, y, -170),
    camera.project(x + 210, y, 200), camera.project(x + halfWidth, y, 200),
  ], '#565b61');
  drawHangar(ctx, camera, x + 150, -60, y);
  drawHangar(ctx, camera, x + 150, 110, y);
  // Threshold stripes, touchdown-zone marks, centreline dashes and edge lines.
  for (let i = 0; i < 8; i++) {
    const sx = x - halfWidth + 6 + i * ((halfWidth * 2 - 12) / 8);
    poly(ctx, [
      camera.project(sx, y + 0.2, z0 + 14), camera.project(sx + 4.4, y + 0.2, z0 + 14),
      camera.project(sx + 4.4, y + 0.2, z0 + 74), camera.project(sx, y + 0.2, z0 + 74),
    ], '#f4f1e6');
  }
  for (const side of [-1, 1]) {
    for (const dz of [170, 240]) {
      poly(ctx, [
        camera.project(x + side * 11, y + 0.2, z0 + dz),
        camera.project(x + side * 17, y + 0.2, z0 + dz),
        camera.project(x + side * 17, y + 0.2, z0 + dz + 42),
        camera.project(x + side * 11, y + 0.2, z0 + dz + 42),
      ], '#f4f1e6');
    }
  }
  for (let z = z0 + 330; z < z1 - 40; z += 92) {
    poly(ctx, [
      camera.project(x - 1.6, y + 0.2, z), camera.project(x + 1.6, y + 0.2, z),
      camera.project(x + 1.6, y + 0.2, z + 46), camera.project(x - 1.6, y + 0.2, z + 46),
    ], '#f4f1e6');
  }
  for (const side of [-1, 1]) {
    const a = camera.project(x + side * (halfWidth - 2), y + 0.2, z0);
    const b = camera.project(x + side * (halfWidth - 2), y + 0.2, z1);
    if (a && b) {
      ctx.strokeStyle = 'rgba(244,241,230,0.85)';
      ctx.lineWidth = Math.max(1, a.s * 1.4);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    for (let z = z0; z <= z1; z += 115) {
      const p = camera.project(x + side * (halfWidth + 4), y + 1.6, z);
      if (!p) continue;
      ctx.fillStyle = '#ffb84d';
      ctx.shadowColor = '#ffb84d'; ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.4, p.s * 1.8), 0, 7); ctx.fill();
      ctx.shadowBlur = 0;
    }
  }
  // Runway number, readable on approach.
  const num = camera.project(x, y + 0.3, z0 + 118);
  if (num && num.z > 520 && num.z < 2800) {
    ctx.fillStyle = 'rgba(244,241,230,0.94)';
    ctx.font = `700 ${Math.min(40, Math.max(9, num.s * 34))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('36', num.x, num.y);
  }
  // PAPI: four lights beside the threshold, red/white by glidepath.
  const dist = Math.hypot(f.x - x, f.z - (z0 + 220));
  const glide = dist > 60 ? Math.atan2(f.y - elev, dist) * 180 / Math.PI : 3;
  const reds = glide < 2.2 ? 4 : glide < 2.8 ? 3 : glide < 3.4 ? 2 : glide < 4 ? 1 : 0;
  for (let i = 0; i < 4; i++) {
    const p = camera.project(x - halfWidth - 16 - i * 9, y + 2, z0 + 220);
    if (!p) continue;
    ctx.fillStyle = i < reds ? '#ff4444' : '#ffffff';
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2, p.s * 2.6), 0, 7); ctx.fill();
    ctx.shadowBlur = 0;
  }
  // Windsock: orange cone streaming in the sea breeze.
  const pole = camera.project(x + halfWidth + 42, y, z0 + 300);
  const top = camera.project(x + halfWidth + 42, y + 17, z0 + 300);
  const tip = camera.project(x + halfWidth + 42 + 15, y + 15, z0 + 306);
  if (pole && top && tip) {
    ctx.strokeStyle = '#e8e2d2'; ctx.lineWidth = Math.max(1, pole.s * 1.2);
    ctx.beginPath(); ctx.moveTo(pole.x, pole.y); ctx.lineTo(top.x, top.y); ctx.stroke();
    ctx.fillStyle = '#ff7a33';
    ctx.beginPath(); ctx.moveTo(top.x, top.y - 3); ctx.lineTo(tip.x, tip.y); ctx.lineTo(top.x, top.y + 3);
    ctx.closePath(); ctx.fill();
  }
}

/** Arched mail hangar with a red door, on the apron. */
function drawHangar(ctx, camera, x, z, y) {
  const w = 58, d = 74, h = 30;
  const front = [camera.project(x - w / 2, y, z - d / 2), camera.project(x + w / 2, y, z - d / 2)];
  const back = [camera.project(x - w / 2, y, z + d / 2), camera.project(x + w / 2, y, z + d / 2)];
  const ridgeF = camera.project(x, y + h, z - d / 2);
  const ridgeB = camera.project(x, y + h, z + d / 2);
  if ([...front, ...back, ridgeF, ridgeB].some((p) => !p) || front[0].z > 4200) return;
  poly(ctx, [front[0], back[0], ridgeB, ridgeF], '#7d8a8f');
  poly(ctx, [back[1], front[1], ridgeF, ridgeB], '#66757c');
  poly(ctx, [front[0], front[1], ridgeF], '#93a3a8');
  const door = [camera.project(x - w * 0.3, y, z - d / 2 - 0.4),
    camera.project(x + w * 0.3, y, z - d / 2 - 0.4),
    camera.project(x + w * 0.3, y + h * 0.72, z - d / 2 - 0.4),
    camera.project(x - w * 0.3, y + h * 0.72, z - d / 2 - 0.4)];
  poly(ctx, door, '#a83c2c');
}

function drawMailTarget(ctx, camera, mission, now) {
  const { x, z, radius } = MAIL_TARGET;
  const gy = groundHeight(x, z) + 0.8;
  for (let ring = 3; ring >= 0; ring--) {
    const r = radius * (ring + 1) / 4;
    const pts = [];
    for (let k = 0; k < 28; k++) {
      const a = k / 28 * Math.PI * 2;
      pts.push(camera.project(x + Math.cos(a) * r, gy, z + Math.sin(a) * r));
    }
    poly(ctx, pts, ring % 2 ? '#f4f1e6' : '#c93b2e');
  }
  // Festival flags round the meadow, fluttering in the sea breeze.
  for (let k = 0; k < 10; k++) {
    const a = k / 10 * Math.PI * 2;
    const fx = x + Math.cos(a) * (radius + 26), fz = z + Math.sin(a) * (radius + 26);
    const base = camera.project(fx, gy, fz);
    const top = camera.project(fx, gy + 24, fz);
    if (!base || !top || base.z > 3600) continue;
    ctx.strokeStyle = '#e8e2d2';
    ctx.lineWidth = Math.max(1, base.s * 1.6);
    ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(top.x, top.y); ctx.stroke();
    const wave = Math.sin(now * 5 + k * 1.7) * 3 * base.s;
    ctx.fillStyle = ['#c93b2e', '#ffc93c', '#2f96b0'][k % 3];
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(top.x + 17 * base.s, top.y + 4 * base.s + wave);
    ctx.lineTo(top.x, top.y + 9 * base.s);
    ctx.closePath(); ctx.fill();
  }
  // Beacon column so the meadow can be found from miles out.
  const base = camera.project(x, gy, z);
  const top = camera.project(x, gy + 330, z);
  if (base && top && mission.index === 1) {
    const grad = ctx.createLinearGradient(base.x, base.y, top.x, top.y);
    grad.addColorStop(0, 'rgba(255,190,70,0.42)');
    grad.addColorStop(1, 'rgba(255,190,70,0)');
    ctx.fillStyle = grad;
    const w = Math.max(3, base.s * 26);
    ctx.beginPath();
    ctx.moveTo(base.x - w, base.y); ctx.lineTo(base.x + w, base.y);
    ctx.lineTo(top.x + w * 0.25, top.y); ctx.lineTo(top.x - w * 0.25, top.y);
    ctx.closePath(); ctx.fill();
  }
  if (base && base.z < 2800 && mission.index === 1) {
    ctx.fillStyle = '#fff7e0';
    ctx.shadowColor = 'rgba(90,40,10,0.8)'; ctx.shadowBlur = 6;
    ctx.font = `800 ${Math.max(12, Math.min(32, base.s * 32))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('MAIL DROP', base.x, base.y - Math.max(16, base.s * 64));
    ctx.shadowBlur = 0;
  }
}

function drawRings(ctx, camera, mission, now) {
  for (let i = 0; i < RINGS.length; i++) {
    const [x, y, z, r] = RINGS[i];
    // Rings face the pilot flying the course: axis from where you come from to where you go.
    const prev = i === 0 ? [0, 300, 250] : RINGS[i - 1];
    const next = i === RINGS.length - 1 ? [0, 200, 0] : RINGS[i + 1];
    let axis = { x: next[0] - prev[0], y: next[1] - prev[1], z: next[2] - prev[2] };
    const al = Math.hypot(axis.x, axis.y, axis.z) || 1;
    axis = { x: axis.x / al, y: axis.y / al, z: axis.z / al };
    const u0 = Math.abs(axis.y) > 0.9 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 };
    let u = cross(axis, u0);
    const ul = Math.hypot(u.x, u.y, u.z) || 1;
    u = { x: u.x / ul, y: u.y / ul, z: u.z / ul };
    const v = cross(axis, u);
    const centre = camera.project(x, y, z);
    if (!centre || centre.z > 9000) continue;
    const isNext = mission.index === 0 && mission.ring === i;
    const passed = mission.index === 0 && i < mission.ring;
    const pulse = isNext ? 1 + Math.sin(now * 4) * 0.035 : 1;
    const ringPath = (scale) => {
      ctx.beginPath();
      let started = false;
      for (let k = 0; k <= 44; k++) {
        const a = k / 44 * Math.PI * 2;
        const p = camera.project(
          x + (u.x * Math.cos(a) + v.x * Math.sin(a)) * r * pulse * scale,
          y + (u.y * Math.cos(a) + v.y * Math.sin(a)) * r * pulse * scale,
          z + (u.z * Math.cos(a) + v.z * Math.sin(a)) * r * pulse * scale);
        if (!p) { started = false; continue; }
        if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y);
      }
    };
    if (isNext) {  // halo first, then the bright core the pilot aims through
      ringPath(1.0);
      ctx.strokeStyle = 'rgba(255,170,40,0.35)';
      ctx.lineWidth = Math.max(7, centre.s * 20);
      ctx.stroke();
    }
    ringPath(1.0);
    ctx.strokeStyle = passed ? 'rgba(90,220,140,0.45)'
      : isNext ? '#ffc93c' : 'rgba(110,220,255,0.6)';
    ctx.lineWidth = Math.max(2.5, centre.s * (isNext ? 8 : 4.5));
    ctx.shadowColor = isNext ? 'rgba(255,180,40,0.9)' : 'transparent';
    ctx.shadowBlur = isNext ? 22 : 0;
    ctx.stroke();
    ctx.shadowBlur = 0;
    if (isNext) {  // chevron diamonds marking the gate at the cardinal points
      ctx.fillStyle = '#ffe9a8';
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2 + Math.PI / 4;
        const p = camera.project(
          x + (u.x * Math.cos(a) + v.x * Math.sin(a)) * r * pulse,
          y + (u.y * Math.cos(a) + v.y * Math.sin(a)) * r * pulse,
          z + (u.z * Math.cos(a) + v.z * Math.sin(a)) * r * pulse);
        if (!p) continue;
        const d = Math.max(4, centre.s * 11);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - d); ctx.lineTo(p.x + d * 0.7, p.y);
        ctx.lineTo(p.x, p.y + d); ctx.lineTo(p.x - d * 0.7, p.y);
        ctx.closePath(); ctx.fill();
      }
    }
    if (centre.z < 5200) {
      ctx.fillStyle = isNext ? '#ffe9a8' : 'rgba(220,245,255,0.85)';
      ctx.shadowColor = 'rgba(40,30,10,0.7)'; ctx.shadowBlur = 5;
      ctx.font = `800 ${Math.max(13, Math.min(36, centre.s * 48))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), centre.x, centre.y - r * centre.s - 12);
      ctx.shadowBlur = 0;
    }
  }
}

function drawClouds(ctx, camera) {
  const sorted = CLOUDS.map((c) => ({ c, p: camera.project(c.x, c.y, c.z) }))
    .filter((o) => o.p && o.p.z < 11000)
    .sort((a, b) => b.p.z - a.p.z);
  for (const { c, p } of sorted) {
    const w = Math.min(c.s * p.s, 430);
    if (w < 16 || p.z < 750) continue;   // never let a near cloud swallow the HUD
    // Warm shadowed belly first, then sunlit lobes on top: clouds with volume.
    ctx.fillStyle = 'rgba(214,150,118,0.42)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + w * 0.13, w * 0.48, w * 0.13, 0, 0, 7);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,246,230,0.88)';
    for (const [dx, dy, rx, ry] of [[0, 0, 0.44, 0.21], [-0.32, 0.07, 0.31, 0.16],
        [0.34, 0.06, 0.33, 0.17], [0.03, -0.15, 0.30, 0.20], [-0.16, -0.10, 0.24, 0.15],
        [0.2, -0.09, 0.22, 0.14]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + dx * w, p.y + dy * w, rx * w, ry * w, 0, 0, 7);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,224,178,0.5)';
    ctx.beginPath();
    ctx.ellipse(p.x - w * 0.08, p.y - w * 0.16, w * 0.3, w * 0.09, -0.12, 0, 7);
    ctx.fill();
  }
}

function drawShadow(ctx, camera, f) {
  const g = Math.max(groundHeight(f.x, f.z), 0);
  const p = camera.project(f.x + 16, g + 1.2, f.z + 7);
  if (!p) return;
  const agl = f.y - g;
  const r = Math.max(4, p.s * 18) * (1 + agl / 1000);
  ctx.fillStyle = `rgba(18,32,28,${Math.max(0.05, 0.36 - agl / 1500)})`;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, r, r * 0.3, 0, 0, 7);
  ctx.fill();
  // Wing bar across the blob so the shadow reads as an aircraft, not a puddle.
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(-f.roll * 0.4);
  ctx.fillRect(-r * 1.25, -r * 0.09, r * 2.5, r * 0.18);
  ctx.restore();
}

function drawParcel(ctx, camera, pos) {
  const p = camera.project(pos.x, pos.y, pos.z);
  if (!p) return;
  const s = Math.max(6, p.s * 8);
  // Canopy with gores, shroud lines, taped parcel swinging beneath.
  ctx.fillStyle = '#c93b2e';
  ctx.beginPath(); ctx.arc(p.x, p.y - s * 1.5, s * 1.45, Math.PI, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f4ecd6';
  ctx.beginPath(); ctx.arc(p.x, p.y - s * 1.5, s * 0.95, Math.PI, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c93b2e';
  ctx.beginPath(); ctx.arc(p.x, p.y - s * 1.5, s * 0.45, Math.PI, 0); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,247,224,0.95)';
  ctx.lineWidth = Math.max(1, s * 0.13);
  ctx.beginPath();
  ctx.moveTo(p.x - s * 1.45, p.y - s * 1.5); ctx.lineTo(p.x, p.y);
  ctx.moveTo(p.x + s * 1.45, p.y - s * 1.5); ctx.lineTo(p.x, p.y);
  ctx.moveTo(p.x, p.y - s * 2.9); ctx.lineTo(p.x, p.y);
  ctx.stroke();
  ctx.fillStyle = '#b5523c';
  ctx.fillRect(p.x - s * 0.6, p.y, s * 1.2, s * 0.92);
  ctx.fillStyle = '#f4e3bb';
  ctx.fillRect(p.x - s * 0.6, p.y + s * 0.36, s * 1.2, s * 0.2);
  ctx.fillRect(p.x - s * 0.1, p.y, s * 0.2, s * 0.92);
}

/** Gate courses for sorties 4-6, drawn like the rings but coloured by their sky:
 *  thermal gates warm gold, gorge gates ember red, storm beacons electric cyan. */
function drawGateCourse(ctx, camera, mission, now) {
  const course = GATE_COURSES[mission.index];
  if (!course) return;
  const colours = { 3: '#ffb84d', 4: '#ff7a45', 5: '#59e3ff' };
  course.forEach(([x, y, z, r], i) => {
    if (i > mission.ring + 1) return;   // next gate + the one after: depth without clutter
    const centre = camera.project(x, y, z);
    if (!centre || centre.z > 9000) return;
    const isNext = i === mission.ring, passed = i < mission.ring;
    const rr = Math.min(r * 0.22, 62) * centre.s * (isNext ? 1 + Math.sin(now * 4) * 0.03 : 1);
    if (isNext) {
      ctx.strokeStyle = 'rgba(255,190,80,0.32)';
      ctx.lineWidth = Math.max(8, centre.s * 22);
      ctx.beginPath(); ctx.arc(centre.x, centre.y, rr, 0, 7); ctx.stroke();
    }
    ctx.strokeStyle = passed ? 'rgba(90,220,140,0.5)' : isNext ? colours[mission.index] : 'rgba(220,240,255,0.55)';
    ctx.lineWidth = Math.max(2.5, centre.s * (isNext ? 8 : 4.5));
    ctx.shadowColor = isNext ? colours[mission.index] : 'transparent';
    ctx.shadowBlur = isNext ? 20 : 0;
    ctx.beginPath(); ctx.arc(centre.x, centre.y, rr, 0, 7); ctx.stroke();
    ctx.shadowBlur = 0;
    if (centre.z < 5200) {
      ctx.fillStyle = '#fff7e0';
      ctx.shadowColor = 'rgba(40,30,10,0.75)'; ctx.shadowBlur = 5;
      ctx.font = `800 ${Math.max(13, Math.min(34, centre.s * 44))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), centre.x, centre.y - rr - 10);
      ctx.shadowBlur = 0;
    }
  });
}

/** The living sky made visible: spiralling thermal columns capped with cumulus,
 *  the storm cell with its rain shaft and occasional lightning, and rain streaks
 *  across the view when the pilot is inside the shaft. */
function drawWeather(ctx, W, H, camera, f, now) {
  for (const t of THERMALS) {
    const base = camera.project(t.x, Math.max(groundHeight(t.x, t.z), 0), t.z);
    const top = camera.project(t.x, t.top, t.z);
    if (!base || !top || base.z > 9500) continue;
    // Translucent warm column so the lift can be found and centred from afar.
    const wBase = Math.max(6, t.r * 0.62 * base.s), wTop = Math.max(4, t.r * 0.4 * top.s);
    const grad = ctx.createLinearGradient(base.x, base.y, top.x, top.y);
    grad.addColorStop(0, 'rgba(255,196,92,0.20)');
    grad.addColorStop(1, 'rgba(255,226,170,0.03)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(base.x - wBase, base.y); ctx.lineTo(base.x + wBase, base.y);
    ctx.lineTo(top.x + wTop, top.y); ctx.lineTo(top.x - wTop, top.y);
    ctx.closePath(); ctx.fill();
    // Rising motes spiralling up the column — the air itself, climbing.
    ctx.fillStyle = 'rgba(255,232,180,0.85)';
    for (let k = 0; k < 26; k++) {
      const ph = (now * 0.055 + k / 26) % 1;
      const a = ph * 9.4 + k * 2.4, rad = t.r * (0.18 + ph * 0.5);
      const p = camera.project(t.x + Math.cos(a) * rad,
        60 + ph * (t.top - 140), t.z + Math.sin(a) * rad);
      if (!p) continue;
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.4, p.s * 4.2), 0, 7); ctx.fill();
    }
    // Cumulus cap where the thermal tops out.
    const cw = Math.min(t.r * 1.5 * top.s, 380);
    if (cw > 18) {
      ctx.fillStyle = 'rgba(255,248,232,0.92)';
      for (const [dx, dy, rx, ry] of [[0, 0, 0.46, 0.20], [-0.34, 0.08, 0.30, 0.15], [0.36, 0.07, 0.32, 0.16], [0.02, -0.16, 0.30, 0.19]]) {
        ctx.beginPath(); ctx.ellipse(top.x + dx * cw, top.y + dy * cw, rx * cw, ry * cw, 0, 0, 7); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,205,140,0.55)';
      ctx.beginPath(); ctx.ellipse(top.x, top.y + cw * 0.13, cw * 0.42, cw * 0.09, 0, 0, 7); ctx.fill();
    }
  }
  // Storm cell: bruised cloud deck, slanted rain shaft, lightning when it feels like it.
  const sBase = camera.project(STORM.x, 0, STORM.z);
  const sTop = camera.project(STORM.x, STORM.top, STORM.z);
  if (sBase && sTop && sBase.z < 14000) {
    const wB = STORM.r * 0.86 * sBase.s, wT = STORM.r * 1.05 * sTop.s;
    const shaft = ctx.createLinearGradient(sTop.x, sTop.y, sBase.x, sBase.y);
    shaft.addColorStop(0, 'rgba(44,58,82,0.72)');
    shaft.addColorStop(1, 'rgba(84,110,138,0.42)');
    ctx.fillStyle = shaft;
    ctx.beginPath();
    ctx.moveTo(sTop.x - wT, sTop.y); ctx.lineTo(sTop.x + wT, sTop.y);
    ctx.lineTo(sBase.x + wB * 0.82, sBase.y); ctx.lineTo(sBase.x - wB * 1.05, sBase.y);
    ctx.closePath(); ctx.fill();
    // Rain streaks inside the shaft.
    ctx.strokeStyle = 'rgba(190,220,240,0.35)';
    ctx.lineWidth = Math.max(1, sBase.s * 2);
    ctx.beginPath();
    for (let k = 0; k < 42; k++) {
      const u = ((k * 37) % 100) / 100 - 0.5;
      const v = ((now * 0.24 + k * 0.173) % 1);
      const x = sTop.x + u * wT * 1.7 + v * wB * 0.22;
      const y = sTop.y + v * (sBase.y - sTop.y);
      ctx.moveTo(x, y); ctx.lineTo(x - 7, y + 26);
    }
    ctx.stroke();
    // Dark deck with a lit rim where the low sun catches it.
    const cw = Math.min(STORM.r * 2.3 * sTop.s, 640);
    ctx.fillStyle = 'rgba(46,54,72,0.94)';
    for (const [dx, dy, rx, ry] of [[0, 0, 0.5, 0.17], [-0.36, 0.05, 0.34, 0.14], [0.38, 0.04, 0.36, 0.15], [0.05, -0.13, 0.34, 0.16]]) {
      ctx.beginPath(); ctx.ellipse(sTop.x + dx * cw, sTop.y + dy * cw, rx * cw, ry * cw, 0, 0, 7); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,190,120,0.28)';
    ctx.beginPath(); ctx.ellipse(sTop.x - cw * 0.30, sTop.y - cw * 0.13, cw * 0.22, cw * 0.035, -0.08, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(38,46,64,0.9)';
    for (const [dx, dy, rx, ry] of [[-0.22, 0.10, 0.30, 0.11], [0.24, 0.11, 0.32, 0.12], [0, 0.14, 0.36, 0.11]]) {
      ctx.beginPath(); ctx.ellipse(sTop.x + dx * cw, sTop.y + dy * cw, rx * cw, ry * cw, 0, 0, 7); ctx.fill();
    }
    if ((now % 7) < 0.14) {  // lightning, brief and honest
      ctx.strokeStyle = 'rgba(255,250,210,0.95)';
      ctx.lineWidth = Math.max(1.6, sBase.s * 3.4);
      ctx.shadowColor = '#fff2b0'; ctx.shadowBlur = 18;
      ctx.beginPath();
      let lx = sTop.x + wT * 0.24, ly = sTop.y + 8;
      ctx.moveTo(lx, ly);
      for (let k = 0; k < 5; k++) { lx += (k % 2 ? -1 : 1) * wB * 0.07; ly += (sBase.y - sTop.y) / 5; ctx.lineTo(lx, ly); }
      ctx.stroke(); ctx.shadowBlur = 0;
    }
  }
  // Rain on the view when the pilot is inside the shaft.
  if (f.weather && f.weather.rain > 0.15) {
    ctx.strokeStyle = `rgba(205,232,248,${0.35 * f.weather.rain})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let k = 0; k < 70; k++) {
      const x = ((k * 173 + now * 900) % (W + 120)) - 60;
      const y = ((k * 271 + now * 1500) % (H + 80)) - 40;
      ctx.moveTo(x, y); ctx.lineTo(x - 9, y + 30);
    }
    ctx.stroke();
    ctx.fillStyle = `rgba(40,56,76,${0.16 * f.weather.rain})`;
    ctx.fillRect(0, 0, W, H);
  }
}

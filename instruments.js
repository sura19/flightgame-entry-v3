// instruments.js — the lit instrument panel: airspeed, artificial horizon, altimeter,
// heading compass, vertical speed, fuel and RPM, every needle driven by the real flight
// state. Chase view gets a compact panel strip; cockpit view gets the full dashboard with
// yoke and placards. One job: instruments that look flown, not drawn.

import { FT, KT, headingDeg, STALL_KT } from './flight-model.js';

const CREAM = '#f6ecd4';
const AMBER = '#ffb84d';
const NEEDLE = '#ff7a33';

export function drawPanel(ctx, W, H, f, mode) {
  const cockpit = mode === 'cockpit';
  const s = Math.min(W, H) / 720;
  const panelH = cockpit ? H * 0.29 : H * 0.145;
  const panelW = cockpit ? W * 0.84 : W * 0.53;
  const x0 = (W - panelW) / 2, y0 = H - panelH;
  // Panel body: dark crackle finish, brass screws, warm backlight glow along the top edge.
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 24 * s;
  ctx.shadowOffsetY = -6 * s;
  const grad = ctx.createLinearGradient(0, y0, 0, H);
  grad.addColorStop(0, '#33302e');
  grad.addColorStop(0.12, '#262422');
  grad.addColorStop(1, '#171615');
  ctx.fillStyle = grad;
  roundRect(ctx, x0, y0, panelW, panelH + 18 * s, 18 * s);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(255,184,77,0.20)';
  ctx.fillRect(x0 + 14 * s, y0 + 3 * s, panelW - 28 * s, 3 * s);
  for (const [sx, sy] of [[x0 + 14 * s, y0 + 14 * s], [x0 + panelW - 14 * s, y0 + 14 * s]]) {
    ctx.fillStyle = '#c9a35c';
    ctx.beginPath(); ctx.arc(sx, sy, 4 * s, 0, 7); ctx.fill();
  }

  const cy = y0 + panelH * 0.52;
  const r = panelH * 0.36;
  const slots = cockpit ? 7 : 6;
  const slotW = panelW / slots;
  const at = (i) => x0 + slotW * (i + 0.5);
  const kt = f.speed * KT;
  const altFt = Math.max(0, f.y * FT);

  gauge(ctx, at(0), cy, r, 'AIRSPEED', 'kt', kt, 0, 200, 20, s,
    [{ from: 0, to: STALL_KT, colour: '#e04a3a' }, { from: 58, to: 118, colour: '#57b96a' },
     { from: 118, to: 160, colour: '#e8c84a' }, { from: 160, to: 200, colour: '#e04a3a' }]);
  horizon(ctx, at(1), cy, r, f, s);
  gauge(ctx, at(2), cy, r, 'ALTITUDE ft', '', altFt % 1000, 0, 1000, 100, s);
  compass(ctx, at(3), cy, r, headingDeg(f), s);
  gauge(ctx, at(4), cy, r, 'VERT SPD', '', clamp(f.vy * FT * 60 / 100, -20, 20),
    -20, 20, 5, s, [], '', true);
  gauge(ctx, at(5), cy, r, 'FUEL', '%', f.fuel, 0, 100, 25, s,
    [{ from: 0, to: 18, colour: '#e04a3a' }, { from: 18, to: 100, colour: '#57b96a' }]);
  if (cockpit) {
    gauge(ctx, at(6), cy, r, 'RPM x100', '', 6 + f.throttle * 19, 0, 30, 5, s,
      [{ from: 21, to: 26, colour: '#57b96a' }, { from: 26, to: 30, colour: '#e04a3a' }]);
    drawYoke(ctx, W / 2, H - panelH * 0.24, f, s);
    ctx.fillStyle = AMBER;
    ctx.font = `700 ${12.5 * s}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textAlign = 'left';
    ctx.fillText(f.flaps ? 'FLAPS DOWN' : 'FLAPS UP', x0 + 26 * s, y0 + 20 * s);
  }
  // Warning lamps row.
  const lamps = [
    ['STALL', f.stall, '#ff4444'],
    ['LOW FUEL', f.fuel < 18, '#ffb84d'],
    ['THERMAL', !!(f.weather && f.weather.liftFpm > 300), '#ffd166'],
    ['RAIN', !!(f.weather && f.weather.rain > 0.2), '#59e3ff'],
    ['DAMAGE', f.damage > 45, '#ff7a33'],
  ];
  ctx.font = `800 ${11.5 * s}px system-ui, sans-serif`;
  lamps.forEach(([label, lit, colour], i) => {
    const lx = W / 2 + (i - 2) * 104 * s;
    ctx.fillStyle = lit ? colour : 'rgba(196,186,166,0.55)';
    if (lit) { ctx.shadowColor = colour; ctx.shadowBlur = 12 * s; }
    ctx.beginPath(); ctx.arc(lx - 42 * s, y0 + 17 * s, 5.5 * s, 0, 7); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.textAlign = 'left';
    ctx.fillText(label, lx - 32 * s, y0 + 21 * s);
  });
}

function gauge(ctx, x, y, r, label, unit, value, min, max, step, s, arcs = [], centre = '', bipolar = false) {
  dial(ctx, x, y, r, s);
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
  const angle = (v) => a0 + (clamp(v, min, max) - min) / (max - min) * (a1 - a0);
  for (const arc of arcs) {
    ctx.strokeStyle = arc.colour;
    ctx.lineWidth = r * 0.09;
    ctx.beginPath(); ctx.arc(x, y, r * 0.82, angle(arc.from), angle(arc.to)); ctx.stroke();
  }
  ctx.fillStyle = CREAM;
  ctx.strokeStyle = CREAM;
  for (let v = min; v <= max + 0.001; v += step) {
    const a = angle(v);
    const major = Math.round((v - min) / step) % 2 === 0;
    ctx.lineWidth = major ? 2.2 * s : 1.2 * s;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.72, y + Math.sin(a) * r * 0.72);
    ctx.lineTo(x + Math.cos(a) * r * (major ? 0.6 : 0.66), y + Math.sin(a) * r * (major ? 0.6 : 0.66));
    ctx.stroke();
    if (major && r > 34) {
      ctx.font = `700 ${Math.max(9, r * 0.2)}px system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(Math.round(v)), x + Math.cos(a) * r * 0.46, y + Math.sin(a) * r * 0.46);
    }
  }
  ctx.textBaseline = 'alphabetic';
  needle(ctx, x, y, r, angle(value), s);
  ctx.fillStyle = AMBER;
  ctx.font = `800 ${Math.max(9.5, r * 0.21)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y + r * 1.22);
  ctx.fillStyle = 'rgba(246,236,212,0.75)';
  ctx.font = `600 ${Math.max(8.5, r * 0.17)}px system-ui, sans-serif`;
  ctx.fillText(centre || unit, x, y + r * 0.42);
  if (bipolar) { /* zero at top is already the mid tick */ }
}

function horizon(ctx, x, y, r, f, s) {
  dial(ctx, x, y, r, s);
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r * 0.86, 0, 7); ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(-f.roll);
  const pitchPx = clamp(f.pitch, -0.6, 0.6) * r * 1.15;
  ctx.fillStyle = '#5d9ec4';
  ctx.fillRect(-r, -r + pitchPx, r * 2, r);
  ctx.fillStyle = '#8a6b45';
  ctx.fillRect(-r, pitchPx, r * 2, r);
  ctx.strokeStyle = CREAM; ctx.lineWidth = 2 * s;
  ctx.beginPath(); ctx.moveTo(-r, pitchPx); ctx.lineTo(r, pitchPx); ctx.stroke();
  ctx.lineWidth = 1.4 * s;
  for (const d of [-0.5, -0.25, 0.25, 0.5]) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.28, pitchPx + d * r);
    ctx.lineTo(r * 0.28, pitchPx + d * r);
    ctx.stroke();
  }
  ctx.restore();
  // Fixed aircraft symbol.
  ctx.strokeStyle = '#ffc93c';
  ctx.lineWidth = 3.2 * s;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.55, y); ctx.lineTo(x - r * 0.16, y); ctx.lineTo(x - r * 0.16, y + r * 0.13);
  ctx.moveTo(x + r * 0.55, y); ctx.lineTo(x + r * 0.16, y); ctx.lineTo(x + r * 0.16, y + r * 0.13);
  ctx.stroke();
  ctx.fillStyle = '#ffc93c';
  ctx.beginPath(); ctx.arc(x, y, 3.4 * s, 0, 7); ctx.fill();
  ctx.fillStyle = AMBER;
  ctx.font = `800 ${Math.max(9.5, r * 0.21)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('HORIZON', x, y + r * 1.22);
}

function compass(ctx, x, y, r, deg, s) {
  dial(ctx, x, y, r, s);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-deg * Math.PI / 180);
  ctx.fillStyle = CREAM;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const points = [[0, 'N'], [45, 'NE'], [90, 'E'], [135, 'SE'], [180, 'S'], [225, 'SW'], [270, 'W'], [315, 'NW']];
  for (const [d, label] of points) {
    const a = d * Math.PI / 180 - Math.PI / 2;
    ctx.font = `800 ${Math.max(10, r * (label.length === 1 ? 0.3 : 0.21))}px system-ui, sans-serif`;
    ctx.fillStyle = label === 'N' ? '#ff7a33' : CREAM;
    ctx.fillText(label, Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62);
  }
  ctx.strokeStyle = 'rgba(246,236,212,0.7)';
  for (let d = 0; d < 360; d += 15) {
    const a = d * Math.PI / 180 - Math.PI / 2;
    ctx.lineWidth = 1.4 * s;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8);
    ctx.lineTo(Math.cos(a) * r * 0.88, Math.sin(a) * r * 0.88);
    ctx.stroke();
  }
  ctx.restore();
  ctx.textBaseline = 'alphabetic';
  // Lubber line and the little plane silhouette at the centre.
  ctx.fillStyle = '#ffc93c';
  ctx.beginPath();
  ctx.moveTo(x, y - r * 0.94); ctx.lineTo(x - 6 * s, y - r * 1.08); ctx.lineTo(x + 6 * s, y - r * 1.08);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = AMBER;
  ctx.font = `800 ${Math.max(9.5, r * 0.21)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('HEADING', x, y + r * 1.22);
  ctx.fillStyle = CREAM;
  ctx.font = `800 ${Math.max(11, r * 0.26)}px ui-monospace, monospace`;
  ctx.fillText(`${String(Math.round(deg)).padStart(3, '0')}°`, x, y + r * 0.16);
}

function dial(ctx, x, y, r, s) {
  ctx.save();
  ctx.shadowColor = 'rgba(255,170,60,0.28)';
  ctx.shadowBlur = 14 * s;
  ctx.fillStyle = '#10151c';
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#8f8574';
  ctx.lineWidth = 3 * s;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,220,160,0.35)';
  ctx.lineWidth = 1.2 * s;
  ctx.beginPath(); ctx.arc(x, y, r * 0.92, Math.PI * 1.05, Math.PI * 1.65); ctx.stroke();
}

function needle(ctx, x, y, r, a, s) {
  ctx.strokeStyle = NEEDLE;
  ctx.lineWidth = 3.4 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - Math.cos(a) * r * 0.18, y - Math.sin(a) * r * 0.18);
  ctx.lineTo(x + Math.cos(a) * r * 0.74, y + Math.sin(a) * r * 0.74);
  ctx.stroke();
  ctx.fillStyle = '#e8dcc0';
  ctx.beginPath(); ctx.arc(x, y, 4.6 * s, 0, 7); ctx.fill();
}

function drawYoke(ctx, x, y, f, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(f.roll * 0.55);
  ctx.strokeStyle = '#241d18';
  ctx.lineWidth = 13 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-86 * s, -26 * s);
  ctx.quadraticCurveTo(-88 * s, 22 * s, -30 * s, 26 * s);
  ctx.lineTo(30 * s, 26 * s);
  ctx.quadraticCurveTo(88 * s, 22 * s, 86 * s, -26 * s);
  ctx.stroke();
  ctx.fillStyle = '#3a2e26';
  roundRect(ctx, -34 * s, 2 * s, 68 * s, 40 * s, 10 * s);
  ctx.fill();
  ctx.fillStyle = '#ffc93c';
  ctx.font = `800 ${15 * s}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('✉', 0, 28 * s);
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

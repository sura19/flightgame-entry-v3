// aircraft.js — the Arunika Post mail plane herself, drawn as a shaded vector aircraft:
// cream-and-red livery, glass canopy, struts, spatted wheels, a blurred propeller disc and
// registration PK-ARU on the wing. v2 chase view sits low behind her shoulder, so the
// fuselage foreshortens toward the nose, the wing shows its thickness and underside, the
// tail fin stands near the camera and a hard bank reads at a glance. Cockpit view shows
// the cowl, prop arc, glareshield and windshield frame.

/** Chase view: the whole aircraft in frame, low and banked so the world ahead stays big. */
export function drawAircraftChase(ctx, W, H, f) {
  const s = Math.min(W, H) / 720 * 0.80;          // design unit at 720p, world first
  const cx = W / 2;
  const cy = H * 0.585 + f.pitch * H * 0.20;       // nose up = she climbs in frame
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(f.roll * 0.96);                       // bank is the headline: show it all
  ctx.scale(s, s * 0.64);                          // foreshorten: camera behind, not above
  const buffet = f.stall ? Math.sin(f.propAngle * 7) * 3.4 : 0;
  ctx.translate(0, buffet);

  drawPropDisc(ctx, f);
  drawWing(ctx, f);
  drawFuselage(ctx, f);
  drawTail(ctx, f);
  drawGear(ctx, f);
  drawSlipstream(ctx, f);
  ctx.restore();
}

function drawPropDisc(ctx, f) {
  // Wide translucent disc at the far end of the fuselage, blades a blurred cross.
  ctx.save();
  ctx.translate(0, -168);
  ctx.fillStyle = 'rgba(38,34,30,0.15)';
  ctx.beginPath(); ctx.ellipse(0, 0, 62, 104, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(70,58,44,0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, 0, 62, 104, 0, 0, 7); ctx.stroke();
  ctx.fillStyle = 'rgba(52,44,38,0.55)';
  for (let k = 0; k < 2; k++) {
    ctx.save();
    ctx.rotate(f.propAngle + k * Math.PI);
    ctx.beginPath(); ctx.ellipse(0, -52, 10, 50, 0, 0, 7); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawWing(ctx, f) {
  for (const side of [-1, 1]) {
    // Underside first, offset down: the wing has thickness and a shadowed belly.
    ctx.fillStyle = '#b89a6e';
    ctx.beginPath();
    ctx.moveTo(side * 14, -30);
    ctx.lineTo(side * 296, 6);
    ctx.quadraticCurveTo(side * 312, 14, side * 298, 26);
    ctx.lineTo(side * 18, 44);
    ctx.closePath(); ctx.fill();
    // Top surface, sunlit cream sweeping to red tips, slight dihedral to the tip.
    const grad = ctx.createLinearGradient(0, -60, side * 300, 10);
    grad.addColorStop(0, '#f7ecd2');
    grad.addColorStop(0.72, '#eedcae');
    grad.addColorStop(0.80, '#cf4434');
    grad.addColorStop(1, '#a92f24');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(side * 14, -58);
    ctx.lineTo(side * 296, -14);
    ctx.quadraticCurveTo(side * 314, -6, side * 298, 8);
    ctx.lineTo(side * 18, 30);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(110,76,44,0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Aileron hinge + rib lines; the aileron deflects against the bank, as rigged.
    const droop = -f.roll * side * 16;
    ctx.fillStyle = 'rgba(217,196,156,0.95)';
    ctx.beginPath();
    ctx.moveTo(side * 168, 2 + droop * 0.3);
    ctx.lineTo(side * 292, -6 + droop);
    ctx.lineTo(side * 292, 12 + droop);
    ctx.lineTo(side * 168, 22 + droop * 0.3);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(120,86,52,0.5)';
    ctx.lineWidth = 1.8;
    for (const xr of [96, 150, 212, 252]) {
      ctx.beginPath();
      ctx.moveTo(side * xr, -44 + xr * 0.13);
      ctx.lineTo(side * xr, 26 - xr * 0.05);
      ctx.stroke();
    }
    // Navigation light with a halo: red port, green starboard.
    ctx.fillStyle = side < 0 ? '#ff4444' : '#39e07a';
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 16;
    ctx.beginPath(); ctx.arc(side * 302, -4, 6, 0, 7); ctx.fill();
    ctx.shadowBlur = 0;
    // Lift strut from wing down to the fuselage longeron.
    ctx.strokeStyle = '#7a5c3e';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(side * 118, 16); ctx.lineTo(side * 26, 96); ctx.stroke();
    ctx.strokeStyle = 'rgba(247,236,210,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(side * 118, 13); ctx.lineTo(side * 26, 93); ctx.stroke();
  }
  // Registration painted on the wing tops, foreshortened with the wing.
  ctx.fillStyle = 'rgba(84,52,32,0.9)';
  ctx.font = '800 25px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.save(); ctx.translate(-150, -8); ctx.rotate(0.07); ctx.fillText('PK-ARU', 0, 0); ctx.restore();
  ctx.save(); ctx.translate(150, -8); ctx.rotate(-0.07); ctx.fillText('ARUNIKA', 0, 0); ctx.restore();
  // Flaps droop when selected — configuration you can see from behind.
  if (f.flaps) {
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#c9ae7e';
      ctx.beginPath();
      ctx.moveTo(side * 24, 30); ctx.lineTo(side * 160, 20);
      ctx.lineTo(side * 160, 52); ctx.lineTo(side * 24, 62);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(110,76,44,0.6)'; ctx.lineWidth = 2; ctx.stroke();
    }
  }
}

function drawFuselage(ctx, f) {
  // Tapered body from the small far nose to the near tail, shaded round its section:
  // bright spine, warm flanks, shadowed belly — a built thing, not a flat cut-out.
  const body = ctx.createLinearGradient(-40, 0, 40, 0);
  body.addColorStop(0, '#c8ab7c');
  body.addColorStop(0.32, '#f3e5c6');
  body.addColorStop(0.52, '#fdf6e0');
  body.addColorStop(0.78, '#e3cda0');
  body.addColorStop(1, '#b08d5e');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -188);
  ctx.quadraticCurveTo(30, -166, 34, -96);
  ctx.quadraticCurveTo(38, 10, 30, 118);
  ctx.quadraticCurveTo(24, 172, 0, 182);
  ctx.quadraticCurveTo(-24, 172, -30, 118);
  ctx.quadraticCurveTo(-38, 10, -34, -96);
  ctx.quadraticCurveTo(-30, -166, 0, -188);
  ctx.fill();
  ctx.strokeStyle = 'rgba(110,76,44,0.55)';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  // Red cheatline sweeping along both flanks, narrowing toward the tail.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#c93b2e';
    ctx.beginPath();
    ctx.moveTo(side * 33, -70);
    ctx.quadraticCurveTo(side * 37, 30, side * 27, 128);
    ctx.lineTo(side * 20, 128);
    ctx.quadraticCurveTo(side * 28, 30, side * 25, -66);
    ctx.closePath(); ctx.fill();
  }
  // Engine cowl ring and spinner at the far end.
  ctx.fillStyle = '#b5523c';
  ctx.beginPath(); ctx.ellipse(0, -168, 23, 30, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#8a3a2a';
  ctx.beginPath(); ctx.ellipse(0, -160, 23, 12, 0, 0, Math.PI); ctx.fill();
  ctx.fillStyle = '#f7ecd2';
  ctx.beginPath(); ctx.ellipse(0, -184, 8, 15, 0, 0, 7); ctx.fill();
  // Glass canopy: sky reflection up top, dark cabin below, pilot's headrest inside.
  const glass = ctx.createLinearGradient(-20, -130, 20, -40);
  glass.addColorStop(0, '#cfeef8');
  glass.addColorStop(0.45, '#6fa8c0');
  glass.addColorStop(1, '#2c4c60');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(0, -132);
  ctx.quadraticCurveTo(23, -122, 22, -76);
  ctx.quadraticCurveTo(21, -42, 0, -36);
  ctx.quadraticCurveTo(-21, -42, -22, -76);
  ctx.quadraticCurveTo(-23, -122, 0, -132);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,42,28,0.85)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath(); ctx.ellipse(-9, -104, 6, 20, 0.3, 0, 7); ctx.fill();
  ctx.fillStyle = '#5d4030';
  ctx.beginPath(); ctx.ellipse(0, -48, 10, 9, 0, 0, 7); ctx.fill();
  // Cabin windows aft of the canopy, lit warm.
  for (const side of [-1, 1]) {
    ctx.fillStyle = 'rgba(255,214,140,0.9)';
    ctx.beginPath(); ctx.ellipse(side * 30, -6, 5, 13, side * 0.1, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(side * 29, 34, 5, 12, side * 0.1, 0, 7); ctx.fill();
  }
  // Tail cone panel line and the mail door outline on the starboard flank.
  ctx.strokeStyle = 'rgba(110,76,44,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-27, 96); ctx.quadraticCurveTo(0, 106, 27, 96); ctx.stroke();
  ctx.strokeRect(14, 52, 15, 38);
}

function drawTail(ctx, f) {
  // Horizontal stabiliser near the camera, red tips, elevator hinge line.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#a98a5f';
    ctx.beginPath();
    ctx.moveTo(side * 8, 140);
    ctx.lineTo(side * 122, 158);
    ctx.quadraticCurveTo(side * 134, 166, side * 120, 176);
    ctx.lineTo(side * 10, 176);
    ctx.closePath(); ctx.fill();
    const grad = ctx.createLinearGradient(0, 128, side * 124, 160);
    grad.addColorStop(0, '#f3e5c6');
    grad.addColorStop(0.78, '#ecd9b8');
    grad.addColorStop(0.82, '#cf4434');
    grad.addColorStop(1, '#a92f24');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(side * 8, 132);
    ctx.lineTo(side * 122, 150);
    ctx.quadraticCurveTo(side * 134, 158, side * 120, 168);
    ctx.lineTo(side * 10, 168);
    ctx.closePath(); ctx.fill();
  }
  // Tall red fin rising toward the camera, post-horn mark, rudder hinge.
  const fin = ctx.createLinearGradient(-12, 0, 12, 0);
  fin.addColorStop(0, '#a92f24');
  fin.addColorStop(0.5, '#d84a38');
  fin.addColorStop(1, '#8f2a20');
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(-7, 178);
  ctx.quadraticCurveTo(-10, 96, 0, 58);
  ctx.quadraticCurveTo(11, 98, 8, 178);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,30,22,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(3, 84); ctx.quadraticCurveTo(6, 130, 5, 176); ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('✉', 0, 128);
  // White tail strobe.
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = '#fff2cc'; ctx.shadowBlur = 14;
  ctx.beginPath(); ctx.arc(0, 184, 4.5, 0, 7); ctx.fill();
  ctx.shadowBlur = 0;
}

function drawGear(ctx, f) {
  // Fixed spatted gear hanging below the wing — she is a bush mail plane, after all.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = '#6d5138'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(side * 20, 44); ctx.lineTo(side * 54, 116); ctx.stroke();
    ctx.strokeStyle = '#8a6b4a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(side * 16, 78); ctx.lineTo(side * 54, 116); ctx.stroke();
    const spat = ctx.createLinearGradient(side * 38, 0, side * 70, 0);
    spat.addColorStop(0, '#a92f24');
    spat.addColorStop(0.5, '#cf4434');
    spat.addColorStop(1, '#8f2a20');
    ctx.fillStyle = spat;
    ctx.beginPath(); ctx.ellipse(side * 56, 128, 15, 34, side * 0.1, 0, 7); ctx.fill();
    ctx.fillStyle = '#26262a';
    ctx.beginPath(); ctx.ellipse(side * 56, 152, 12, 16, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#e3cda0';
    ctx.beginPath(); ctx.arc(side * 56, 152, 5, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#26262a';
  ctx.beginPath(); ctx.ellipse(0, 190, 7, 11, 0, 0, 7); ctx.fill();
}

function drawSlipstream(ctx, f) {
  // Exhaust wisps along the flanks when she works hard; wingtip vortices in a hard bank.
  if (f.throttle > 0.55) {
    ctx.strokeStyle = 'rgba(255,255,255,0.30)';
    ctx.lineWidth = 4;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 34, -128);
      ctx.quadraticCurveTo(side * 52, -10, side * 40, 128);
      ctx.stroke();
    }
  }
  if (Math.abs(f.roll) > 0.28 && f.airborne) {
    ctx.strokeStyle = 'rgba(255,250,238,0.5)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 300, 2);
      ctx.quadraticCurveTo(side * 330, 66, side * 306, 138);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,250,238,0.28)';
      ctx.beginPath();
      ctx.moveTo(side * 288, 10);
      ctx.quadraticCurveTo(side * 312, 70, side * 292, 128);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,250,238,0.5)';
    }
  }
}

/** Cockpit view: windshield frame, glareshield, cowl and prop arc; panel by instruments.js. */
export function drawCockpitFrame(ctx, W, H, f) {
  const s = Math.min(W, H) / 720;
  // Prop arc sweeping wide over the cowl.
  ctx.save();
  ctx.translate(W / 2, H * 0.80);
  ctx.fillStyle = 'rgba(38,34,30,0.12)';
  ctx.beginPath(); ctx.ellipse(0, -H * 0.32, 30 * s, H * 0.32, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(52,44,38,0.32)';
  for (let k = 0; k < 2; k++) {
    ctx.save();
    ctx.translate(0, -H * 0.32);
    ctx.rotate(f.propAngle + k * Math.PI);
    ctx.beginPath(); ctx.ellipse(0, -H * 0.15, 9 * s, H * 0.15, 0, 0, 7); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  // Engine cowl nose, shaded round, with cooling slots and the spinner tip.
  const cowl = ctx.createLinearGradient(W / 2 - 150 * s, 0, W / 2 + 150 * s, 0);
  cowl.addColorStop(0, '#8f3a2a');
  cowl.addColorStop(0.5, '#cd6247');
  cowl.addColorStop(1, '#7e3325');
  ctx.fillStyle = cowl;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 168 * s, H);
  ctx.quadraticCurveTo(W / 2 - 128 * s, H * 0.665, W / 2, H * 0.632);
  ctx.quadraticCurveTo(W / 2 + 128 * s, H * 0.665, W / 2 + 168 * s, H);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,40,28,0.55)';
  ctx.lineWidth = 3 * s;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(W / 2 + side * 44 * s, H * 0.665);
    ctx.quadraticCurveTo(W / 2 + side * 74 * s, H * 0.74, W / 2 + side * 82 * s, H * 0.86);
    ctx.stroke();
  }
  ctx.fillStyle = '#f7ecd2';
  ctx.beginPath(); ctx.ellipse(W / 2, H * 0.606, 16 * s, 11 * s, 0, 0, 7); ctx.fill();
  // Windshield pillars and top frame — the view is framed, never blocked.
  ctx.fillStyle = '#33291f';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(W / 2 + side * W * 0.5, H);
    ctx.lineTo(W / 2 + side * W * 0.5, 0);
    ctx.lineTo(W / 2 + side * (W * 0.5 - 15 * s), 0);
    ctx.lineTo(W / 2 + side * (W * 0.442), H * 0.72);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillRect(0, 0, W, 20 * s);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = `700 ${13 * s}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('ARUNIKA POST · PK-ARU', W / 2, 15 * s);
  // Standby compass ball on the glareshield, swinging with the turn.
  const bx = W / 2, by = H * 0.688;
  ctx.fillStyle = '#1c1a18';
  ctx.beginPath(); ctx.arc(bx, by, 21 * s, 0, 7); ctx.fill();
  ctx.strokeStyle = '#c9a35c'; ctx.lineWidth = 2.4 * s; ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.arc(bx, by, 17 * s, 0, 7); ctx.clip();
  ctx.translate(bx, by);
  ctx.rotate(-f.heading - f.roll * 0.4);
  ctx.fillStyle = '#f6ecd4';
  ctx.font = `800 ${15 * s}px system-ui, sans-serif`;
  ctx.fillText('N', 0, -7 * s);
  ctx.fillText('S', 0, 15 * s);
  ctx.fillText('E', 11 * s, 5 * s);
  ctx.fillText('W', -11 * s, 5 * s);
  ctx.restore();
}

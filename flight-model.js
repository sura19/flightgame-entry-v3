// flight-model.js — how the mail plane flies: throttle, pitch, bank, stall, overspeed,
// fuel burn, ground roll, touchdown judgement and crash damage. One job: advance the aircraft
// state by dt seconds given the pilot's controls, and report events (landed, crashed, stalled)
// for the HUD and audio to announce. Units the pilot sees: knots, feet, degrees.

import { groundHeight, onRunway, RUNWAY } from './terrain.js';
import { sampleWeather } from './weather.js';

export const FT = 3.28084;          // metres -> feet
export const KT = 1.94384;          // m/s -> knots
export const STALL_KT = 52;
export const MAX_KT = 178;

export function newFlight() {
  return {
    x: 0, y: RUNWAY.elev + 2, z: RUNWAY.z0 + 60,   // parked at the threshold, ready to roll
    heading: 0, pitch: 0, roll: 0,                  // radians; heading 0 = north
    speed: 0,                                       // m/s along the flight path
    throttle: 0, flaps: false, brake: false,
    fuel: 100, damage: 0,                           // percent
    airborne: false, crashed: false, landedAt: 0,
    vy: 0, stall: false, overspeed: false, propAngle: 0,
    weather: null, gLoad: 1,           // sampled air + turn load, for HUD/instruments
    message: '', messageUntil: 0,
  };
}

export function headingDeg(f) {
  return ((f.heading * 180 / Math.PI) % 360 + 360) % 360;
}

function say(f, text, now, seconds = 4) {
  f.message = text;
  f.messageUntil = now + seconds;
}

/**
 * Advance one step. controls: {throttleDelta, pitchInput, rollInput, brake} in -1..1.
 * Returns an event string ('takeoff' | 'touchdown' | 'crash' | 'refuelled' | '') for audio/HUD.
 */
export function stepFlight(f, c, dt, now) {
  if (f.crashed) { f.propAngle += dt * 2; return ''; }
  let event = '';
  const kt = f.speed * KT;
  const ground = Math.max(groundHeight(f.x, f.z), 0);
  const agl = f.y - ground;

  // Throttle lever: W/S or Shift/Ctrl move it, it stays where the pilot leaves it.
  if (f.fuel > 0) f.throttle = clamp(f.throttle + c.throttleDelta * dt * 0.55, 0, 1);
  else f.throttle = Math.max(0, f.throttle - dt * 0.4);
  f.brake = !!c.brake;
  f.propAngle += dt * (4 + f.throttle * 46);

  // Fuel: a full tank is about nine minutes at cruise — enough to force real choices.
  if (f.throttle > 0.02) f.fuel = Math.max(0, f.fuel - dt * (0.10 + f.throttle * 0.30));

  // The living sky: breeze, thermals and the storm cell act on the airframe.
  const w = sampleWeather(f, now);
  f.weather = w;
  f.gLoad = 1 / Math.max(0.42, Math.cos(clamp(f.roll, -1.15, 1.15)));

  // Pitch and roll answer at every speed, but go mushy near the stall.
  const authority = clamp(kt / 85, 0.25, 1.15);
  f.pitch = clamp(f.pitch + c.pitchInput * dt * 0.55 * authority, -0.62, 0.58);
  const gustRoll = f.airborne ? Math.sin(now * 3.1 + f.x * 0.01) * w.gust * 0.16 : 0;
  const targetRoll = c.rollInput * 1.05 + gustRoll;
  f.roll += (targetRoll - f.roll) * Math.min(1, dt * 3.2);
  if (Math.abs(c.rollInput) < 0.05) f.roll *= Math.max(0, 1 - dt * 1.6); // wings level themselves

  // Stall: too slow for the wing, flaps buy a few knots. The nose drops on its own.
  const stallKt = STALL_KT - (f.flaps ? 9 : 0);
  f.stall = f.airborne && kt < stallKt;
  if (f.stall) f.pitch = Math.max(-0.45, f.pitch - dt * 0.8);
  f.overspeed = kt > MAX_KT;
  if (f.overspeed) f.damage = Math.min(100, f.damage + dt * 2.2);

  // Speed: engine pulls toward a throttle-set cruise, gravity trades height for speed,
  // flaps and banked turns cost energy. Turn discipline is rewarded, yanking is not.
  const cruise = 14 + f.throttle * 72;                       // m/s the engine can hold level
  let accel = (cruise - f.speed) * 0.16 - Math.sin(f.pitch) * 9.81 * 0.72;
  if (f.flaps) accel -= 1.1;
  if (w.rain > 0) accel -= w.rain * 2.4;      // rain drag on a wet wing
  accel -= Math.abs(Math.sin(f.roll)) * f.speed * 0.012;
  if (!f.airborne) accel -= f.brake ? 7.5 : 0.55;            // rolling friction / wheel brakes
  f.speed = Math.max(0, f.speed + accel * dt);

  // Heading follows the bank; a stalled wing barely turns at all.
  if (f.airborne) {
    const turn = Math.tan(clamp(f.roll, -1.1, 1.1)) * 9.81 / Math.max(f.speed, 18);
    f.heading += turn * dt * (f.stall ? 0.35 : 1);
  }

  // Move through the world.
  // Thermal lift is free height; storm sink is height taken away. Both are felt.
  const climb = Math.sin(f.pitch) * f.speed - (f.stall ? 7.5 : 0)
    + (f.airborne ? w.lift : 0);
  f.vy = f.airborne ? climb : 0;
  const flat = Math.cos(f.pitch) * f.speed;
  f.x += Math.sin(f.heading) * flat * dt + (f.airborne ? w.wx * dt : 0);
  f.z += Math.cos(f.heading) * flat * dt + (f.airborne ? w.wz * dt : 0);
  if (f.airborne) f.y += climb * dt;
  f.y = Math.min(f.y, 2400);

  // Lift-off and touchdown.
  if (!f.airborne) {
    f.y = ground + 2;
    f.pitch *= Math.max(0, 1 - dt * 3);
    if (kt > stallKt + 8 && c.pitchInput > 0.15) {
      f.airborne = true;
      f.pitch = 0.16;
      event = 'takeoff';
      say(f, 'Airborne — climb away, mail waits for no one.', now);
    }
    // Refuel and patch up while parked on the home strip.
    if (onRunway(f.x, f.z) && f.speed < 1.5 && (f.fuel < 99.5 || f.damage > 0.5)) {
      f.fuel = Math.min(100, f.fuel + dt * 9);
      f.damage = Math.max(0, f.damage - dt * 6);
      if (f.fuel >= 99.5 && f.damage <= 0.5) { event = 'refuelled'; say(f, 'Tanks full, patches done. Ready when you are.', now); }
    }
  } else if (agl <= 2.2 && climb <= 0.5) {
    event = touchdown(f, ground, climb, now);
  }
  return event;
}

/** Judge a touchdown: where, how fast, how hard, how straight. Returns the event name. */
function touchdown(f, ground, climb, now) {
  const kt = f.speed * KT;
  const sinkFpm = -climb * FT * 60;
  const onStrip = onRunway(f.x, f.z);
  const aligned = Math.abs(Math.sin(f.heading)) < 0.28;      // roughly along the strip
  f.y = ground + 2;

  if (ground <= 0.5 && !onStrip) return crash(f, 'Ditched in the sea. The mail is soggy, the plane is a reef.', now);
  if (sinkFpm > 1150 || kt > 128 || Math.abs(f.roll) > 0.85) {
    return crash(f, `Crashed — ${Math.round(sinkFpm)} ft/min down at ${Math.round(kt)} kt. Press R to try again.`, now);
  }
  f.airborne = false;
  f.pitch = 0;
  let grade, hurt = 0;
  if (!onStrip) { grade = 'Off-strip landing — rough, but you walked away.'; hurt = 16; }
  else if (!aligned) { grade = 'Sideways arrival! The gear will remember that.'; hurt = 20; }
  else if (sinkFpm < 180 && kt < 78) grade = 'Greased it. The harbourmaster applauds.';
  else if (sinkFpm < 420 && kt < 95) grade = 'Firm but fair touchdown.';
  else { grade = 'Hard landing — check the gear before the next sortie.'; hurt = 11; }
  f.damage = Math.min(100, f.damage + hurt);
  f.lastLanding = { grade, sinkFpm: Math.round(sinkFpm), kt: Math.round(kt), onStrip, aligned, at: now };
  say(f, `${grade} (${Math.round(sinkFpm)} ft/min, ${Math.round(kt)} kt)`, now, 6);
  return 'touchdown';
}

function crash(f, text, now) {
  f.crashed = true;
  f.airborne = false;
  f.damage = 100;
  f.speed = 0;
  say(f, text, now, 30);
  return 'crash';
}

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

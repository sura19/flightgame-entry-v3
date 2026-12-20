// input.js — keyboard and mouse for the pilot. One job: turn raw events into a tidy
// controls object each frame, plus one-shot actions (camera, flaps, drop, pause, restart,
// mission picks) that main.js consumes. Mouse steering: move the pointer away from centre
// to bank and pitch; any arrow/A/D key press takes over from the mouse until it moves again.

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();       // one-shot keys, cleared after each read
  let mouseX = 0.5, mouseY = 0.5, mouseSteer = false, clicked = null;

  addEventListener('keydown', (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (!e.repeat) pressed.add(k === ' ' ? 'space' : k);
    keys.add(k);
    if (k.startsWith('Arrow') || k === 'a' || k === 'd') mouseSteer = false;
  });
  addEventListener('keyup', (e) => {
    keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  });
  canvas.addEventListener('pointermove', (e) => {
    mouseX = e.clientX / innerWidth;
    mouseY = e.clientY / innerHeight;
    if (Math.abs(mouseX - 0.5) > 0.06 || Math.abs(mouseY - 0.5) > 0.06) mouseSteer = true;
  });
  canvas.addEventListener('pointerdown', (e) => {
    clicked = { x: e.clientX, y: e.clientY };
  });

  const down = (...ks) => ks.some((k) => keys.has(k));

  return {
    /** Continuous controls for the flight model, each -1..1. */
    controls() {
      let throttleDelta = 0;
      if (down('w') || keys.has('Shift')) throttleDelta += 1;
      if (down('s') || keys.has('Control')) throttleDelta -= 1;
      let rollInput = (down('ArrowRight', 'd') ? 1 : 0) - (down('ArrowLeft', 'a') ? 1 : 0);
      let pitchInput = (down('ArrowUp') ? 1 : 0) - (down('ArrowDown') ? 1 : 0);
      if (mouseSteer && rollInput === 0 && pitchInput === 0) {
        rollInput = clamp((mouseX - 0.5) * 2.4, -1, 1);
        pitchInput = clamp((0.5 - mouseY) * 2.0, -1, 1);
        if (Math.abs(rollInput) < 0.12) rollInput = 0;
        if (Math.abs(pitchInput) < 0.12) pitchInput = 0;
      }
      return { throttleDelta, rollInput, pitchInput, brake: down('b') };
    },
    /** One-shot actions since the last call: 'c', 'f', 'space', 'p', 'r', 'm', '1'..'3', 'enter'. */
    actions() {
      const out = [...pressed];
      pressed.clear();
      return out;
    },
    /** Last mouse click in CSS pixels, or null. Consumed on read. */
    takeClick() {
      const c = clicked;
      clicked = null;
      return c;
    },
    get mouseSteering() { return mouseSteer; },
  };
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

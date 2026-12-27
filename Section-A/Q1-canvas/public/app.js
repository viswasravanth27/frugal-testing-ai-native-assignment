'use strict';

const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d', { willReadFrequently: true });

// Read-only surface for assertions. The test never uses it to find the target.
window.__appState = {
  phase: 'loading', seq: 0, balance: null, error: null, interactions: [],
};
const app = window.__appState;

let target = null;
let relocate = null;
let unstable = false;
let framesPainted = 0;
let paintTick = 0;
let drag = null;

/* ---------- Validation boundary ---------- */
const DECIMAL = /^(0|[1-9]\d{0,12})\.\d{2}$/; // plain fixed-point money only

class StateValidationError extends Error {
  constructor(details) {
    super(`Rejected ${details.field}: ${JSON.stringify(details.received)}`);
    this.name = 'StateValidationError';
    this.details = details;
  }
}

function assertValidState(msg) {
  if (typeof msg.balance !== 'string' || !DECIMAL.test(msg.balance)) {
    throw new StateValidationError({
      code: 'INVALID_NUMERIC_STATE', field: 'balance', received: msg.balance, seq: msg.seq,
    });
  }
}

function applyMessage(msg) {
  assertValidState(msg); // throws before any client state is touched
  app.seq = msg.seq;
  app.balance = msg.balance;
  app.phase = msg.phase;
  if (msg.target) {
    target = { ...msg.target };
    relocate = msg.relocate || null;
    unstable = Boolean(msg.unstable);
    framesPainted = 0;
  }
}

/* The exception boundary: every incoming frame passes through here. */
function handleFrame(data) {
  if (app.error) return; // latched: nothing is accepted after a rejection
  try {
    applyMessage(JSON.parse(data));
  } catch (err) {
    if (!(err instanceof StateValidationError)) throw err;
    app.error = { name: err.name, ...err.details };
    app.phase = 'error';
    target = null;
    console.error(`[APP] Structured error boundary triggered ${JSON.stringify(app.error)}`);
  }
}

/* ---------- Rendering ---------- */
function draw() {
  requestAnimationFrame(draw);
  if (relocate && framesPainted >= relocate.afterFrames) {
    target.x = relocate.x;
    target.y = relocate.y;
    relocate = null;
  }
  if (unstable && target) target.x = 100 + ((paintTick * 37) % 500);

  ctx.fillStyle = app.phase === 'error' ? '#b00020' : app.phase === 'active' ? '#20242c' : '#808080';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (app.phase === 'active' && target) {
    ctx.fillStyle = 'rgb(0, 200, 83)';
    ctx.fillRect(target.x, target.y, target.w, target.h);
    framesPainted++;
  }

  ctx.fillStyle = '#fff';
  ctx.font = '18px sans-serif';
  if (app.error) {
    ctx.fillText('STATE REJECTED: ' + app.error.code, 24, 40);
    ctx.fillText(`${app.error.field} = ${JSON.stringify(app.error.received)}`, 24, 68);
  } else {
    ctx.fillText(`${app.phase.toUpperCase()}  balance ${app.balance ?? '--'}  seq ${app.seq}`, 24, 40);
  }

  // Heartbeat pixel: changes on every repaint so a stalled/stale frame is detectable.
  paintTick++;
  ctx.fillStyle = `rgb(${paintTick % 256}, 0, 255)`;
  ctx.fillRect(canvas.width - 4, canvas.height - 4, 4, 4);
}

/* ---------- Pointer handling (hit-tested inside the canvas) ---------- */
const isOnTarget = (e) => Boolean(target) &&
  e.offsetX >= target.x && e.offsetX <= target.x + target.w &&
  e.offsetY >= target.y && e.offsetY <= target.y + target.h;

function record(type, extra) {
  app.interactions.push({ type, at: performance.now(), ...extra });
}

canvas.addEventListener('pointermove', (e) => {
  if (drag) {
    const dx = e.offsetX - drag.startX;
    if (dx !== 0) drag.moved = true;
    target.x = drag.originX + dx;
  } else if (isOnTarget(e)) {
    record('hover', { trusted: e.isTrusted });
  }
});

canvas.addEventListener('pointerdown', (e) => {
  if (!isOnTarget(e)) return record('miss', { x: e.offsetX, y: e.offsetY });
  canvas.setPointerCapture(e.pointerId);
  drag = { startX: e.offsetX, originX: target.x, moved: false };
});

canvas.addEventListener('pointerup', (e) => {
  if (!drag) return;
  if (drag.moved) record('drag', { dx: e.offsetX - drag.startX, trusted: e.isTrusted });
  else record('click', { trusted: e.isTrusted });
  drag = null;
});

/* ---------- WebSocket ---------- */
const socket = new WebSocket('ws://127.0.0.1:3001/state' + location.search);
socket.addEventListener('message', (event) => handleFrame(event.data));
requestAnimationFrame(draw);

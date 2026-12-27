const path = require('path');
const express = require('express');
const { WebSocket, WebSocketServer } = require('ws');

const HOST = '127.0.0.1';
const HTTP_PORT = 3000;
const PROXY_PORT = 3001;
const UPSTREAM_PORT = 3002;
const BASE_DELAY_MS = 1000;
const MAX_DELAY_MS = 8000;

/** step 1,2,3,4,5,6... -> 1000,1000,2000,3000,5000,8000, capped at 8000 */
function fibonacciDelay(step) {
  let [a, b] = [1, 1];
  for (let i = 1; i < step; i++) [a, b] = [b, a + b];
  return Math.min(BASE_DELAY_MS * a, MAX_DELAY_MS);
}

/* ---------- Upstream state server (always sends valid data) ---------- */
const state = (seq, extra) => JSON.stringify({ type: 'state', seq, balance: '10000.00', ...extra });
const activeTarget = (seq, extra) =>
  state(seq, { phase: 'active', target: { x: 220, y: 180, w: 90, h: 60 }, ...extra });

const upstream = new WebSocketServer({ host: HOST, port: UPSTREAM_PORT });
upstream.on('listening', () => console.log('[SERVER] Upstream WebSocket started'));
upstream.on('connection', (socket, req) => {
  const scenario = new URL(req.url, 'ws://x').searchParams.get('scenario');
  socket.seq = 0;
  if (scenario === 'unstable') {
    // Target never settles: used to prove the circuit breaker is bounded.
    socket.send(activeTarget(++socket.seq, { unstable: true }));
    return;
  }
  for (let i = 0; i < 6; i++) socket.send(state(++socket.seq, { phase: 'loading' }));
  // The target moves one painted frame after it appears, so the first detection goes stale.
  socket.send(activeTarget(++socket.seq, { relocate: { x: 470, y: 250, afterFrames: 1 } }));
});

/* ---------- Jitter / corruption proxy ---------- */
let corruptNext = false;
let jitterLog = [];

const proxy = new WebSocketServer({ host: HOST, port: PROXY_PORT });
proxy.on('connection', (client, req) => {
  console.log('[PROXY] WebSocket client connected');
  jitterLog = [];
  corruptNext = false;

  const server = new WebSocket(`ws://${HOST}:${UPSTREAM_PORT}${req.url}`);
  const queue = [];
  let step = 0;
  let busy = false;
  let timer;

  // FIFO "slow link": one frame in flight at a time, so ordering is preserved
  // and each frame is held for its own full Fibonacci delay.
  function pump() {
    if (busy || !queue.length) return;
    busy = true;
    const raw = queue.shift();
    const delayMs = fibonacciDelay(++step);
    const startedAt = Date.now();
    console.log(`[JITTER] Fibonacci step=${step} delay=${delayMs}ms`);
    timer = setTimeout(() => {
      if (client.readyState === WebSocket.OPEN) {
        jitterLog.push({ step, delayMs, heldMs: Date.now() - startedAt });
        client.send(maybeCorrupt(raw));
      }
      busy = false;
      pump();
    }, delayMs);
  }

  server.on('message', (data) => { queue.push(data.toString()); pump(); });
  client.on('message', (data) => server.readyState === WebSocket.OPEN && server.send(data.toString()));
  client.on('close', () => { clearTimeout(timer); server.close(); });
  server.on('close', () => client.close());
  server.on('error', (err) => console.error('[PROXY] upstream error', err.message));
});

function maybeCorrupt(raw) {
  if (!corruptNext) return raw;
  corruptNext = false;
  console.log('[CORRUPTION] Injected balance=1e+7');
  return JSON.stringify({ ...JSON.parse(raw), balance: '1e+7' });
}

/* ---------- Static app + test control ---------- */
const app = express();
app.use(express.static(path.join(__dirname, '..', 'public')));

// Arms the proxy, then has upstream publish one ordinary (valid) update for it to mutate.
app.post('/control/corrupt', (_req, res) => {
  corruptNext = true;
  for (const socket of upstream.clients) socket.send(activeTarget(++socket.seq));
  res.json({ armed: true });
});
app.get('/control/jitter-log', (_req, res) => res.json(jitterLog));

app.listen(HTTP_PORT, HOST, () => console.log(`[SERVER] App on http://${HOST}:${HTTP_PORT}`));

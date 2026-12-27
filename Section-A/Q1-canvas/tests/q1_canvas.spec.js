const { test, expect } = require('@playwright/test');

const BREAKER = { maxRetries: 5, tolerancePx: 1, minSettleMs: 30 };
const RACE = { minMs: 30, maxMs: 100 };

/*
 * Runs in the browser. Locates the target purely from canvas pixels.
 * No target locator, no app state, no timers: everything is driven by requestAnimationFrame.
 */
function installVision() {
  const canvas = document.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const nextFrame = () => new Promise(requestAnimationFrame);

  function sample() {
    const { width, height } = canvas;
    const data = ctx.getImageData(0, 0, width, height).data;
    let active = 0, gray = 0, sumX = 0, sumY = 0;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      if (r < 20 && Math.abs(g - 200) < 12 && Math.abs(b - 83) < 12) {
        const p = i / 4;
        active++;
        sumX += p % width;
        sumY += Math.floor(p / width);
      } else if (r === 128 && g === 128 && b === 128) gray++;
    }
    return {
      gray: gray / (width * height) > 0.9,
      heartbeat: data[data.length - 4],
      target: active > 500 ? { x: Math.round(sumX / active), y: Math.round(sumY / active) } : null,
    };
  }

  async function detectTransition(maxMs) {
    const startedAt = performance.now();
    let sawGray = false;
    while (performance.now() - startedAt < maxMs) {
      await nextFrame();
      const s = sample();
      if (s.gray && !sawGray) {
        sawGray = true;
        console.log('[CANVAS] Gray/loading state detected');
      }
      if (s.target && sawGray) {
        console.log('[CANVAS] Active pixel transition detected');
        console.log(`[CANVAS] Target coordinates: x=${s.target.x}, y=${s.target.y}`);
        return { ...s, detectedAt: performance.now(), sawGray };
      }
    }
    throw new Error('No gray->active transition seen');
  }

  /* Passes only when two consecutive painted frames agree on the position. */
  async function circuitBreaker(first, { maxRetries, tolerancePx, minSettleMs }) {
    let previous = first;
    let retries = 0;
    const recoveries = [];
    while (retries <= maxRetries) {
      await nextFrame();
      const current = sample();
      let fault = null;
      if (current.heartbeat === previous.heartbeat) fault = 'stale frame (no repaint)';
      else if (!current.target) fault = 'target missing';
      else if (Math.hypot(current.target.x - previous.target.x, current.target.y - previous.target.y) > tolerancePx) {
        fault = `target moved (${previous.target.x},${previous.target.y}) -> (${current.target.x},${current.target.y})`;
      }
      if (fault) {
        retries++;
        recoveries.push(fault);
        console.log(`[CIRCUIT] Recovery ${retries}: ${fault}; recomputing`);
        if (current.target) previous = current;
        continue;
      }
      previous = current;
      // Stable, but hold until the lower edge of the race window (frame-synced, no sleep).
      if (performance.now() - first.detectedAt < minSettleMs) continue;
      console.log(`[CIRCUIT] Frame validation passed at x=${current.target.x}, y=${current.target.y}`);
      const rect = canvas.getBoundingClientRect(); // only maps canvas pixels to mouse coordinates
      return {
        state: 'CLOSED', retries, recoveries, target: current.target,
        page: { x: rect.left + current.target.x, y: rect.top + current.target.y },
      };
    }
    console.log(`[CIRCUIT] OPEN after ${maxRetries} retries; interaction blocked`);
    return { state: 'OPEN', retries, recoveries };
  }

  window.__vision = { detectTransition, circuitBreaker };
}

/* CDP observes the browser's real socket; the proxy (server side) does delay and mutation. */
async function observeWebSocket(page) {
  const cdp = await page.context().newCDPSession(page);
  const seen = { cdp, url: null, handshake: null, frames: [] };
  await cdp.send('Network.enable');
  cdp.on('Network.webSocketCreated', (e) => {
    seen.url = e.url;
    console.log(`[CDP] WebSocket connection detected ${e.url}`);
  });
  cdp.on('Network.webSocketHandshakeResponseReceived', (e) => { seen.handshake = e.response.status; });
  cdp.on('Network.webSocketFrameReceived', (e) => {
    seen.frames.push({ at: e.timestamp * 1000, data: JSON.parse(e.response.payloadData) });
    console.log(`[CDP] Frame received ${e.response.payloadData}`);
  });
  return seen;
}

async function openApp(page, url = '/') {
  page.on('console', (m) => console.log(m.text()));
  const socket = await observeWebSocket(page);
  await page.goto(url);
  await page.evaluate(installVision);
  return socket;
}

/*
 * Trusted input over CDP. The events are queued in order without awaiting each reply,
 * because six sequential round trips can overrun the race window.
 */
async function hoverDragClick(cdp, { x, y }) {
  const send = (type, px, buttons) => cdp.send('Input.dispatchMouseEvent', {
    type, x: px, y, buttons,
    button: type === 'mouseMoved' && !buttons ? 'none' : 'left',
    clickCount: type === 'mouseMoved' ? 0 : 1,
  });
  await Promise.all([
    send('mouseMoved', x, 0),       // hover
    send('mousePressed', x, 1),
    send('mouseMoved', x + 15, 1),  // drag exactly +15px on X
    send('mouseReleased', x + 15, 0),
    send('mousePressed', x + 15, 1), // click where the target now is
    send('mouseReleased', x + 15, 0),
  ]);
}

/* Circuit breaker wraps the interaction layer: no input is sent unless it stays CLOSED. */
async function guardedInteraction(page, cdp, detected) {
  const breaker = await page.evaluate(
    ([first, options]) => window.__vision.circuitBreaker(first, options),
    [detected, BREAKER],
  );
  if (breaker.state === 'CLOSED') await hoverDragClick(cdp, breaker.page);
  return breaker;
}

test('Q1: jitter, pixel detection, race, self-healing, corrupted state', async ({ page, request }) => {
  const socket = await openApp(page);

  const detected = await page.evaluate(() => window.__vision.detectTransition(60_000));
  const breaker = await guardedInteraction(page, socket.cdp, detected);
  expect(breaker.state).toBe('CLOSED');

  const events = await page.evaluate(() => window.__appState.interactions);
  console.log('[ACTION] Hover\n[ACTION] Drag +15px X\n[ACTION] Click');
  const latency = (type) => events.find((e) => e.type === type).at - detected.detectedAt;
  expect(events.map((e) => e.type)).toEqual(['hover', 'drag', 'click']);
  expect(events.every((e) => e.trusted)).toBe(true);
  expect(events[1].dx).toBe(15);
  console.log(`[RACE] Detection -> first interaction: ${latency('hover').toFixed(1)}ms`);
  console.log(`[RACE] Detection -> click complete: ${latency('click').toFixed(1)}ms`);
  expect(latency('hover')).toBeGreaterThanOrEqual(RACE.minMs);
  expect(latency('click')).toBeLessThanOrEqual(RACE.maxMs);

  // Self-healing really happened: the first coordinates were stale.
  expect(breaker.recoveries.some((r) => r.startsWith('target moved'))).toBe(true);
  expect(breaker.retries).toBeLessThanOrEqual(BREAKER.maxRetries);
  expect(breaker.target).not.toEqual(detected.target);

  // Jitter: the schedule the proxy applied, cross-checked against browser-side CDP timestamps.
  const jitter = await (await request.get('/control/jitter-log')).json();
  const expected = [1000, 1000, 2000, 3000, 5000, 8000, 8000];
  expect(jitter.map((j) => j.delayMs)).toEqual(expected);
  for (const j of jitter) expect(j.heldMs).toBeGreaterThanOrEqual(j.delayMs - 20);
  const gaps = socket.frames.slice(1).map((f, i) => f.at - socket.frames[i].at);
  console.log(`[CDP] Inter-frame gaps (ms): ${gaps.map(Math.round).join(', ')}`);
  gaps.forEach((gap, i) => expect(gap).toBeGreaterThanOrEqual(expected[i + 1] - 100));
  expect(socket.url).toContain(':3001');
  expect(socket.handshake).toBe(101);

  // Corruption
  const balanceBefore = await page.evaluate(() => window.__appState.balance);
  expect((await request.post('/control/corrupt')).ok()).toBe(true);
  await page.waitForFunction(() => window.__appState.error, null, { polling: 'raf', timeout: 30_000 });
  const after = await page.evaluate(() => window.__appState);
  expect(socket.frames.at(-1).data.balance).toBe('1e+7');
  expect(after.error).toMatchObject({ name: 'StateValidationError', code: 'INVALID_NUMERIC_STATE', field: 'balance', received: '1e+7' });
  expect(after.phase).toBe('error');
  expect(after.balance).toBe(balanceBefore);
  // The boundary is also visible on the canvas itself.
  const pixel = await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => {
    resolve([...document.querySelector('canvas').getContext('2d').getImageData(5, 200, 1, 1).data]);
  })));
  expect(pixel).toEqual([176, 0, 32, 255]);
  console.log('[ASSERT] Corrupted mathematical state rejected');

  await page.screenshot({ path: 'artifacts/error-boundary.png' });
  console.log('[RESULT] Q1 PASS');
});

test('Q1: circuit breaker opens when the target never settles', async ({ page }) => {
  const socket = await openApp(page, '/?scenario=unstable');
  const detected = await page.evaluate(() => window.__vision.detectTransition(30_000));
  const breaker = await guardedInteraction(page, socket.cdp, detected);
  expect(breaker.state).toBe('OPEN');
  expect(breaker.retries).toBe(BREAKER.maxRetries + 1); // first try + 5 retries, then trip
  expect(await page.evaluate(() => window.__appState.interactions)).toEqual([]);
  console.log('[RESULT] Bounded retry verified PASS');
});

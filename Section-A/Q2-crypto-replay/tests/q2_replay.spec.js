const crypto = require('crypto');
const { test, expect } = require('@playwright/test');
const { createApp, HOST, PORT } = require('../server/server');
const { signRequest, localMicroTimestamp } = require('../server/signing');

const REPLAY_WINDOW_MS = 150;
const secret = crypto.randomBytes(32).toString('hex'); // fresh every run, never sent over HTTP
const replayProtection = process.env.DEMO_VULNERABLE !== '1';

let server;
let api;

test.beforeAll(async ({ playwright }) => {
  server = createApp({ secret, replayProtection }).listen(PORT, HOST);
  await new Promise((resolve, reject) => server.once('listening', resolve).once('error', reject));
  api = await playwright.request.newContext({ baseURL: `http://${HOST}:${PORT}` });
});

test.afterAll(async () => {
  await api?.dispose();
  server?.close();
});

/** POST, then pull every chained value out of the response. */
async function createTransaction() {
  const response = await api.post('/transactions');
  expect(response.status(), 'POST succeeded').toBe(201);
  const transactionId = response.headers()['x-transaction-id'];
  expect(transactionId, 'transaction ID header').toBeTruthy();
  const { challengeToken, serverTimestamp, salt } = await response.json();
  expect(challengeToken, 'challenge token').toMatch(/^[0-9a-f]{64}$/);
  expect(Number.isNaN(Date.parse(serverTimestamp)), 'server timestamp').toBe(false);
  expect(salt, 'salt').toMatch(/^[0-9a-f]{32}$/);
  return { transactionId, challengeToken, serverTimestamp, salt };
}

/** Serialise the body once, then sign and send that exact string. */
function buildSignedPut(chain) {
  const rawBody = JSON.stringify({
    amount: (crypto.randomInt(100, 1_000_000) / 100).toFixed(2),
    reference: crypto.randomUUID(),
    action: 'APPROVE',
  });
  const microTimestamp = localMicroTimestamp();
  const mac = signRequest(secret, { ...chain, microTimestamp, rawBody });
  return Object.freeze({
    url: `/transactions/${chain.transactionId}`,
    headers: Object.freeze({
      'Content-Type': 'application/json',
      'X-Frugal-Timestamp': microTimestamp,
      'X-Frugal-Salt': chain.salt,
      'X-Frugal-Mac': mac,
    }),
    rawBody,
  });
}

const send = (request) =>
  api.put(request.url, { headers: request.headers, data: Buffer.from(request.rawBody) });

test('Q2: chained HMAC-SHA512 update is accepted once and its replay is rejected', async () => {
  const chain = await createTransaction();
  console.log(`[CHAIN] Transaction ID: ${chain.transactionId}`);
  console.log('[CHAIN] Challenge token received');
  console.log(`[CHAIN] Server timestamp: ${chain.serverTimestamp}`);
  console.log(`[CHAIN] Salt: ${chain.salt}`);

  const request = buildSignedPut(chain);
  expect(request.headers['X-Frugal-Mac']).toMatch(/^[0-9a-f]{128}$/);
  console.log('[HMAC] Algorithm: HMAC-SHA512');
  console.log(`[HMAC] Microsecond timestamp: ${request.headers['X-Frugal-Timestamp']}`);
  console.log(`[HMAC] X-Frugal-Mac generated dynamically: ${request.headers['X-Frugal-Mac'].slice(0, 24)}...`);

  const first = await send(request);
  const firstCompletedAt = performance.now();
  // Critical window: nothing (no logging, no parsing) between completion and replay.
  const dispatchedAfter = performance.now() - firstCompletedAt;
  const replay = await send(request); // same object: same URL, bytes, timestamp, salt and MAC
  const elapsed = performance.now() - firstCompletedAt;

  console.log(`[PUT] Initial authenticated update: ${first.status()}`);
  console.log(`[REPLAY] dispatched after ${dispatchedAfter.toFixed(3)}ms`);
  console.log(`[REPLAY] elapsed=${elapsed.toFixed(2)}ms (first PUT completed -> replay response)`);
  console.log('[REPLAY] Same request object reused: URL, body, timestamp, salt and MAC unchanged');
  console.log(`[REPLAY] Response: ${replay.status()}`);

  if (replay.ok()) {
    console.error('[SECURITY ALERT] HIGH-RISK DATA-MUTATION VULNERABILITY');
    console.error('Replay request was accepted by the backend.');
  }

  expect(first.status(), 'first PUT succeeds').toBe(200);
  expect(elapsed, 'replay inside window').toBeLessThanOrEqual(REPLAY_WINDOW_MS);
  expect(replay.status(), 'replay rejected').toBe(409);
  expect(await replay.json()).toMatchObject({ error: 'REPLAY_DETECTED' });

  const stored = await (await api.get(request.url)).json();
  expect(stored.version, 'mutated exactly once').toBe(1);
  expect(stored.data).toEqual(JSON.parse(request.rawBody));
  console.log(`[ASSERT] Replay protection verified, state version=${stored.version}`);
  console.log('[RESULT] Q2 PASS');
});

test('Q2 control: a tampered body fails HMAC verification', async () => {
  const chain = await createTransaction();
  const request = buildSignedPut(chain);
  const tampered = { ...request, rawBody: request.rawBody.replace(/"amount":"[\d.]+"/, '"amount":"999999.99"') };
  expect(tampered.rawBody).not.toBe(request.rawBody);

  const response = await send(tampered);
  expect(response.status()).toBe(401);
  expect(await response.json()).toMatchObject({ error: 'INVALID_MAC' });
  expect((await (await api.get(request.url)).json()).version).toBe(0);
  console.log('[ASSERT] Tampered body rejected with 401, state unchanged');
});

const crypto = require('crypto');
const express = require('express');
const { signRequest } = require('./signing');

const HOST = '127.0.0.1';
const PORT = 3100;
const MAX_CLOCK_SKEW_MS = 5 * 60 * 1000;
const TIMESTAMP_FORMAT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}[+-]\d{2}:\d{2}$/;

const fail = (res, status, error, message) => {
  console.log(`[SERVER] Rejected ${status} ${error}`);
  return res.status(status).json({ error, message });
};

function macMatches(expectedHex, receivedHex) {
  if (!/^[0-9a-f]{128}$/.test(receivedHex)) return false; // 64 bytes as hex
  return crypto.timingSafeEqual(Buffer.from(expectedHex, 'hex'), Buffer.from(receivedHex, 'hex'));
}

function parseUpdate(rawBody) {
  try {
    const body = JSON.parse(rawBody);
    const valid = /^\d+\.\d{2}$/.test(body.amount) && typeof body.reference === 'string' && body.action === 'APPROVE';
    return valid ? body : null;
  } catch {
    return null;
  }
}

/**
 * @param secret shared HMAC key, provisioned out of band; never sent over HTTP.
 * @param replayProtection false ONLY to demonstrate that the test detects a vulnerable backend.
 */
function createApp({ secret, replayProtection = true }) {
  const app = express();
  const transactions = new Map();
  const processedRequests = new Set();

  app.get('/health', (_req, res) => res.json({ status: 'UP' }));

  app.post('/transactions', (_req, res) => {
    const id = crypto.randomUUID();
    const tx = {
      challengeToken: crypto.randomBytes(32).toString('hex'),
      serverTimestamp: new Date().toISOString(),
      salt: crypto.randomBytes(16).toString('hex'),
      status: 'CREATED',
      version: 0, // incremented on every mutation
      data: null,
    };
    transactions.set(id, tx);
    console.log(`[SERVER] Created transaction ${id}`);
    res.status(201).set('X-Transaction-Id', id).json({
      challengeToken: tx.challengeToken,
      serverTimestamp: tx.serverTimestamp,
      salt: tx.salt,
      status: tx.status,
    });
  });

  // express.raw keeps the exact bytes that were signed.
  app.put('/transactions/:id', express.raw({ type: 'application/json' }), (req, res) => {
    const { id } = req.params;
    const tx = transactions.get(id);
    if (!tx) return fail(res, 404, 'UNKNOWN_TRANSACTION', 'Transaction does not exist');

    const mac = req.get('X-Frugal-Mac');
    const microTimestamp = req.get('X-Frugal-Timestamp');
    const salt = req.get('X-Frugal-Salt');
    if (!mac || !microTimestamp || !salt || !Buffer.isBuffer(req.body)) {
      return fail(res, 400, 'MISSING_AUTHENTICATION', 'MAC, timestamp, salt and JSON body are required');
    }
    const age = Math.abs(Date.now() - Date.parse(microTimestamp));
    if (!TIMESTAMP_FORMAT.test(microTimestamp) || !(age <= MAX_CLOCK_SKEW_MS)) {
      return fail(res, 401, 'INVALID_TIMESTAMP', 'Timestamp is malformed or outside the allowed window');
    }

    const rawBody = req.body.toString('utf8');
    // Challenge, server timestamp and salt come from server state, not from the client.
    const expected = signRequest(secret, {
      transactionId: id,
      challengeToken: tx.challengeToken,
      serverTimestamp: tx.serverTimestamp,
      microTimestamp,
      salt: tx.salt,
      rawBody,
    });
    if (salt !== tx.salt || !macMatches(expected, mac)) {
      return fail(res, 401, 'INVALID_MAC', 'Authentication failed');
    }

    // Check and record run synchronously, so two concurrent copies cannot both pass.
    const replayKey = `${id}|${microTimestamp}|${mac}`;
    if (replayProtection && processedRequests.has(replayKey)) {
      return fail(res, 409, 'REPLAY_DETECTED', 'Duplicate authenticated request rejected');
    }

    const update = parseUpdate(rawBody);
    if (!update) return fail(res, 422, 'INVALID_UPDATE', 'Body failed validation');

    processedRequests.add(replayKey);
    tx.data = update;
    tx.status = 'APPROVED';
    tx.version += 1;
    console.log(`[SERVER] Applied update, version=${tx.version}`);
    res.json({ status: tx.status, version: tx.version });
  });

  // TEST-ONLY: lets the test verify how many times state was mutated. Returns no secrets.
  app.get('/transactions/:id', (req, res) => {
    const tx = transactions.get(req.params.id);
    if (!tx) return fail(res, 404, 'UNKNOWN_TRANSACTION', 'Transaction does not exist');
    res.json({ status: tx.status, version: tx.version, data: tx.data });
  });

  return app;
}

if (require.main === module) {
  // Standalone mode (manual exploration). The test starts its own instance.
  const secret = process.env.FRUGAL_SHARED_SECRET || crypto.randomBytes(32).toString('hex');
  createApp({ secret }).listen(PORT, HOST, () => console.log(`[SERVER] http://${HOST}:${PORT}`));
}

module.exports = { createApp, HOST, PORT };

const crypto = require('crypto');

/**
 * Canonical message: fixed field order, one field per line.
 * The raw body is last, so newlines inside it cannot shift any other field.
 */
function canonicalMessage({ transactionId, challengeToken, serverTimestamp, microTimestamp, salt, rawBody }) {
  return [
    'FRUGAL-HMAC-V1',
    'PUT',
    `/transactions/${transactionId}`,
    challengeToken,
    serverTimestamp,
    microTimestamp,
    salt,
    rawBody,
  ].join('\n');
}

function signRequest(secret, fields) {
  return crypto.createHmac('sha512', secret).update(canonicalMessage(fields), 'utf8').digest('hex');
}

/** Local time with microsecond digits and UTC offset, e.g. 2026-12-26T14:00:01.123456+05:30 */
function localMicroTimestamp() {
  const micros = Math.floor((performance.timeOrigin + performance.now()) * 1000);
  const date = new Date(Math.floor(micros / 1000));
  const pad = (n, width = 2) => String(n).padStart(width, '0');
  const offset = -date.getTimezoneOffset();
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}` +
    `.${pad(micros % 1_000_000, 6)}` +
    `${offset < 0 ? '-' : '+'}${pad(Math.floor(Math.abs(offset) / 60))}:${pad(Math.abs(offset) % 60)}`
  );
}

module.exports = { canonicalMessage, signRequest, localMicroTimestamp };

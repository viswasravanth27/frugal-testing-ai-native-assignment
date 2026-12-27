# Q2: Cryptographic replay testing, stateful nonces and request chaining

## Purpose
Show that a chained, HMAC-SHA512 authenticated update is applied exactly once, and that an identical replay is rejected.

## Why a local mock server
Public gateways such as Restful Booker issue no challenge nonces, verify no custom HMAC and have no replay protection, so they cannot test this behaviour.

## Requirement mapping
| Requirement | Where |
|---|---|
| POST returns transaction ID in a header | `X-Transaction-Id`, read by `createTransaction()` |
| Challenge, server timestamp, salt extracted | `createTransaction()` |
| HMAC-SHA512 `X-Frugal-Mac` | `server/signing.js`, `buildSignedPut()` |
| Microsecond localized timestamp | `localMicroTimestamp()` |
| Identical replay within 150 ms | same frozen request object sent twice |
| Replay rejected with 409 | `processedRequests` in `server/server.js` |
| High-risk alert on 200/201 | test, `if (replay.ok())` |
| Single mutation | `version` checked through the test-only GET |

## Architecture and layout
```
Playwright APIRequestContext  --HTTP-->  Express mock on 127.0.0.1:3100 (in-memory state)

server/server.js       API, verification, replay store
server/signing.js      canonical message, HMAC, timestamp (shared by client and server)
tests/q2_replay.spec.js  starts the server, runs the chain and assertions
artifacts/             place for your saved output
```

## Install and run (Windows PowerShell)
```
npm.cmd install
npm.cmd test
```
No browser download is needed. Port 3100 must be free. `npm.cmd start` runs the server alone for manual exploration (set `FRUGAL_SHARED_SECRET` to sign your own requests).

## HMAC construction
`X-Frugal-Mac = hex(HMAC-SHA512(sharedSecret, message))`, where `message` is these lines joined with `\n`:
```
FRUGAL-HMAC-V1
PUT
/transactions/<transactionId>
<challengeToken>
<serverTimestamp>
<microTimestamp>
<salt>
<rawBody>
```
The body is serialized once; the same string is signed and sent, and the server verifies the raw bytes.
The shared secret is random per test run, passed to the server in-process and never sent over HTTP. In a real system it would be provisioned to the client out of band.

## Dynamic state chaining
The ID (header), challenge, server timestamp and salt from POST all feed the PUT signature. The server recomputes it from its own stored copies.

## Replay detection
After MAC verification the server looks up `transactionId | timestamp | MAC`. A hit returns `409 REPLAY_DETECTED` without touching state. Lookup and insert happen with no `await` in between.
The store is in memory, so it resets on restart. A production service would use a shared store with expiry.

## 150 ms timing
The timer starts when the first PUT response arrives and stops when the replay response arrives, which is stricter than timing only the dispatch. There are no sleeps or timers. The assignment's "within exactly 150 ms" is treated as an upper bound.

## Demonstrating the security alert
This disables replay protection, so the main test is **meant to fail**:
```
$env:DEMO_VULNERABLE="1"; npm.cmd test
Remove-Item Env:DEMO_VULNERABLE
```

## Expected output (values differ each run)
```
[CHAIN] Transaction ID: <uuid>
[CHAIN] Challenge token received
[CHAIN] Server timestamp: <ISO time>
[CHAIN] Salt: <hex>
[HMAC] Algorithm: HMAC-SHA512
[HMAC] X-Frugal-Mac generated dynamically: <hex>...
[PUT] Initial authenticated update: 200
[REPLAY] elapsed=<n>ms (first PUT completed -> replay response)
[REPLAY] Response: 409
[ASSERT] Replay protection verified, state version=1
[RESULT] Q2 PASS
[ASSERT] Tampered body rejected with 401, state unchanged
2 passed
```

## Security significance
A valid signature proves who sent a request, not that it is new. Without replay protection, a captured payment request could be applied again.

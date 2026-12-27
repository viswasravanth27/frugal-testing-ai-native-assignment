# Frugal Testing Q1: Canvas + WebSocket resilience test

## Purpose
Automate a canvas-only UI whose data arrives over a slow, corruptible WebSocket, using Node.js and Playwright against a local, deterministic testbed.

## Architecture
```
Browser (canvas app) <--ws:3001--> Jitter/corruption proxy <--ws:3002--> Upstream state server
        ^  CDP Network events                    (HTTP app + test control on :3000)
    Playwright test
```
`page.route` is not used for frame manipulation: delay and mutation happen in a real local proxy. CDP is used only to observe the browser's socket.
All three servers run in one Node process (`server/server.js`).

## Installation (Windows / VS Code, Node 20+)
```
npm install
npx playwright install chromium
```

## Run
```
npm test              # headless (starts the server itself)
npm run test:headed   # visible browser, use this for the video
```
Ports 3000-3002 must be free, so stop any `npm start` first.
To use an already installed Chromium, set `CHROMIUM_PATH`.
The main test takes about 40 s because of the injected delays.

## WebSocket jitter
Delay = `min(1000 ms x Fibonacci(step), 8000 ms)`: 1000, 1000, 2000, 3000, 5000, 8000, 8000.
The proxy holds frames in a FIFO queue, one at a time, so order is preserved. The test checks the proxy's log (`/control/jitter-log`) and the CDP frame timestamps.

## Canvas pixel detection
A `requestAnimationFrame` loop reads `getImageData()`. It first requires a mostly gray canvas, then finds the green target pixels and takes their centroid.
No target locator, app state, sleeps or visibility polling are used for detection. `getBoundingClientRect()` is used only to convert canvas pixels to mouse coordinates.

## Race
Hover, +15px drag and click are trusted mouse input sent with CDP `Input.dispatchMouseEvent`, queued in order to avoid per-event round trips. Latency is measured with `performance.now()` from the detection frame to the events received by the app. Asserted: first interaction >= 30 ms, completed click <= 100 ms.

## Circuit breaker
The target moves one frame after it first appears, so the first coordinates are stale on purpose.
The breaker needs two consecutive repainted frames (a heartbeat pixel changes on each repaint) with the same position. Otherwise it logs the fault and recomputes, up to 5 retries, then opens. It wraps the interaction layer (`guardedInteraction`), so an open breaker sends no input. A second test proves the open state with a target that never settles.

## Corrupted state
`POST /control/corrupt` makes the proxy rewrite the next valid update to `balance: "1e+7"`. The app accepts only plain fixed-point strings such as `10000.00`. Anything else throws `StateValidationError`; the exception boundary around every frame latches `{name, code, field, received, seq}`, keeps the last valid balance and paints a red error screen.

## Expected output
`[JITTER]`, `[CDP]`, `[CANVAS]`, `[CIRCUIT]`, `[ACTION]`, `[RACE]`, `[CORRUPTION]`, `[APP]`, `[ASSERT]`, `[RESULT] Q1 PASS`, then `2 passed`.

## Why this satisfies Q1
| Requirement | Evidence |
|---|---|
| Socket hook and Fibonacci jitter | proxy log, CDP frames, delay assertions |
| Pixel-state detection | rAF + `getImageData()`, no target locator |
| Race window | measured latency assertions |
| Self-healing | stale first position is detected and recomputed; bounded retries |
| Corrupted math state | error boundary and unchanged balance asserted |

Note: latency depends on the machine. Close heavy apps before recording.

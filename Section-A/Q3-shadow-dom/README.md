# Q3: Closed Shadow DOM pathfinding and accessibility-tree prompt

## Objective
1. Locate a button nested behind a closed shadow boundary, despite class names that change on every load.
2. Provide a system prompt that makes an LLM locate targets from accessibility-tree properties only.

## The closed-root limitation
`attachShadow({ mode: 'closed' })` makes `element.shadowRoot` return `null`, and `querySelector` never crosses any shadow boundary. After a closed root is created, ordinary page JavaScript cannot reach it unless the code that created it shared the reference.

## Strategy: instrument before creation
`page.addInitScript` patches `Element.prototype.attachShadow` before application scripts run and stores each root in a `WeakMap`. This is a test-harness technique that needs control of page startup. It does **not** make arbitrary closed roots public. The control test shows that a late hook finds nothing.

(Privileged tooling such as the Chrome DevTools Protocol can inspect closed roots. This solution deliberately stays with page JavaScript plus early instrumentation.)

## Resilient discovery
The target is defined by meaning: an enabled, visible `button` inside a `group` that also contains an `aria-live` region. Exactly one match is required. Traversal uses `children` and the registry, and returns a path:
`document -> enterprise-portal -> open-shadow-root -> payment-terminal -> closed-shadow-root -> security-sandbox -> open-shadow-root -> role=group -> role=button -> geometry`

## Regenerated classes and forbidden strategies
The server regenerates host classes, IDs and labels per load. While discovery runs, the APIs for IDs, classes, selectors, XPath and text are replaced with traps that record and throw. A probe confirms the traps are live. This covers the APIs listed in `runWithForbiddenApiTraps`.
Custom element names appear in the reported path and are asserted by the test, but discovery does not select by them.

## Test architecture
```
tests/q3_shadow.spec.js  starts server/server.js on 127.0.0.1:3200, installs the hook,
                         discovers, clicks, reloads, repeats; then runs the control
```

## Accessibility-tree prompt
`artifacts/accessibility-system-prompt.md` defines input, forbidden evidence, an ordered reasoning procedure, scoring, failure states and a JSON output with a short auditable reasoning summary.
It is a design artifact: **the automated test does not run it against an LLM or read the OS accessibility tree.** The discovery code works on the DOM with ARIA semantics, which is a different layer. `nsIAccessible` is a Gecko interface, referenced conceptually.

## Install and run (Windows PowerShell)
```
npm.cmd install
npx.cmd playwright install chromium
npm.cmd test
```
`npm.cmd run test:headed` shows the browser. Port 3200 must be free.

## Expected output (classes and geometry differ)
```
[SHADOW] Instrumentation installed before application initialization
[SHADOW] open root captured: <enterprise-portal>
[SHADOW] closed root captured: <payment-terminal>
[SHADOW] open root captured: <security-sandbox>
[OBFUSCATION] First host classes: ...
[DISCOVERY] Target located through resilient traversal
[OBFUSCATION] Second host classes: ...
[ASSERT] Closed-boundary traversal verified
[ASSERT] Reload-resistant discovery verified
[RESULT] Q3 PASS
[CONTROL] Late hook: closed shadowRoot is null, target not reachable
2 passed
```

## Limitations
- Requires a hook installed before the app starts; not usable on an already loaded page.
- A hostile page could restore or bypass `attachShadow` (for example through a fresh iframe realm).
- Declarative shadow DOM (`<template shadowrootmode>`) does not call `attachShadow`.
- The semantic rule fails on purpose if two controls match it.

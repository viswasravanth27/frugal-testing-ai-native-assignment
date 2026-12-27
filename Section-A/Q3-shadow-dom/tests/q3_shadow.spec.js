const { test, expect } = require('@playwright/test');
const { createApp, HOST, PORT } = require('../server/server');

const URL = `http://${HOST}:${PORT}/`;
if (process.env.CHROMIUM_PATH) test.use({ launchOptions: { executablePath: process.env.CHROMIUM_PATH } });

let server;
test.beforeAll(async () => {
  server = createApp().listen(PORT, HOST);
  await new Promise((resolve, reject) => server.once('listening', resolve).once('error', reject));
});
test.afterAll(() => server?.close());

/* Runs before any page script: keeps a reference to every root as it is created. */
function instrumentAttachShadow() {
  const roots = new WeakMap(); // host -> { root, mode }
  const original = Element.prototype.attachShadow;
  Element.prototype.attachShadow = function (init) {
    const root = original.call(this, init);
    roots.set(this, { root, mode: init.mode });
    console.log(`[SHADOW] ${init.mode} root captured: <${this.localName}>`);
    return root;
  };
  window.__shadowRegistry = Object.freeze({ get: (host) => roots.get(host) });
}

/*
 * Runs in the page. Target definition (accessibility semantics only):
 * an enabled, visible button inside a group that also owns an aria-live region.
 * Never reads IDs, classes, text or XPath.
 */
function findTargetThroughInstrumentedShadowTree() {
  const role = (el) => el.getAttribute('role') || (el.localName === 'button' ? 'button' : null);
  const enabled = (el) => !el.disabled && el.getAttribute('aria-disabled') !== 'true';
  const visible = (el) => {
    const box = el.getBoundingClientRect();
    return box.width > 0 && box.height > 0 && el.checkVisibility({ visibilityProperty: true });
  };
  const hasLiveSibling = (el) => el.parentElement !== null && role(el.parentElement) === 'group' &&
    Array.from(el.parentElement.children).some((s) => s !== el && s.hasAttribute('aria-live'));

  const matches = [];
  (function walk(node, trail) {
    for (const el of node.children) {
      if (role(el) === 'button' && enabled(el) && visible(el) && hasLiveSibling(el)) {
        matches.push({ el, trail });
      }
      const entry = window.__shadowRegistry?.get(el);
      // Without instrumentation only open roots are reachable.
      const root = entry?.root ?? el.shadowRoot;
      if (root) walk(root, [...trail, { host: el.localName, mode: entry?.mode ?? 'open' }]);
      walk(el, trail);
    }
  })(document.body, []);

  if (matches.length !== 1) return { found: false, candidates: matches.length };
  const [{ el, trail }] = matches;
  const box = el.getBoundingClientRect();
  window.__target = el;
  return {
    found: true,
    trail,
    center: { x: box.x + box.width / 2, y: box.y + box.height / 2 },
    path: ['document', ...trail.flatMap((s) => [s.host, `${s.mode}-shadow-root`]), 'role=group', 'role=button',
      `geometry=(${[box.x, box.y, box.width, box.height].map(Math.round).join(',')})`].join(' -> '),
  };
}

/*
 * Runs discovery while every forbidden API is booby-trapped, and records any use.
 * The probe at the end proves the traps really fire.
 */
function runWithForbiddenApiTraps(discoverySource) {
  const used = [];
  const restore = [];
  const trap = (owner, name) => {
    const original = Object.getOwnPropertyDescriptor(owner, name);
    if (!original) return;
    const report = () => { used.push(name); throw new Error(`Forbidden API: ${name}`); };
    Object.defineProperty(owner, name, original.get ? { configurable: true, get: report } : { configurable: true, value: report });
    restore.push(() => Object.defineProperty(owner, name, original));
  };
  ['id', 'className', 'classList', 'innerHTML', 'matches', 'closest', 'querySelector', 'querySelectorAll',
    'getElementsByClassName'].forEach((n) => trap(Element.prototype, n));
  ['querySelector', 'querySelectorAll', 'getElementById', 'evaluate', 'createExpression',
    'getElementsByClassName'].forEach((n) => trap(Document.prototype, n));
  ['querySelector', 'querySelectorAll', 'getElementById'].forEach((n) => trap(DocumentFragment.prototype, n));
  trap(Node.prototype, 'textContent');
  trap(Node.prototype, 'nodeValue');
  trap(HTMLElement.prototype, 'innerText');
  const getAttribute = Element.prototype.getAttribute;
  Element.prototype.getAttribute = function (name) {
    if (name === 'id' || name === 'class') { used.push(`getAttribute(${name})`); throw new Error('Forbidden attribute'); }
    return getAttribute.call(this, name);
  };
  restore.push(() => { Element.prototype.getAttribute = getAttribute; });

  let result;
  let violations;
  let trapsArmed = false;
  try {
    result = (0, eval)(`(${discoverySource})`)();
    violations = [...used];
    try { void document.body.id; } catch { trapsArmed = true; }
  } finally {
    restore.forEach((undo) => undo());
  }
  return { ...result, violations, trapsArmed };
}

const discover = (page) =>
  page.evaluate(runWithForbiddenApiTraps, findTargetThroughInstrumentedShadowTree.toString());

/* Logging/assertion only: the values are never passed to discovery. */
const hostClasses = (page) => page.evaluate(() => {
  const reg = window.__shadowRegistry;
  const portal = document.body.getElementsByTagName('enterprise-portal')[0];
  const terminal = reg.get(portal).root.lastElementChild;
  const sandbox = reg.get(terminal).root.firstElementChild;
  return [portal, terminal, sandbox].map((el) => el.className);
});

test('Q3: locate a target through a closed boundary across regenerated classes', async ({ page }) => {
  const captured = [];
  page.on('console', (m) => { captured.push(m.text()); console.log(m.text()); });
  await page.addInitScript(instrumentAttachShadow);
  console.log('[SHADOW] Instrumentation installed before application initialization');

  const seen = [];
  for (const load of ['First', 'Second']) {
    if (load === 'First') expect((await page.goto(URL)).ok()).toBe(true);
    else expect((await page.reload()).ok()).toBe(true);

    const classes = await hostClasses(page);
    console.log(`[OBFUSCATION] ${load} host classes: ${classes.join(', ')}`);
    seen.push(classes);

    const result = await discover(page);
    expect(result.trapsArmed, 'forbidden-API traps are live').toBe(true);
    expect(result.violations, 'no IDs, classes, XPath, selectors or text used').toEqual([]);
    expect(result.found).toBe(true);
    expect(result.trail).toEqual([
      { host: 'enterprise-portal', mode: 'open' },
      { host: 'payment-terminal', mode: 'closed' },
      { host: 'security-sandbox', mode: 'open' },
    ]);
    console.log('[DISCOVERY] Generated classes ignored (class access trapped)');
    console.log(`[DISCOVERY] Target located through resilient traversal\n  ${result.path}`);

    // The located element really is inside the boundary and receives a real click.
    await page.mouse.click(result.center.x, result.center.y);
    expect(await page.evaluate(() => window.__authorized)).toBe(true);
  }

  seen[0].forEach((value, i) => expect(seen[1][i]).not.toBe(value));
  expect(captured.filter((line) => line.includes('closed root captured'))).toHaveLength(2); // one per load
  console.log('[ASSERT] Closed-boundary traversal verified');
  console.log('[ASSERT] Reload-resistant discovery verified');
  console.log('[RESULT] Q3 PASS');
});

test('Q3 control: without early instrumentation the closed root stays sealed', async ({ page }) => {
  await page.goto(URL);
  // Hooking now is too late: the roots already exist.
  await page.evaluate(instrumentAttachShadow);
  const sealed = await page.evaluate(() =>
    document.body.firstElementChild.nextElementSibling.shadowRoot.lastElementChild.shadowRoot);
  expect(sealed).toBeNull();
  const result = await discover(page);
  expect(result.found).toBe(false);
  console.log('[CONTROL] Late hook: closed shadowRoot is null, target not reachable');
});

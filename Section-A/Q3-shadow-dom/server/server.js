const crypto = require('crypto');
const express = require('express');

const HOST = '127.0.0.1';
const PORT = 3200;
const random = (prefix) => `${prefix}-${crypto.randomBytes(4).toString('hex')}`;

/** Mirrors the assignment hierarchy. Classes, IDs and labels are regenerated on every load. */
function page() {
  const names = JSON.stringify({
    portal: random('x'), terminal: random('q'), sandbox: random('z'),
    id: random('id'), label: random('label'),
  });
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Q3 Shadow Testbed</title><link rel="icon" href="data:,"></head>
<body>
<script>
const names = ${names};

function define(tag, mode, build) {
  customElements.define(tag, class extends HTMLElement {
    connectedCallback() { build(this.attachShadow({ mode })); }
  });
}
function add(parent, tag, attributes = {}) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  return parent.appendChild(node);
}

define('security-sandbox', 'open', (root) => {
  const group = add(root, 'div', { role: 'group', 'aria-label': names.label });
  add(group, 'div', { role: 'status', 'aria-live': 'assertive' }).textContent = names.label;
  add(group, 'button', { disabled: '' }).textContent = names.label;          // decoy: disabled
  const target = add(group, 'button', { id: names.id, class: names.label, 'data-qa-state': 'unlocked-token' });
  target.textContent = names.label;
  target.addEventListener('click', (e) => { window.__authorized = e.isTrusted; });
});
define('payment-terminal', 'closed', (root) => {
  add(root, 'security-sandbox', { id: names.id, class: names.sandbox });
});
define('enterprise-portal', 'open', (root) => {
  add(root, 'button').textContent = names.label;                              // decoy: no live region beside it
  add(root, 'payment-terminal', { class: names.terminal });
});

add(document.body, 'enterprise-portal', { id: names.id, class: names.portal });
</script>
</body>
</html>`;
}

function createApp() {
  const app = express();
  app.get('/', (_req, res) => res.set('Cache-Control', 'no-store').type('html').send(page()));
  return app;
}

if (require.main === module) {
  createApp().listen(PORT, HOST, () => console.log(`[SERVER] http://${HOST}:${PORT}`));
}

module.exports = { createApp, HOST, PORT };

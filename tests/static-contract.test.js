'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const source = fs.readFileSync(path.join(root, 'app.js'), 'utf8');

// AC: FE-BASE-01, FE-UI-01 — static entry and local resource contract; visual proof remains with QA.
describe('FE-BASE-01 / FE-UI-01 static entry contract', () => {
  test('required controls have unique IDs and all local resources exist', () => {
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
    assert.equal(new Set(ids).size, ids.length, 'HTML IDs must be unique');
    const required = [
      'game-title', 'login-form', 'account', 'password', 'password-toggle',
      'server-trigger', 'login-button', 'forgot-button', 'guest-button',
      'server-dialog', 'forgot-dialog', 'form-status', 'toast',
    ];
    for (const id of required) assert.ok(ids.includes(id), `missing #${id}`);

    const references = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
      .map((match) => match[1])
      .filter((reference) => !reference.startsWith('#'));
    assert.ok(references.length >= 4);
    for (const reference of references) {
      assert.doesNotMatch(reference, /^(?:https?:)?\/\//, 'runtime resources must be local');
      assert.ok(fs.existsSync(path.join(root, reference)), `missing ${reference}`);
    }
  });
});

// AC: FE-A11Y-01 — machine-checkable semantics only; focus visibility and media emulation remain QA work.
describe('FE-A11Y-01 static accessibility semantics', () => {
  test('inputs have labels and error associations; status regions are live', () => {
    const inputs = [...html.matchAll(/<input\b[^>]*>/g)].map((match) => match[0]);
    assert.equal(inputs.length, 4);
    for (const input of inputs) {
      const id = input.match(/\sid="([^"]+)"/)[1];
      assert.match(html, new RegExp(`<label[^>]+for="${id}"`), `missing label for ${id}`);
    }
    assert.match(html, /id="account"[^>]+aria-describedby="account-error"/);
    assert.match(html, /id="password"[^>]+aria-describedby="password-error"/);
    assert.match(html, /id="form-status"[^>]+role="status"[^>]+aria-live="polite"/);
    assert.match(html, /id="toast"[^>]+role="status"[^>]+aria-live="polite"/);
    assert.match(html, /id="server-dialog"[^>]+aria-labelledby="server-dialog-title"/);
    assert.match(html, /id="forgot-dialog"[^>]+aria-labelledby="forgot-dialog-title"/);
  });
});

// AC: FE-SEC-01 and SCOPE-* — absence of backend capabilities is expected, not a failure.
describe('FE-SEC-01 / SCOPE frontend-only boundary', () => {
  test('production script contains no business network, cookie or unsafe HTML execution path', () => {
    assert.doesNotMatch(source, /\bfetch\s*\(|XMLHttpRequest|\bWebSocket\b|document\.cookie/);
    assert.doesNotMatch(source, /\binnerHTML\b|\bouterHTML\b|document\.write|\beval\s*\(|new Function/);
  });

  test('the only storage key is the demo account and demo feedback is explicit', () => {
    const keys = [...source.matchAll(/localStorage\.(?:getItem|setItem|removeItem)\('([^']+)'/g)]
      .map((match) => match[1]);
    assert.deepEqual([...new Set(keys)], ['echoes-demo-account']);
    assert.match(source, /未连接游戏服务器，也未创建登录会话/);
    assert.match(source, /未发送任何邮件或短信/);
    assert.match(source, /未创建账号或游戏会话/);
  });
});

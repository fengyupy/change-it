'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('./helpers/app-harness');

const ACCOUNT_ERROR = '请输入有效邮箱、手机号或 3–24 位玩家 ID。';
const PASSWORD_ERROR = '密码长度需为 6–20 位。';

// AC: FE-VAL-01, FE-VAL-02 — validation and correction are executable through the real listeners.
describe('FE-VAL-01 / FE-VAL-02 account and password validation', () => {
  test('empty submit shows both errors, focuses the account and does not load', () => {
    const app = createApp();
    const event = app.submitLogin();

    assert.equal(event.defaultPrevented, true);
    assert.equal(app.byId('account-error').textContent, '请输入游戏账号。');
    assert.equal(app.byId('password-error').textContent, '请输入登录密码。');
    assert.equal(app.byId('account').getAttribute('aria-invalid'), 'true');
    assert.equal(app.byId('password').getAttribute('aria-invalid'), 'true');
    assert.equal(app.document.activeElement, app.byId('account'));
    assert.equal(app.byId('login-button').disabled, false);
    assert.equal(app.clock.pendingCount(), 0);
  });

  const validAccounts = [
    ['email', 'explorer@example.com'],
    ['phone', '+86 138-0013-8000'],
    ['player ID', 'Explorer_01'],
    ['minimum player ID', 'abc'],
    ['trimmed account', '  Explorer_01  '],
  ];
  for (const [label, account] of validAccounts) {
    test(`accepts a valid ${label}`, () => {
      const app = createApp();
      app.setCredentials(account, '123456');
      app.submitLogin();

      assert.equal(app.byId('account-error').hidden, true);
      assert.equal(app.byId('account').getAttribute('aria-invalid'), 'false');
      assert.equal(app.byId('login-button').disabled, true);
    });
  }

  const invalidAccounts = [
    ['malformed email', 'bad@'],
    ['illegal characters', 'ab!'],
    ['too short', 'ab'],
    ['too long', 'a'.repeat(25)],
    ['injection-like input', '<img src=x onerror=alert(1)>'],
  ];
  for (const [label, account] of invalidAccounts) {
    test(`rejects ${label} with a concrete error`, () => {
      const app = createApp();
      app.setCredentials(account, '123456');
      app.submitLogin();

      assert.equal(app.byId('account-error').textContent, ACCOUNT_ERROR);
      assert.equal(app.byId('account-error').hidden, false);
      assert.equal(app.document.activeElement, app.byId('account'));
      assert.equal(app.byId('login-button').disabled, false);
      assert.equal(app.clock.pendingCount(), 0);
    });
  }

  test('whitespace-only account is treated as empty', () => {
    const app = createApp();
    app.setCredentials('   ', '123456');
    app.submitLogin();
    assert.equal(app.byId('account-error').textContent, '请输入游戏账号。');
  });

  for (const password of ['123456', '12345678901234567890']) {
    test(`accepts a ${password.length}-character password`, () => {
      const app = createApp();
      app.setCredentials('Explorer_01', password);
      app.submitLogin();
      assert.equal(app.byId('password-error').hidden, true);
      assert.equal(app.byId('password').getAttribute('aria-invalid'), 'false');
      assert.equal(app.byId('login-button').disabled, true);
    });
  }

  for (const password of ['12345', '123456789012345678901']) {
    test(`rejects a ${password.length}-character password and focuses it`, () => {
      const app = createApp();
      app.setCredentials('Explorer_01', password);
      app.submitLogin();
      assert.equal(app.byId('password-error').textContent, PASSWORD_ERROR);
      assert.equal(app.document.activeElement, app.byId('password'));
      assert.equal(app.byId('login-button').disabled, false);
    });
  }

  test('corrected input clears its error and semantic invalid state independently', () => {
    const app = createApp();
    app.submitLogin();

    app.byId('account').value = 'Explorer_01';
    app.byId('account').dispatch('input');
    assert.equal(app.byId('account-error').hidden, true);
    assert.equal(app.byId('account').getAttribute('aria-invalid'), 'false');
    assert.equal(app.byId('password-error').hidden, false);

    app.byId('password').value = '123456';
    app.byId('password').dispatch('input');
    assert.equal(app.byId('password-error').hidden, true);
    assert.equal(app.byId('password').getAttribute('aria-invalid'), 'false');
  });

  test('password visibility toggles without losing the value and restores focus', () => {
    const app = createApp();
    app.byId('password').value = 'void123';
    app.byId('password-toggle').dispatch('click');

    assert.equal(app.byId('password').type, 'text');
    assert.equal(app.byId('password').value, 'void123');
    assert.equal(app.byId('password-toggle').getAttribute('aria-label'), '隐藏密码');
    assert.equal(app.byId('password-toggle').getAttribute('aria-pressed'), 'true');
    assert.equal(app.eyeOpen.hidden, true);
    assert.equal(app.eyeClosed.hidden, false);
    assert.equal(app.document.activeElement, app.byId('password'));

    app.byId('password-toggle').dispatch('click');
    assert.equal(app.byId('password').type, 'password');
    assert.equal(app.byId('password').value, 'void123');
    assert.equal(app.byId('password-toggle').getAttribute('aria-label'), '显示密码');
  });

  test('blur validates non-empty account and password fields', () => {
    const app = createApp();
    app.byId('account').value = 'bad@';
    app.byId('account').dispatch('blur');
    assert.equal(app.byId('account-error').textContent, ACCOUNT_ERROR);

    app.byId('password').value = '12345';
    app.byId('password').dispatch('blur');
    assert.equal(app.byId('password-error').textContent, PASSWORD_ERROR);
  });
});

// AC: FE-LOGIN-01, FE-LOGIN-02 — the 900ms timer, lock, duplicate rejection and recovery are deterministic.
describe('FE-LOGIN-01 / FE-LOGIN-02 simulated login state', () => {
  test('valid submit locks controls, ignores duplicates and finishes at 900ms', () => {
    const app = createApp();
    app.submitValidLogin();
    const button = app.byId('login-button');

    assert.equal(button.disabled, true);
    assert.equal(button.getAttribute('aria-busy'), 'true');
    assert.equal(button.classList.contains('is-loading'), true);
    assert.equal(app.buttonLabel.textContent, '正在校验…');
    assert.equal(app.buttonArrow.hidden, true);
    assert.equal(app.spinner.hidden, false);
    assert.equal(app.byId('account').readOnly, true);
    assert.equal(app.byId('password').readOnly, true);
    assert.equal(app.byId('server-trigger').disabled, true);
    assert.equal(app.byId('guest-button').disabled, true);
    assert.equal(app.clock.pendingCount(), 1);

    app.submitLogin();
    app.submitLogin();
    assert.equal(app.clock.pendingCount(), 1, 'duplicate submits must not schedule more work');

    app.clock.advance(899);
    assert.equal(button.disabled, true);
    assert.equal(app.byId('form-status').hidden, true);
    app.clock.advance(1);

    assert.equal(button.disabled, false);
    assert.equal(button.getAttribute('aria-busy'), 'false');
    assert.equal(button.classList.contains('is-loading'), false);
    assert.equal(app.buttonLabel.textContent, '进入星海');
    assert.equal(app.buttonArrow.hidden, false);
    assert.equal(app.spinner.hidden, true);
    assert.equal(app.byId('account').readOnly, false);
    assert.equal(app.byId('password').readOnly, false);
    assert.equal(app.byId('server-trigger').disabled, false);
    assert.equal(app.byId('guest-button').disabled, false);
    assert.equal(app.byId('form-status').hidden, false);
    assert.match(app.byId('form-status').textContent, /前端校验通过/);
    assert.match(app.byId('form-status').textContent, /未连接游戏服务器/);
    assert.match(app.byId('form-status').textContent, /未创建登录会话/);
    assert.doesNotMatch(app.byId('form-status').textContent, /登录成功/);
    assert.equal(app.clock.pendingCount(), 0);
  });

  test('editing an input clears a previous form result', () => {
    const app = createApp();
    app.submitValidLogin();
    app.clock.advance(900);
    assert.equal(app.byId('form-status').hidden, false);

    app.byId('account').dispatch('input');
    assert.equal(app.byId('form-status').hidden, true);
    assert.equal(app.byId('form-status').textContent, '');
  });
});

// AC: FE-STORE-01, FE-SEC-01 — only the account key is allowed and storage failures are non-fatal.
describe('FE-STORE-01 / FE-SEC-01 local storage and privacy', () => {
  test('restores only a remembered account on startup', () => {
    const app = createApp({ initialStorage: { 'echoes-demo-account': 'Explorer_01' } });
    assert.equal(app.byId('account').value, 'Explorer_01');
    assert.equal(app.byId('remember').checked, true);
    assert.equal(app.byId('password').value, '');
  });

  test('remembered login stores a trimmed account but never the password', () => {
    const app = createApp();
    app.byId('remember').checked = true;
    app.submitValidLogin('  explorer@example.com  ', 'void123');
    app.clock.advance(900);

    assert.deepEqual(app.storage.entries(), { 'echoes-demo-account': 'explorer@example.com' });
    assert.equal(Object.values(app.storage.entries()).includes('void123'), false);
    assert.deepEqual(app.cookieWrites, []);
    assert.deepEqual(app.networkCalls, []);
    assert.equal(app.logs.some((line) => line.includes('void123')), false);
  });

  test('a login without remember does not persist credentials', () => {
    const app = createApp();
    app.submitValidLogin();
    app.clock.advance(900);
    assert.deepEqual(app.storage.entries(), {});
    assert.deepEqual(app.cookieWrites, []);
  });

  test('unchecking remember removes the account and ignores remove failures', () => {
    const app = createApp({ initialStorage: { 'echoes-demo-account': 'Explorer_01' } });
    app.byId('remember').checked = false;
    assert.doesNotThrow(() => app.byId('remember').dispatch('change'));
    assert.deepEqual(app.storage.entries(), {});

    const restricted = createApp({
      initialStorage: { 'echoes-demo-account': 'Explorer_01' },
      storageFailures: ['removeItem'],
    });
    restricted.byId('remember').checked = false;
    assert.doesNotThrow(() => restricted.byId('remember').dispatch('change'));
  });

  test('getItem failure does not prevent startup', () => {
    assert.doesNotThrow(() => createApp({ storageFailures: ['getItem'] }));
    const app = createApp({ storageFailures: ['getItem'] });
    assert.equal(app.byId('account').value, '');
    assert.equal(app.byId('remember').checked, false);
  });

  test('setItem failure warns but still completes the frontend login demo', () => {
    const app = createApp({ storageFailures: ['setItem'] });
    app.byId('remember').checked = true;
    assert.doesNotThrow(() => app.submitValidLogin());
    assert.equal(app.byId('login-button').disabled, true);
    assert.match(app.byId('toast-message').textContent, /本地存储/);
    app.clock.advance(900);
    assert.match(app.byId('form-status').textContent, /前端校验通过/);
    assert.deepEqual(app.networkCalls, []);
  });
});

// AC: FE-SERVER-01 — selection, disabled maintenance state, close and focus return are unit-testable.
describe('FE-SERVER-01 server selection dialog', () => {
  test('selecting a server updates the display, closes the dialog and returns focus', () => {
    const app = createApp();
    app.byId('server-trigger').focus();
    app.byId('server-trigger').dispatch('click');
    assert.equal(app.byId('server-dialog').open, true);

    app.serverOptions[1].dispatch('click');
    assert.equal(app.byId('selected-server').textContent, '星港 02 · 欧洲');
    assert.equal(app.byId('selected-latency').textContent, '68 ms');
    assert.equal(app.serverOptions[0].getAttribute('aria-pressed'), 'false');
    assert.equal(app.serverOptions[1].getAttribute('aria-pressed'), 'true');
    assert.equal(app.serverOptions[2].getAttribute('aria-pressed'), 'false');
    assert.equal(app.byId('server-dialog').open, false);
    assert.equal(app.document.activeElement, app.byId('server-trigger'));
    assert.match(app.byId('toast-message').textContent, /仅界面演示/);
  });

  test('maintenance server remains disabled and cannot change the selection', () => {
    const app = createApp();
    app.byId('server-trigger').dispatch('click');
    app.maintenance.dispatch('click');
    assert.equal(app.maintenance.disabled, true);
    assert.equal(app.byId('selected-server').textContent, '星港 01 · 亚洲');
    assert.equal(app.byId('selected-latency').textContent, '28 ms');
  });

  test('dialog fallback uses the open attribute when native methods are unavailable', () => {
    const app = createApp();
    const dialog = app.byId('server-dialog');
    dialog.showModal = undefined;
    dialog.close = undefined;

    app.byId('server-trigger').dispatch('click');
    assert.equal(dialog.getAttribute('open'), '');
    assert.equal(dialog.open, true);
    app.closeButtons[0].dispatch('click');
    assert.equal(dialog.getAttribute('open'), null);
    assert.equal(dialog.open, false);
  });

  test('clicking outside the dialog bounds closes it', () => {
    const app = createApp();
    app.byId('server-trigger').focus();
    app.byId('server-trigger').dispatch('click');
    const dialog = app.byId('server-dialog');
    dialog.dispatch('click', { target: dialog, clientX: 501, clientY: 20 });
    assert.equal(dialog.open, false);
    assert.equal(app.document.activeElement, app.byId('server-trigger'));
  });
});

// AC: FE-RESET-01 — prefill, validation, cancel, completion and no-send feedback use the production form.
describe('FE-RESET-01 password recovery demo', () => {
  test('prefills, validates, clears errors and reports that no message was sent', () => {
    const app = createApp();
    app.byId('account').value = 'explorer@example.com';
    app.byId('forgot-button').focus();
    app.byId('forgot-button').dispatch('click');
    app.clock.advance(0);

    assert.equal(app.byId('forgot-dialog').open, true);
    assert.equal(app.byId('recovery-account').value, 'explorer@example.com');
    assert.equal(app.document.activeElement, app.byId('recovery-account'));

    app.byId('recovery-account').value = '';
    app.byId('forgot-form').dispatch('submit');
    assert.equal(app.byId('recovery-error').textContent, '请输入游戏账号。');
    assert.equal(app.byId('recovery-error').hidden, false);
    assert.equal(app.document.activeElement, app.byId('recovery-account'));

    app.byId('recovery-account').value = 'Explorer_01';
    app.byId('recovery-account').dispatch('input');
    assert.equal(app.byId('recovery-error').hidden, true);
    app.byId('forgot-form').dispatch('submit');

    assert.equal(app.byId('forgot-dialog').open, false);
    assert.equal(app.document.activeElement, app.byId('forgot-button'));
    assert.match(app.byId('toast-message').textContent, /未发送任何邮件或短信/);
    assert.deepEqual(app.networkCalls, []);
  });

  test('cancel closes recovery without sending a request', () => {
    const app = createApp();
    app.byId('forgot-button').focus();
    app.byId('forgot-button').dispatch('click');
    app.closeButtons[3].dispatch('click');
    assert.equal(app.byId('forgot-dialog').open, false);
    assert.equal(app.document.activeElement, app.byId('forgot-button'));
    assert.deepEqual(app.networkCalls, []);
  });
});

// AC: FE-GUEST-01, FE-SEC-01 — guest and injection-like input stay local and produce no session side effects.
describe('FE-GUEST-01 / FE-SEC-01 guest and input safety', () => {
  test('guest mode only shows a local informational result', () => {
    const app = createApp();
    app.byId('guest-button').dispatch('click');
    assert.equal(app.byId('form-status').hidden, false);
    assert.match(app.byId('form-status').textContent, /未创建账号或游戏会话/);
    assert.match(app.byId('form-status').textContent, /当前页面/);
    assert.deepEqual(app.storage.entries(), {});
    assert.deepEqual(app.cookieWrites, []);
    assert.deepEqual(app.networkCalls, []);
  });

  test('injection-like account is rejected as data and never executed', () => {
    const app = createApp();
    app.setCredentials('<img src=x onerror="window.xssProbe=1">', '123456');
    app.submitLogin();
    assert.equal(app.window.xssProbe, 0);
    assert.equal(app.byId('account-error').textContent, ACCOUNT_ERROR);
    assert.deepEqual(app.networkCalls, []);
    assert.deepEqual(app.cookieWrites, []);
  });

  test('toast close hides the notice and cancels its timer', () => {
    const app = createApp();
    app.byId('guest-button').dispatch('click');
    app.byId('server-trigger').dispatch('click');
    app.serverOptions[0].dispatch('click');
    assert.equal(app.byId('toast').hidden, false);
    app.byId('toast-close').dispatch('click');
    assert.equal(app.byId('toast').hidden, true);
    assert.equal(app.clock.pendingCount(), 0);
  });
});

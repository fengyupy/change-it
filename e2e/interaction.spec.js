const { test, expect } = require('playwright/test');

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
});

test('PWD-001 password visibility toggle', async ({ page }) => {
  await page.locator('#password').fill('123456');
  await page.locator('#password-toggle').click();
  await expect(page.locator('#password')).toHaveAttribute('type', 'text');
  await expect(page.locator('#password-toggle')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#password-toggle')).toHaveAttribute('aria-label', '隐藏密码');
  await expect(page.locator('#password')).toBeFocused();

  await page.locator('#password-toggle').click();
  await expect(page.locator('#password')).toHaveAttribute('type', 'password');
  await expect(page.locator('#password-toggle')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#password-toggle')).toHaveAttribute('aria-label', '显示密码');
  await expect(page.locator('#password')).toBeFocused();
  await expect(page.locator('#password')).toHaveValue('123456');
});

test('SERVER-001 server list and maintenance option', async ({ page }) => {
  await page.locator('#server-trigger').click();
  const options = page.locator('#server-dialog .server-option');
  await expect(options).toHaveCount(4);
  await expect(options.nth(0)).toHaveAttribute('aria-pressed', 'true');
  await expect(options.nth(0)).toHaveClass(/is-selected/);
  await expect(options.nth(3)).toBeDisabled();
  await expect(options.nth(3)).toHaveText(/维护中/);

  await options.nth(1).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#server-dialog')).toBeHidden();
  await expect(page.locator('#selected-server')).toHaveText('星港 02 · 欧洲');
  await expect(page.locator('#selected-latency')).toHaveText('68 ms');
  await expect(page.locator('#toast')).toContainText('仅界面演示');
});

test('SERVER-002 server switch and state sync', async ({ page }) => {
  const expected = [
    ['星港 01 · 亚洲', '28 ms'],
    ['星港 02 · 欧洲', '68 ms'],
    ['远帆 03 · 北美', '112 ms'],
  ];
  for (const [name, latency] of expected) {
    await page.locator('#server-trigger').click();
    const option = page.locator('#server-dialog .server-option', { hasText: name }).first();
    await option.click();
    await expect(page.locator('#server-dialog')).toBeHidden();
    await expect(page.locator('#selected-server')).toHaveText(name);
    await expect(page.locator('#selected-latency')).toHaveText(latency);
    await expect(page.locator('#server-trigger')).toBeFocused();

    await page.locator('#server-trigger').click();
    const selected = await page.evaluate(() => {
      const selected = document.querySelector('#server-dialog .server-option.is-selected');
      return { text: selected?.textContent, pressed: selected?.getAttribute('aria-pressed') };
    });
    expect(selected.text).toContain(name);
    expect(selected.pressed).toBe('true');
    await page.keyboard.press('Escape');
  }
});

test('SERVER-003 dialog close paths and focus return', async ({ page }) => {
  await page.locator('#server-trigger').click();
  await expect(page.locator('#server-dialog')).toBeVisible();
  await page.locator('[data-close="server-dialog"]').click();
  await expect(page.locator('#server-dialog')).toBeHidden();
  await expect(page.locator('#server-trigger')).toBeFocused();

  await page.locator('#server-trigger').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('#server-dialog')).toBeHidden();
  await expect(page.locator('#server-trigger')).toBeFocused();

  await page.locator('#server-trigger').click();
  await page.mouse.click(20, 20);
  await expect(page.locator('#server-dialog')).toBeHidden();
  await expect(page.locator('#server-trigger')).toBeFocused();

  await page.locator('#forgot-button').click();
  await expect(page.locator('#forgot-dialog')).toBeVisible();
  await page.locator('#forgot-dialog .icon-button[data-close="forgot-dialog"]').click();
  await expect(page.locator('#forgot-dialog')).toBeHidden();
  await expect(page.locator('#forgot-button')).toBeFocused();

  await page.locator('#forgot-button').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('#forgot-dialog')).toBeHidden();
  await expect(page.locator('#forgot-button')).toBeFocused();

  await page.locator('#forgot-button').click();
  await page.mouse.click(20, 20);
  await expect(page.locator('#forgot-dialog')).toBeHidden();
  await expect(page.locator('#forgot-button')).toBeFocused();
});

test('LOGIN-001 valid submit and explicit demo result', async ({ page }) => {
  await page.locator('#account').fill('explorer@example.com');
  await page.locator('#password').fill('123456');
  await page.evaluate(() => {
    document.querySelector('#login-form').addEventListener('submit', () => {
      window.__loadingSnapshot = {
        accountReadOnly: document.querySelector('#account').readOnly,
        passwordReadOnly: document.querySelector('#password').readOnly,
        loginDisabled: document.querySelector('#login-button').disabled,
        loginBusy: document.querySelector('#login-button').getAttribute('aria-busy'),
        serverDisabled: document.querySelector('#server-trigger').disabled,
        guestDisabled: document.querySelector('#guest-button').disabled,
      };
    }, { once: true });
  });
  await page.locator('#login-button').click();

  const loading = await page.evaluate(() => window.__loadingSnapshot);
  expect(loading.accountReadOnly).toBe(true);
  expect(loading.passwordReadOnly).toBe(true);
  expect(loading.loginDisabled).toBe(true);
  expect(loading.loginBusy).toBe('true');
  expect(loading.serverDisabled).toBe(true);
  expect(loading.guestDisabled).toBe(true);

  await page.waitForTimeout(950);
  await expect(page.locator('#login-button .button-label')).toHaveText('进入星海');
  await expect(page.locator('#login-button .spinner')).toBeHidden();
  await expect(page.locator('#login-button')).toBeEnabled();
  expect(await page.locator('#account').evaluate(el => el.readOnly)).toBe(false);
  expect(await page.locator('#password').evaluate(el => el.readOnly)).toBe(false);
  await expect(page.locator('#server-trigger')).toBeEnabled();
  await expect(page.locator('#guest-button')).toBeEnabled();
  await expect(page.locator('#form-status')).toHaveText('前端校验通过。这是交互演示，未连接游戏服务器，也未创建登录会话。');
  await expect(page).toHaveURL('http://127.0.0.1:8123/');
});

test('LOGIN-002 duplicate submission guard and loading recovery', async ({ page }) => {
  await page.addInitScript(() => {
    const original = window.setTimeout;
    window.__timers900 = [];
    window.setTimeout = function(fn, delay, ...args) {
      if (delay === 900) window.__timers900.push({ delay });
      return original.call(window, fn, delay, ...args);
    };
  });
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());

  await page.locator('#account').fill('explorer@example.com');
  await page.locator('#password').fill('123456');
  await page.locator('#login-button').click();
  await page.evaluate(() => {
    const button = document.querySelector('#login-button');
    const form = document.querySelector('#login-form');
    for (let i = 0; i < 3; i++) {
      button.click();
      form.requestSubmit();
    }
  });
  expect(await page.evaluate(() => window.__timers900.length)).toBe(1);
  await page.waitForTimeout(950);
  await expect(page.locator('#form-status')).toHaveText('前端校验通过。这是交互演示，未连接游戏服务器，也未创建登录会话。');
  await expect(page.locator('#login-button')).toBeEnabled();

  await page.locator('#password').fill('654321');
  await page.locator('#login-button').click();
  await page.waitForTimeout(950);
  await expect(page.locator('#form-status')).toHaveText('前端校验通过。这是交互演示，未连接游戏服务器，也未创建登录会话。');
  expect(await page.evaluate(() => window.__timers900.length)).toBe(2);
});

test('GUEST-001 guest mode and status cleanup', async ({ page }) => {
  await page.locator('#guest-button').click();
  await expect(page.locator('#form-status')).toHaveText('游客模式预览：未创建账号或游戏会话，所有内容仅保留在当前页面。');
  await page.locator('#account').fill('explorer@example.com');
  await expect(page.locator('#form-status')).toBeHidden();
  await page.locator('#guest-button').click();
  await expect(page.locator('#form-status')).toContainText('游客模式预览');
  await page.locator('#password').fill('123456');
  await expect(page.locator('#form-status')).toBeHidden();
});

test('TOAST-001 toast manual and automatic close', async ({ page }) => {
  await page.locator('#server-trigger').click();
  await page.locator('#server-dialog .server-option').nth(1).click();
  await expect(page.locator('#toast')).toBeVisible();
  await page.locator('#toast-close').click();
  await expect(page.locator('#toast')).toBeHidden();

  await page.locator('#server-trigger').click();
  await page.locator('#server-dialog .server-option').nth(2).click();
  await expect(page.locator('#toast-message')).toHaveText('已切换至远帆 03 · 北美（仅界面演示）。');
  await page.waitForTimeout(6200);
  await expect(page.locator('#toast')).toBeHidden();

  await page.locator('#server-trigger').click();
  await page.locator('#server-dialog .server-option').nth(0).click();
  await expect(page.locator('#toast-message')).toHaveText('已切换至星港 01 · 亚洲（仅界面演示）。');
  await page.locator('#forgot-button').click();
  await page.locator('#recovery-account').fill('explorer@example.com');
  await page.locator('#forgot-form button[type="submit"]').click();
  await expect(page.locator('#toast-message')).toHaveText('找回流程演示完成：未发送任何邮件或短信。');
  await page.waitForTimeout(6200);
  await expect(page.locator('#toast')).toBeHidden();
});

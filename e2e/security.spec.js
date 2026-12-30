const { test, expect } = require('playwright/test');

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
});

test('SEC-001 no business network requests or credential leakage', async ({ page }) => {
  const requests = [];
  page.on('request', request => {
    requests.push({
      url: request.url(),
      method: request.method(),
      headers: request.headers(),
      postData: request.postData(),
    });
  });

  await page.locator('#account').fill('explorer@example.com');
  await page.locator('#password').fill('Qq123456');
  await page.locator('label[for="remember"]').click();
  await page.locator('#login-button').click();
  await page.waitForTimeout(950);

  await page.locator('#server-trigger').click();
  await page.locator('#server-dialog .server-option').nth(1).click();
  await page.locator('#forgot-button').click();
  await page.locator('#recovery-account').fill('explorer@example.com');
  await page.locator('#forgot-form button[type="submit"]').click();
  await page.locator('#guest-button').click();

  const forbiddenPatterns = [/\/api\//i, /login/i, /reset/i, /session/i, /oauth/i, /telemetry/i];
  for (const request of requests) {
    expect(request.url.startsWith('http://127.0.0.1:8123')).toBe(true);
    for (const pattern of forbiddenPatterns) {
      expect(pattern.test(request.url)).toBe(false);
    }
    const serialized = JSON.stringify({ headers: request.headers, postData: request.postData ?? '' });
    expect(serialized.includes('Qq123456')).toBe(false);
    expect(serialized.includes('explorer@example.com')).toBe(false);
  }
  expect(requests.some(request => request.method !== 'GET')).toBe(false);
});

test('SEC-002 password and sensitive data are not persisted', async ({ page }) => {
  const password = 'Qq123456';
  await page.locator('#account').fill('explorer@example.com');
  await page.locator('#password').fill(password);
  await page.locator('label[for="remember"]').click();
  await page.locator('#login-button').click();
  await page.waitForTimeout(950);

  const audit = await page.evaluate(pwd => {
    const local = JSON.stringify(Object.fromEntries(Object.entries(localStorage)));
    const session = JSON.stringify(Object.fromEntries(Object.entries(sessionStorage)));
    const cookie = document.cookie;
    const html = document.documentElement.outerHTML;
    return {
      local,
      session,
      cookie,
      html,
      keys: Object.keys(localStorage),
    };
  }, password);
  expect(audit.keys).toEqual(['echoes-demo-account']);
  expect(audit.local).toContain('explorer@example.com');
  expect(audit.local).not.toContain(password);
  expect(audit.session).not.toContain(password);
  expect(audit.cookie).not.toContain(password);
  expect(audit.html).not.toContain(password);
});

test('SEC-003 injection-like input is rejected and not executed', async ({ page }) => {
  await page.evaluate(() => {
    window.__alerts = [];
    window.alert = message => { window.__alerts.push(String(message)); };
  });
  const sample = '<img src=x onerror=alert(1)>';
  await page.locator('#account').fill(sample);
  await page.locator('#password').fill('123456');
  await page.locator('#login-button').click();
  await expect(page.locator('#account-error')).toContainText('请输入有效邮箱、手机号或 3–24 位玩家 ID。');
  await expect(page.locator('#login-button')).toBeEnabled();

  await page.locator('#forgot-button').click();
  await page.locator('#recovery-account').fill(sample);
  await page.locator('#forgot-form button[type="submit"]').click();
  await expect(page.locator('#recovery-error')).toBeVisible();
  await page.locator('#forgot-dialog .icon-button[data-close="forgot-dialog"]').click();

  const result = await page.evaluate(value => ({
    injected: document.querySelectorAll(`img[src="x"]`).length,
    alerts: window.__alerts,
    html: document.documentElement.outerHTML.includes(value),
  }), sample);
  expect(result.injected).toBe(0);
  expect(result.alerts).toEqual([]);
  expect(result.html).toBe(false);
});

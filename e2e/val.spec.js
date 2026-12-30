const { test, expect } = require('playwright/test');

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
});

async function submit(page) {
  await page.locator('#login-button').click();
}

test('VAL-001 empty form submission', async ({ page }) => {
  await submit(page);
  await expect(page.locator('#account-error')).toHaveText('请输入游戏账号。');
  await expect(page.locator('#password-error')).toHaveText('请输入登录密码。');
  await expect(page.locator('#account')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#password')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#account')).toBeFocused();
  await expect(page.locator('#login-button')).toHaveText(/进入星海/);
  await expect(page.locator('#login-button')).toBeEnabled();
  await expect(page.locator('#form-status')).toBeHidden();
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
});

test('VAL-002 valid account formats and password lengths', async ({ page }) => {
  const accounts = ['explorer@example.com', '+86 138-0013-8000', 'Explorer_01'];
  for (const account of accounts) {
    await page.locator('#account').fill(account);
    await page.locator('#password').fill('123456');
    await submit(page);
    await expect(page.locator('#form-status')).toContainText('前端校验通过');
    await page.evaluate(() => {
      document.querySelector('#account').value = '';
      document.querySelector('#password').value = '';
      document.querySelector('#form-status').hidden = true;
    });
  }

  await page.locator('#account').fill('  explorer@example.com  ');
  await page.locator('#password').fill('12345678901234567890');
  await submit(page);
  await expect(page.locator('#form-status')).toContainText('前端校验通过');
  expect(await page.evaluate(() => document.querySelector('#account').value.trim())).toBe('explorer@example.com');
});

test('VAL-003 invalid account formats and whitespace-only account', async ({ page }) => {
  const invalidAccounts = ['bad@', 'ab!'];
  for (const account of invalidAccounts) {
    await page.locator('#account').fill(account);
    await page.locator('#password').fill('123456');
    await submit(page);
    await expect(page.locator('#account-error')).toContainText('请输入有效邮箱、手机号或 3–24 位玩家 ID。');
    await expect(page.locator('#account')).toBeFocused();
    await expect(page.locator('#login-button')).toBeEnabled();
    await expect(page.locator('#form-status')).toBeHidden();
  }

  await page.locator('#account').fill('   ');
  await page.locator('#password').fill('123456');
  await submit(page);
  await expect(page.locator('#account-error')).toHaveText('请输入游戏账号。');
  await expect(page.locator('#account')).toBeFocused();
  await expect(page.locator('#form-status')).toBeHidden();

  await page.locator('#account').fill('explorer@example.com');
  await page.evaluate(() => document.querySelector('#account').blur());
  await expect(page.locator('#account-error')).toBeHidden();
  await expect(page.locator('#account')).toHaveAttribute('aria-invalid', 'false');
});

test('VAL-004 empty password, short password, and first invalid field', async ({ page }) => {
  await page.locator('#account').fill('explorer@example.com');
  await page.locator('#password').fill('');
  await submit(page);
  await expect(page.locator('#password-error')).toHaveText('请输入登录密码。');
  await expect(page.locator('#password')).toBeFocused();

  await page.locator('#password').fill('12345');
  await submit(page);
  await expect(page.locator('#password-error')).toHaveText('密码长度需为 6–20 位。');
  await expect(page.locator('#password')).toBeFocused();

  await page.locator('#account').fill('bad@');
  await page.locator('#password').fill('12345');
  await submit(page);
  await expect(page.locator('#account-error')).toBeVisible();
  await expect(page.locator('#password-error')).toBeVisible();
  await expect(page.locator('#account')).toBeFocused();
});

test('VAL-005 password limit and bypassed limit', async ({ page }) => {
  await page.locator('#account').fill('explorer@example.com');
  await page.locator('#password').fill('123456789012345678901');
  expect(await page.locator('#password').inputValue()).toHaveLength(20);

  await page.evaluate(() => {
    const input = document.querySelector('#password');
    input.value = '123456789012345678901';
  });
  await submit(page);
  await expect(page.locator('#password-error')).toHaveText('密码长度需为 6–20 位。');
  await expect(page.locator('#login-button')).toBeEnabled();
});

test('VAL-006 blur validation, error recovery, and state cleanup', async ({ page }) => {
  await page.locator('#account').fill('bad@');
  await page.locator('#password').fill('12345');
  await page.evaluate(() => document.querySelector('#account').blur());
  await page.evaluate(() => document.querySelector('#password').blur());
  await expect(page.locator('#account-error')).toContainText('请输入有效邮箱');
  await expect(page.locator('#password-error')).toHaveText('密码长度需为 6–20 位。');

  await page.locator('#account').fill('explorer@example.com');
  await page.locator('#password').fill('123456');
  await expect(page.locator('#account-error')).toBeHidden();
  await expect(page.locator('#password-error')).toBeHidden();

  await submit(page);
  await expect(page.locator('#form-status')).toContainText('前端校验通过');
  await page.locator('#account').fill('explorer@example.org');
  await expect(page.locator('#form-status')).toBeHidden();
  await page.locator('#password').fill('654321');
  await expect(page.locator('#form-status')).toBeHidden();
});

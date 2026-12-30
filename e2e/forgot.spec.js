const { test, expect } = require('playwright/test');

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
});

test('FORGOT-001 recovery prefill and cancel', async ({ page }) => {
  await page.locator('#account').fill('explorer@example.com');
  await page.locator('#forgot-button').click();
  await expect(page.locator('#forgot-dialog')).toBeVisible();
  await expect(page.locator('#recovery-account')).toHaveValue('explorer@example.com');
  await expect(page.locator('#recovery-account')).toBeFocused();

  await page.locator('[data-close="forgot-dialog"]').click();
  await expect(page.locator('#forgot-dialog')).toBeHidden();
  await expect(page.locator('#account')).toHaveValue('explorer@example.com');

  await page.locator('#forgot-button').click();
  await page.locator('#recovery-account').fill('bad@');
  await page.locator('#forgot-form button[type="submit"]').click();
  await expect(page.locator('#recovery-error')).toBeVisible();
  await page.locator('[data-close="forgot-dialog"]').click();

  await page.locator('#forgot-button').click();
  await expect(page.locator('#recovery-error')).toBeHidden();
  await expect(page.locator('#recovery-account')).toBeFocused();
});

test('FORGOT-002 recovery validation and demo completion', async ({ page }) => {
  await page.locator('#forgot-button').click();

  await page.locator('#forgot-form button[type="submit"]').click();
  await expect(page.locator('#recovery-error')).toHaveText('请输入游戏账号。');
  await expect(page.locator('#recovery-account')).toBeFocused();

  await page.locator('#recovery-account').fill('bad@');
  await page.locator('#forgot-form button[type="submit"]').click();
  await expect(page.locator('#recovery-error')).toHaveText('请输入有效邮箱、手机号或 3–24 位玩家 ID。');
  await expect(page.locator('#recovery-account')).toBeFocused();

  await page.locator('#recovery-account').fill('explorer@example.com');
  await page.locator('#forgot-form button[type="submit"]').click();
  await expect(page.locator('#forgot-dialog')).toBeHidden();
  await expect(page.locator('#toast-message')).toHaveText('找回流程演示完成：未发送任何邮件或短信。');
});

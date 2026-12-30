const { test, expect } = require('playwright/test');
const { capture, assertNoHorizontalOverflow } = require('./helpers');

test.describe.configure({ mode: 'parallel' });

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
});

test('UI-001 desktop initial rendering', async ({ page }, testInfo) => {
  await expect(page.getByRole('heading', { name: '星渊回响' })).toBeVisible();
  await expect(page.getByText('纯前端交互演示，不会发送账号信息')).toBeVisible();
  await expect(page.locator('#account')).toBeVisible();
  await expect(page.locator('#password')).toBeVisible();
  await expect(page.locator('#server-trigger')).toContainText('星港 01 · 亚洲');
  await expect(page.locator('#selected-latency')).toHaveText('28 ms');
  await expect(page.locator('#remember')).toBeVisible();
  await expect(page.locator('#forgot-button')).toBeVisible();
  await expect(page.locator('#login-button')).toBeVisible();
  await expect(page.locator('#guest-button')).toBeVisible();
  await assertNoHorizontalOverflow(page);
  await capture(page, testInfo, 'ui-001-desktop');
});

test('UI-002 mobile content is reachable', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.scene')).toBeVisible();
  await expect(page.locator('.login-panel')).toBeVisible();
  const order = await page.evaluate(() => {
    const scene = document.querySelector('.scene').getBoundingClientRect();
    const panel = document.querySelector('.login-panel').getBoundingClientRect();
    return { sceneTop: scene.top, panelTop: panel.top, sceneBottom: scene.bottom, panelBottom: panel.bottom };
  });
  expect(order.sceneTop).toBeLessThan(order.panelTop);
  await page.locator('#password-toggle').click();
  await page.locator('#server-trigger').click();
  await expect(page.locator('#server-dialog')).toBeVisible();
  await page.locator('#server-dialog .server-option').nth(1).click();
  await page.locator('#guest-button').click();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(page.locator('.privacy-note')).toBeVisible();
  await assertNoHorizontalOverflow(page);
  await capture(page, testInfo, 'ui-002-mobile');

  await page.setViewportSize({ width: 320, height: 800 });
  await assertNoHorizontalOverflow(page);
  await capture(page, testInfo, 'ui-002-mobile-320');
});

test('UI-003 responsive breakpoints and short viewport', async ({ page }) => {
  await page.setViewportSize({ width: 860, height: 900 });
  let media = await page.evaluate(() => window.matchMedia('(max-width: 860px)').matches);
  expect(media).toBe(true);

  await page.setViewportSize({ width: 861, height: 900 });
  media = await page.evaluate(() => window.matchMedia('(max-width: 860px)').matches);
  expect(media).toBe(false);

  await page.setViewportSize({ width: 1366, height: 720 });
  await assertNoHorizontalOverflow(page);
  const scrollable = await page.evaluate(() => document.documentElement.scrollHeight > document.documentElement.clientHeight);
  expect(scrollable).toBe(true);
  await page.locator('#login-button').scrollIntoViewIfNeeded();
  await expect(page.locator('#login-button')).toBeVisible();
});

test('UI-004 local resources and runtime health', async ({ page }) => {
  const consoleErrors = [];
  const pageErrors = [];
  const badResponses = [];
  const requests = [];
  page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('request', request => requests.push(request.url()));
  page.on('response', response => { if (response.status() >= 400) badResponses.push(`${response.status()} ${response.url()}`); });

  await page.goto('/');
  await page.waitForLoadState('networkidle');
  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
  expect(badResponses).toEqual([]);
  expect(requests.some(url => !url.startsWith('http://127.0.0.1:8123'))).toBe(false);

  const resourceHealth = await page.evaluate(() => ({
    stylesheets: document.styleSheets.length > 0,
    images: Array.from(document.images).every(img => img.complete && img.naturalWidth > 0),
    scripts: Array.from(document.scripts).every(script => script.dataset.loaded !== 'false'),
  }));
  expect(resourceHealth.stylesheets).toBe(true);
  expect(resourceHealth.images).toBe(true);

  await page.reload();
  await page.waitForLoadState('networkidle');
  expect(consoleErrors).toEqual([]);
});

test('UI-005 file protocol directly opens the static page', async ({ page }) => {
  const path = require('node:path');
  const fileUrl = 'file://' + path.resolve(__dirname, '../index.html');
  await page.goto(fileUrl);
  await expect(page.getByRole('heading', { name: '星渊回响' })).toBeVisible();
  await page.locator('#login-button').click();
  await expect(page.locator('#account-error')).toBeVisible();
  await page.locator('#password-toggle').click();
  await expect(page.locator('#password')).toHaveAttribute('type', 'text');
  await page.locator('#server-trigger').click();
  await expect(page.locator('#server-dialog')).toBeVisible();
  await page.locator('#server-dialog .server-option').nth(1).click();
  await expect(page.locator('#selected-server')).toHaveText('星港 02 · 欧洲');
});

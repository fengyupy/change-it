const fs = require('node:fs');
const path = require('node:path');

const BASE_URL = 'http://127.0.0.1:8123/';

async function openPage(page, url = '/') {
  await page.goto(url);
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
}

async function capture(page, testInfo, name) {
  const dir = path.join(__dirname, 'artifacts', testInfo.project.name);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${name}.png`);
  await page.screenshot({ path: file, fullPage: true });
  return file;
}

async function assertNoHorizontalOverflow(page) {
  const overflow = await page.evaluate(() => ({
    doc: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    body: document.body.scrollWidth - document.body.clientWidth,
  }));
  if (overflow.doc > 1 || overflow.body > 1) {
    throw new Error(`horizontal overflow: ${JSON.stringify(overflow)}`);
  }
}

async function visibleControls(page) {
  return page.evaluate(() => {
    const controls = [
      '#account', '#password', '#password-toggle', '#server-trigger', '#remember',
      '#forgot-button', '#login-button', '#guest-button',
    ];
    return controls.map(selector => {
      const el = document.querySelector(selector);
      const rect = el.getBoundingClientRect();
      return { selector, height: rect.height, width: rect.width };
    });
  });
}

module.exports = {
  BASE_URL,
  openPage,
  capture,
  assertNoHorizontalOverflow,
  visibleControls,
};

/** 本地截图工具：puppeteer-core + 系统 Chrome 无头打开页面，保存 captureDataUrl() 到 reference/shots/。
 *  用法：node tools/capture.mjs <name> ["<query>"] [w] [h] [settleMs]
 *  例： node tools/capture.mjs t1-c2 "pose=C2&size=1440x900" */
import puppeteer from 'puppeteer-core';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const [name, query = '', w = '1440', h = '900', settle = '5000'] = process.argv.slice(2);
if (!name) {
  console.error('usage: node tools/capture.mjs <name> [query] [w] [h] [settleMs]');
  process.exit(1);
}
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--enable-unsafe-webgpu', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars'],
});
const page = await browser.newPage();
await page.setViewport({ width: Number(w), height: Number(h), deviceScaleFactor: 1 });
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') console.log('[console]', m.type(), m.text());
});
page.on('pageerror', (e) => console.log('[pageerror]', e.message));

await page.goto(`http://localhost:5173/?${query}`, { waitUntil: 'networkidle0', timeout: 30000 });
await page.waitForFunction(() => window.__mapApp instanceof Object, { timeout: 15000 });
await new Promise((r) => setTimeout(r, Number(settle)));

const dataUrl = await page.evaluate(async () => {
  const app = window.__mapApp;
  app.focus.update();
  return app.captureDataUrl();
});
const b64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
const out = path.join(root, 'reference', 'shots', `${name}.png`);
writeFileSync(out, Buffer.from(b64, 'base64'));
console.log('saved', out);
await browser.close();

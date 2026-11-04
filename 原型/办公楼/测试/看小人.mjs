// 打开小人样品页截图：整体、近景、各状态、手机宽度；收集网页报错
import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');
const PAGE = 'http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/figures.html';
const out = (n) => `${S}/截图/${n}.png`;
const only = process.argv[2] || 'all';
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
await page.goto(PAGE);
await page.waitForTimeout(3000);
await page.screenshot({ path: out('01-整体') });
// 近景：把镜头拉近到中间
await page.evaluate(() => { const c = window.__figs.camera; c.fov = 11; c.updateProjectionMatrix(); });
await page.waitForTimeout(800);
await page.screenshot({ path: out('02-近景') });
if (only === 'all') {
  for (const s of ['waiting', 'done', 'idle']) {
    await page.evaluate(() => { const c = window.__figs.camera; c.fov = 26; c.updateProjectionMatrix(); });
    await page.click(`#segStatus [data-v="${s}"]`);
    await page.waitForTimeout(500);
    await page.screenshot({ path: out('03-' + s) });
  }
  await page.click('#segEyes [data-v="white"]');
  await page.click('#segStatus [data-v="mixed"]');
  await page.evaluate(() => { const c = window.__figs.camera; c.fov = 11; c.updateProjectionMatrix(); });
  await page.waitForTimeout(800);
  await page.screenshot({ path: out('04-有眼白近景') });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => { const c = window.__figs.camera; c.fov = 26; c.updateProjectionMatrix(); });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: out('05-手机') });
}
console.log(errors.length ? errors.join('\n') : '没有报错');
await browser.close();

import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const PAGE = 'http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/office.html';
const only = process.argv[2];
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(PAGE, { timeout: 90000 }); await p.waitForTimeout(3500);
await p.evaluate(() => { window.__office.crew.demo = false; });
for (const n of (only ? [only] : ['histyle-next-10', 'histyle-next-codex-2', 'Codex 1', 'Claude 3'])) {
  await p.evaluate((n) => [...document.querySelectorAll('[data-sec="need"] .need')].find((r) => r.querySelector('b').textContent === n).querySelector('.go').click(), n);
  await p.waitForTimeout(3000);
  await p.screenshot({ path: `${S}/截图/页2-${n}-上.png`, timeout: 180000 });
  const f = p.frames().find((x) => x.url().includes('/asks/'));
  const h = await f.evaluate(() => { scrollTo(0, document.body.scrollHeight); return document.body.scrollHeight; });
  await p.waitForTimeout(800);
  await p.screenshot({ path: `${S}/截图/页2-${n}-下.png`, timeout: 180000 });
  console.log(n, '页面高', h);
}
console.log('errors', errs);
await browser.close();

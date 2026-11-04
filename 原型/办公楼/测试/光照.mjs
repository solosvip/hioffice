// 光照：拖到一天里几个时刻各拍一张全景，并核对屏上的说明文字
import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, '');
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto('http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/office.html');
await p.waitForTimeout(5000);
await p.evaluate(() => { window.__office.crew.demo = false; });
const times = (process.argv[2] || '07:30,12:00,15:30,17:05,21:00').split(',');
for (const t of times) {
  const [h, m] = t.split(':').map(Number);
  await p.evaluate((v) => { const r = document.getElementById('lightTime'); r.value = String(v); r.dispatchEvent(new Event('input')); }, h * 60 + m);
  await p.waitForTimeout(2500);
  console.log(t, await p.evaluate(() => document.getElementById('lightInfo').textContent));
  await p.screenshot({ path: `${S}/截图/光照-${t.replace(':', '')}.png`, timeout: 180000 });
}
console.log('errors', errs);
await b.close();

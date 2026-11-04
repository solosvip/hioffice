// 打开工作楼层页，按视角各截一张；打印页面报错
import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');
const views = (process.argv[2] || 'all').split(',');
const tag = process.argv[3] || '';
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await browser.newPage({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1.5 });
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[console]', m.text()); });
p.on('pageerror', (e) => console.log('[pageerror]', e.message));
await p.goto('http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/office.html', { timeout: 90000 });
await p.waitForTimeout(2500);
if (process.env.MARKERS) await p.click('#btnMarkers');
if (process.env.ACCENT) await p.click(`#segAccent [data-v="${process.env.ACCENT}"]`);
for (const v of views) {
  await p.evaluate((v) => window.__office.goView(v, true), v);
  await p.waitForTimeout(1200);
  await p.screenshot({ path: `${S}/截图/楼层-${v}${tag}.png` });
}
await browser.close();

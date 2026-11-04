import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await browser.newPage({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1.5 });
p.on('pageerror', (e) => console.log('[pageerror]', e.message));
await p.goto('http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/office.html', { timeout: 90000 });
await p.waitForTimeout(2500);
await p.evaluate(() => {
  const O = window.__office, crew = O.crew, ctx = { camera: O.camera, pointerRay: null };
  crew.demo = false;
  for (const m of crew.members) crew.setStatus(m, 'idle');
  for (let i = 0; i < 2400; i++) { crew.update(1 / 60, O.camera); for (const f of crew.figures) f.update(1 / 60, ctx); }
  O.goView('lounge', true);
  console.log(crew.members.map((m) => m.name + ':' + m.place?.spot).join(' '));
});
await p.waitForTimeout(1500);
await p.screenshot({ path: `${S}/截图/楼层-lounge-坐好.png` });
await browser.close();

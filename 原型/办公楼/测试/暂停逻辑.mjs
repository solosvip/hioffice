import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await browser.newPage({ viewport: { width: 1440, height: 860 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto('http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/office.html', { timeout: 90000 }); await p.waitForTimeout(3500);
const r = await p.evaluate(() => {
  const o = window.__office, c = o.crew; c.demo = false;
  const sim = (sec) => { for (let i = 0; i < sec / 0.05; i++) { c.update(0.05, o.camera); for (const f of c.figures) f.update(0.05, { camera: o.camera, pointerRay: null }); } };
  const m = c.members[1];
  c.go(m, { spot: 'sofaR' });
  sim(1.5);
  const at = () => m.f.root.position.clone();
  const out = {};
  // 走到半路时停住
  m.hold = true; sim(0.6); const a = at(); sim(10); const b = at();
  out['停住 10 秒挪了'] = +a.distanceTo(b).toFixed(3);
  m.hold = false; sim(10); const d = at();
  out['放开 10 秒挪了'] = +b.distanceTo(d).toFixed(2);
  out['到沙发没有'] = m.place?.spot ?? null;
  return out;
});
console.log(JSON.stringify(r), 'errors', errs);
await browser.close();

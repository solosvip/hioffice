import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await browser.newPage({ viewport: { width: 1440, height: 860 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto('http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/office.html', { timeout: 90000 }); await p.waitForTimeout(3500);
await p.evaluate(() => { window.__office.crew.demo = false; });
const name = await p.evaluate(() => window.__office.crew.members[2].name);
await p.evaluate((n) => [...document.querySelectorAll('.col-right .row')].find((r) => r.dataset.name === n).click(), name);
const measure = (tag) => p.evaluate(([n, tag]) => {
  const o = window.__office, m = o.crew.byName(n), cam = o.camera;
  const top = m.f.root.position.clone(); top.y += m.f.shape.top * m.f.root.scale.y;
  m.f.hopper.getWorldPosition(new top.constructor()); 
  const v = new top.constructor(0, m.f.shape.top, 0); m.f.hopper.localToWorld(v); v.project(cam);
  const headY = (1 - v.y) / 2 * innerHeight;
  const face = m.f.badgeEl.querySelector('.b-face').getBoundingClientRect();
  const nt = m.tag.element.querySelector('span').getBoundingClientRect();
  const bub = document.getElementById('bubble').getBoundingClientRect();
  return { 镜头距离: +cam.position.distanceTo(o.controls.target).toFixed(1), 状态牌到头顶: +(headY - face.bottom).toFixed(1), 名字和牌中线差: +((nt.top + nt.bottom) / 2 - (face.top + face.bottom) / 2).toFixed(1), 气泡底到牌顶: +(face.top - bub.bottom).toFixed(1) };
}, [name, tag]);
await p.waitForTimeout(14000);
console.log('拉近', JSON.stringify(await measure()));
await p.screenshot({ path: `${S}/截图/头顶-拉近.png` });
// 镜头沿视线退到全楼距离的 1.0 倍（缩小）
await p.mouse.move(720, 500);
for (let i = 0; i < 25; i++) { await p.mouse.wheel(0, 120); await p.waitForTimeout(150); }
await p.waitForTimeout(4000);
console.log('缩小', JSON.stringify(await measure()));
await p.screenshot({ path: `${S}/截图/头顶-缩小.png` });
console.log('errors', errs);
await browser.close();

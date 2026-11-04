import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto('http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/office.html');
await p.waitForTimeout(5000);
await p.evaluate(() => { window.__office.crew.demo = false; });
await p.screenshot({ path: `${S}/截图/大屏-全景.png`, timeout: 180000 });
// 屏幕中心投到屏幕上的位置，点一下
const pt = await p.evaluate(() => {
  const o = window.__office; let face;
  o.scene.traverse((x) => { if (x.isMesh && x.material?.emissiveMap && !x.material.userData.night && x.geometry.parameters?.width > 1.5) face = x; });
  const v = face.getWorldPosition(new (face.position.constructor)()).project(o.camera);
  return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight };
});
await p.mouse.click(pt.x, pt.y);
await p.waitForTimeout(800);
const opened = await p.evaluate(() => document.getElementById('plan').classList.contains('open'));
// 计划变化：第 4 项做完 → 屏上重画
const r = await p.evaluate(() => {
  const B = window.__office.board, f = B.floor(B.current);
  let tex; window.__office.scene.traverse((x) => { if (x.isMesh && x.material?.emissiveMap && !x.material.userData.night && x.geometry.parameters?.width > 1.5) tex = x.material.map; });
  const v0 = tex.version;
  for (let i = 0; i < 5; i++) B.emit();
  const v1 = tex.version;
  f.plan.items[3].status = 'done'; f.plan.items[4].status = 'doing'; B.emit();
  return { 无关通知不重画: v1 === v0, 计划变了重画: tex.version > v1 };
});
console.log('点大屏打开面板', opened, r, 'errors', errs);
await b.close();

import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1200, height: 800 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto('http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/office.html');
await p.waitForTimeout(4000);
const shots = JSON.parse(process.argv[2]);
for (const [name, tx, ty, tz, cx, cy, cz] of shots) {
  await p.evaluate(([tx, ty, tz, cx, cy, cz]) => {
    const o = window.__office; o.crew.demo = false;
    document.body.classList.add('shot');
    o.controls.target.set(tx, ty, tz); o.camera.position.set(cx, cy, cz); o.camera.clearViewOffset?.(); o.camera.updateProjectionMatrix(); o.controls.update();
  }, [tx, ty, tz, cx, cy, cz]);
  await p.waitForTimeout(2500);
  await p.screenshot({ path: `${S}/截图/近景-${name}.png`, timeout: 180000 });
}
console.log('errors', errs); await b.close();

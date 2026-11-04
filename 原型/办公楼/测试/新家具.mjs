// 站立圆桌、窗边吧台、椅子脚的近景：把小人直接摆到凳子上，看坐上去碰不碰桌子；顺带检查没有报错
// 用法：node 新家具.mjs        截图存到 截图/新家具-*.png
import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');

const browser = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 2 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto('http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/office.html');
await page.waitForTimeout(3000);
await page.evaluate(() => document.querySelector('#segLight button[data-v="fixed"]').click());
// 关掉自动演示，把小人摆到凳子上（最胖的球形和组长同款团子也摆上去）
await page.evaluate(async () => {
  const { placeAt } = await import('./office/routes.js');
  const c = window.__office.crew;
  c.demo = false;
  const spots = ['stool0', 'stool1', 'stool2', 'bar0', 'bar1', 'bar2', 'bar3'];
  c.members.forEach((m, i) => {
    if (!spots[i]) return;
    m.status = 'idle'; m.f.setStatus('idle');
    m.legs = []; m.leg = null; m.place = { spot: spots[i] }; m.idleSpot = spots[i];
    c.sit(m, placeAt(m.place));
  });
  document.getElementById('hud')?.setAttribute('hidden', '');
});
const shots = {
  圆桌: [[-4.6, 0.8, 4.0], [-1.6, 3.2, 9.0]],
  圆桌侧面: [[-4.6, 0.8, 4.0], [-0.8, 1.6, 4.2]],
  吧台: [[-0.15, 0.9, -4.0], [1.5, 3.4, 1.6]],
  吧台全景: [[-0.5, 0.6, -2.5], [6, 9, 9]],
  椅子脚: [[-1.0, 0.15, 1.6], [-0.2, 0.55, 2.7]],
};
for (const [name, [t, p]] of Object.entries(shots)) {
  await page.evaluate(([t, p]) => {
    const o = window.__office;
    o.controls.minDistance = 0.5; o.controls.minPolarAngle = 0; o.controls.maxPolarAngle = Math.PI;
    o.controls.minAzimuthAngle = -Infinity; o.controls.maxAzimuthAngle = Infinity;
    o.controls.target.set(...t); o.camera.position.set(...p); o.camera.setViewOffset(innerWidth, innerHeight, 0, 0, innerWidth, innerHeight); o.camera.updateProjectionMatrix(); o.controls.update();
  }, [t, p]);
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${S}/截图/新家具-${name}.png` });
}
console.log('报错', errors);
await browser.close();

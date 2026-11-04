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
const look = (t, p) => page.evaluate(([t, p]) => {
  const o = window.__office;
  o.controls.minDistance = 0.5; o.controls.minPolarAngle = 0; o.controls.maxPolarAngle = Math.PI;
  o.controls.minAzimuthAngle = -Infinity; o.controls.maxAzimuthAngle = Infinity;
  o.controls.target.set(...t); o.camera.position.set(...p); o.camera.setViewOffset(innerWidth, innerHeight, 0, 0, innerWidth, innerHeight); o.camera.updateProjectionMatrix(); o.controls.update();
}, [t, p]);
const shoot = async (name) => { await page.waitForTimeout(700); await page.screenshot({ path: `${S}/截图/新家具-${name}.png` }); };
// 先趁凳子上没人，拍一张空凳子
await page.evaluate(() => { window.__office.crew.demo = false; document.getElementById('hud')?.setAttribute('hidden', ''); });
await look([-0.6, 0.55, -4.0], [0.6, 1.5, -1.6]);
await shoot('空凳子');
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
  休息区: [[5.2, 0.3, 3.0], [5.2, 2.2, 7.0]],
};
for (const [name, [t, p]] of Object.entries(shots)) { await look(t, p); await shoot(name); }
// 夜里 22:00 看吧台灯带
await page.evaluate(() => {
  document.querySelector('#segLight button[data-v="scrub"]').click();
  const r = document.getElementById('lightTime'); r.value = 1320; r.dispatchEvent(new Event('input', { bubbles: true }));
});
await look(...shots.吧台);
await shoot('吧台夜里');
await look([-0.15, 0.9, -4.0], [0.2, 4.2, 0.2]);
await shoot('吧台夜里俯看');
await look(...shots.吧台全景);
await shoot('吧台夜里全景');
await look([-4.8, 0.6, 1.0], [2.0, 7.5, 9.5]);
await shoot('圆桌和电话间夜里');
await look(...shots.休息区);
await shoot('休息区夜里');
await look([5.2, 0.7, -2.3], [5.0, 6.0, 2.2]);
await shoot('组长桌夜里');
console.log('报错', errors);
await browser.close();

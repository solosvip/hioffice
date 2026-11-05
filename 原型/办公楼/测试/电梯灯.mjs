// 玻璃电梯轿厢里的灯：白天关、夜里亮；跟着轿厢上下走；轿厢走到楼下淡出时灯也跟着暗。先开预览，再 node 原型/办公楼/测试/电梯灯.mjs
import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, '');
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await browser.newPage({ viewport: { width: 800, height: 500 } });
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
await p.goto('http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/office.html', { timeout: 90000 });
await p.waitForTimeout(2500);
const out = await p.evaluate(async () => {
  const { LIFT } = await import('./office/layout.js');
  const { DROP } = await import('./office/lift.js');
  const O = window.__office, crew = O.crew, down = crew.lifts.down;
  O.renderer.setAnimationLoop(null);
  crew.demo = false;
  const res = [];
  const check = (ok, what, extra = '') => res.push([ok, what, extra]);
  const setTime = (min) => {
    document.querySelector('#segLight button[data-v="scrub"]').click();
    const r = document.getElementById('lightTime'); r.value = min; r.dispatchEvent(new Event('input', { bubbles: true }));
  };
  // 轿厢灯：挂在楼层上、标了 userData.k 的点光源，在电梯井那边（核心筒墙外面）
  const lights = [];
  O.floor.traverse((o) => { if (o.isPointLight && o.userData.k && o.position.x < LIFT.back + 1.8 && o.position.x > LIFT.back) lights.push(o); });
  const dl = lights.find((l) => Math.abs(l.position.z - down.zc) < 0.1);
  check(lights.length === 2 && !!dl, '两部轿厢各有一盏灯', `${lights.length} 盏`);
  setTime(13 * 60); O.step(1 / 30);
  check(lights.every((l) => l.intensity < 0.05), '白天轿厢灯关着', lights.map((l) => l.intensity.toFixed(2)).join('/'));
  setTime(22 * 60); O.step(1 / 30);
  const on = dl.intensity;
  check(lights.every((l) => l.intensity > 1), '夜里轿厢灯亮着', lights.map((l) => l.intensity.toFixed(2)).join('/'));
  // 三个人坐下楼那部走：灯跟着轿厢往下，走到楼下时灭掉
  for (const m of crew.members.slice(0, 3)) crew.remove(m);
  const dt = 1 / 30;
  let t = 0, offCar = 0, lowest = on;
  while (t < 90 && !(down.state === 'away' && down.y <= -DROP + 0.01)) {
    O.step(dt); t += dt;
    if (Math.abs(dl.position.y - (down.y + LIFT.carH - 0.35)) > 1e-6) offCar++;
    lowest = Math.min(lowest, dl.intensity);
  }
  check(down.state === 'away' && offCar === 0, '灯跟着轿厢上下', `${offCar} 帧没跟上`);
  check(lowest < on * 0.01, '轿厢走到楼下淡出时灯也灭了（不到原来的 1%）', `最暗 ${lowest.toFixed(3)}`);
  while (t < 120 && down.state === 'away') { O.step(dt); t += dt; }
  check(Math.abs(dl.intensity - on) < 1e-6, '轿厢回到这层，灯又亮回原样', dl.intensity.toFixed(2));
  return res;
});
for (const [ok, what, extra] of out) console.log(ok ? '通过' : '不对', what, extra);
console.log('报错', errors);
await browser.close();
process.exit(out.every((r) => r[0]) && !errors.length ? 0 : 1);

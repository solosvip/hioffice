// 我的办公室（现在只有俯视背景）：有几组摆几间、每间人数对、房间不重叠、镜头正上方往下看、整片园区都在屏幕里、
// 画面是活的（等你的圈在跳、空闲的人在走、路上有人走）、没有面板；从楼层页回来不报错。先开预览，再 node 原型/我的办公室/测试/办公室.mjs
import { createRequire } from 'node:module';
const require = createRequire(decodeURIComponent(new URL('../../办公楼/测试/pw/package.json', import.meta.url).pathname));
const { chromium } = require('playwright-core');
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ROOM = 'http://127.0.0.1:8794/' + encodeURI('我的办公室/index.html');
const res = [], errors = [];
const check = (ok, what, extra = '') => res.push([!!ok, what, extra]);
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
p.on('pageerror', (e) => errors.push(e.message));
await p.goto(ROOM, { timeout: 90000 });
await p.waitForFunction(() => window.__room, null, { timeout: 30000 });
await p.waitForTimeout(1000);

const a = await p.evaluate(async () => {
  const { sample } = await import('./data.js');
  const { GAP } = await import('./campus.js');
  const R = window.__room, floors = sample().floors;
  R.renderer.setAnimationLoop(null);
  const rooms = R.plan.rooms;
  // 两间房之间至少隔一条小路
  let tight = 0;
  for (let i = 0; i < rooms.length; i++) for (let j = i + 1; j < rooms.length; j++) {
    const A = rooms[i], B = rooms[j];
    const gx = Math.abs(A.x - B.x) - (A.w + B.w) / 2, gz = Math.abs(A.z - B.z) - (A.d + B.d) / 2;
    if (Math.max(gx, gz) < GAP - 1e-6) tight++;
  }
  const dir = new (R.camera.position.constructor)(); R.camera.getWorldDirection(dir);
  // 每间房的四个角都在屏幕里
  const out = [];
  for (const r of rooms) for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const v = new (R.camera.position.constructor)(r.x + sx * r.w / 2, 0, r.z + sz * r.d / 2).project(R.camera);
    if (Math.abs(v.x) > 1 || Math.abs(v.y) > 1) out.push(r.f.id);
  }
  // 推着画面走 6 秒：等你的圈在跳、空闲的人在走、路上的人在走
  const all = R.rooms.flatMap((r) => r.people);
  const wait = all.find((q) => q.status === 'waiting'), idle = all.find((q) => q.status === 'idle'), walker = R.outdoors.walkers[0];
  const before = [wait.ring.scale.x, idle.g.position.x, walker.g.position.x + walker.g.position.z];
  const ringSeen = new Set();
  for (let i = 0; i < 180; i++) { R.step(1 / 30); ringSeen.add(wait.ring.scale.x.toFixed(2)); }
  return {
    ids: R.rooms.map((r) => r.f.id), want: floors.map((f) => f.id),
    people: R.rooms.map((r) => r.people.length).join(','), wantPeople: floors.map((f) => f.members.length).join(','),
    tight, down: [dir.x, dir.y, dir.z].map((v) => +v.toFixed(4)), out,
    ringMoves: ringSeen.size, idleMoved: Math.abs(idle.g.position.x - before[1]) > 0.05,
    walked: Math.abs(walker.g.position.x + walker.g.position.z - before[2]) > 0.5,
    panels: document.querySelectorAll('body > :not(#stage):not(script)').length,
  };
}).catch((e) => ({ err: e.message }));
check(!a.err, '页面里的检查跑得起来', a.err ?? '');
if (!a.err) {
  check(a.ids.join() === a.want.join(), '有几组就摆几间办公室，不摆「我的办公室」', a.ids.join(' '));
  check(a.people === a.wantPeople, '每间的人数和这组的人数一样', a.people);
  check(a.tight === 0, '房间不重叠，两间之间至少隔一条小路', `${a.tight} 对太挤`);
  check(a.down.join() === '0,-1,0', '镜头在正上方直直往下看', a.down.join(','));
  check(a.out.length === 0, '宽屏上所有办公室都完整在屏幕里', a.out.join(' '));
  check(a.ringMoves > 5 && a.idleMoved && a.walked, '画面是活的：等你的圈在跳、空闲的人在屋里走、路上有人走', JSON.stringify([a.ringMoves, a.idleMoved, a.walked]));
  check(a.panels === 0, '面板都清掉了，只剩背景', `${a.panels} 个别的元素`);
}
// 画面开销：画一帧，数画了几次
const calls = await p.evaluate(() => { const R = window.__room; R.renderer.info.reset(); R.renderer.render(R.scene, R.camera); return R.renderer.info.render.calls; });
check(calls > 0 && calls < 400, '每帧画的次数不超过 400', String(calls));

// 从楼层页点「我的办公室」回来：页面正常
const q = await browser.newPage({ viewport: { width: 1440, height: 900 } });
q.on('pageerror', (e) => errors.push(e.message));
await q.goto('http://127.0.0.1:8794/' + encodeURI('办公楼/office.html'), { timeout: 90000 });
await q.waitForSelector('#toRoom');
await q.click('#toRoom');
await q.waitForURL(/from=hioffice/, { timeout: 30000, waitUntil: 'commit' });
await q.waitForFunction(() => window.__room, null, { timeout: 30000 });
check(true, '从楼层页点「我的办公室」能回到这里');

for (const [ok, what, extra] of res) console.log(ok ? '通过' : '不对', what, extra);
console.log('报错', errors);
await browser.close();
process.exit(res.every((r) => r[0]) && !errors.length ? 0 : 1);

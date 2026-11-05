// 组长走动和坐电梯：不渲染、快进模拟，逐条核对规则。先开预览，再 node 原型/办公楼/测试/组长和电梯.mjs
//   离开：一趟最多 4 人；附近有人排队就不关门；门关着时没人站在门洞里；轿厢里的人跟着玻璃轿厢走，轿厢走出视野才算走了；人都走完
//   新来：一趟最多 4 人；一次只出来一个；最后都坐到自己的工位上；电梯里叫不回来的人走了以后会补上
//   组长：进出座位走桌子左边的近路；等你、工作中不下桌；闲 8 秒后起身巡视，在有人坐着的工位后面停下看；巡视完去休息；来活了回桌
//   汇报：组长在桌前 → 去汇报位；组长不在桌前 → 走到组长跟前面对面（隔约 0.95），不去组长桌；说完回工位
import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, '');
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto('http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/office.html', { timeout: 90000 });
await page.waitForTimeout(2500);

const r = await page.evaluate(async () => {
  let seed = 7; Math.random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const { X0, FLOOR, LIFT } = await import('./office/layout.js');
  const { CAP } = await import('./office/lift.js');
  const O = window.__office, crew = O.crew;
  O.renderer.setAnimationLoop(null);
  crew.demo = false;
  const out = [];
  const check = (ok, what, extra = '') => out.push(`${ok ? '通过' : '不对'} ${what} ${extra}`);
  const dt = 1 / 30;
  const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  let watch = null;
  // 每一帧：和页面一样走一步（含按要的人数补人）
  const step = (sec, every) => { for (let t = 0; t < sec; t += dt) { O.step(dt); every?.(); } };
  const until = (cond, max, every) => { let t = 0; while (!cond() && t < max) { step(dt, every); t += dt; } return t; };
  const seated = (m) => m.place?.seat === m.seat && !m.leg && !m.legs.length;
  const setAll = (s) => crew.members.forEach((m) => crew.setStatus(m, s));
  const count = (n) => document.querySelector(`#segCount [data-v="${n}"]`).click();

  // —— 先让大家都坐好、组长等你 ——
  crew.setStatus(crew.lead, 'waiting');
  setAll('working');
  until(() => crew.members.every(seated) && !crew.lead.leg && !crew.lead.legs.length, 60);

  // —— 离开：6 → 1，五个人坐电梯走 ——
  const down = crew.lifts.down;
  let maxRiders = 0, trips = 0, badClose = 0, inDoorway = 0, offCar = 0, goneEarly = 0, prev = down.state;
  const { DROP } = await import('./office/lift.js');
  let wasRiding = [];
  const doorway = (p, zc) => p.x < X0 + 0.05 && p.x > X0 - FLOOR.core && Math.abs(p.z - zc) < LIFT.door / 2; // 站在门洞里
  const watchDown = () => {
    // 上一帧还在轿厢里、这一帧不在名单里了：这时轿厢应该已经往下走出视野
    for (const m of wasRiding) if (!crew.members.includes(m) && !(down.state === 'away' && down.y <= -DROP + 0.05)) goneEarly++;
    wasRiding = [...down.riders];
    maxRiders = Math.max(maxRiders, down.riders.length);
    if (prev !== 'closing' && down.state === 'closing') {
      // 开始关门：要么满了，要么排队的人都不在（附近没人）
      const waiting = down.queue.filter((m) => m.qpos !== undefined).length;
      if (down.riders.length < CAP && waiting) badClose++;
    }
    if (prev === 'closing' && down.state === 'away') trips++;
    prev = down.state;
    for (const m of crew.members) {
      const p = m.f.root.position;
      if (down.open === 0 && doorway(p, down.zc)) inDoorway++;
      if (m.riding === down && Math.abs(m.f.root.position.y - down.y) > 1e-6) offCar++;
    }
  };
  count(1);
  until(() => crew.members.length === 1, 150, watchDown);
  check(crew.members.length === 1, '五个人都坐电梯走了', `剩 ${crew.members.length} 人`);
  check(maxRiders <= CAP && maxRiders >= 2, `一趟最多 ${CAP} 人`, `最多装了 ${maxRiders}`);
  check(trips >= 2, '人多时分两趟走', `走了 ${trips} 趟`);
  check(badClose === 0, '还有人在门口排队、没满时不关门', `${badClose} 次`);
  check(inDoorway === 0, '门关着时没人站在门洞里', `${inDoorway} 帧`);
  check(offCar === 0, '轿厢里的人跟着轿厢上下', `${offCar} 帧没跟上`);
  check(goneEarly === 0, '轿厢走出视野才算人走了', `${goneEarly} 次`);

  // —— 新来：1 → 6，五个人坐电梯上来 ——
  const up = crew.lifts.up;
  let maxUp = 0, twoOut = 0, close = 0;
  const watchUp = () => {
    maxUp = Math.max(maxUp, up.riders.length);
    const out = crew.members.filter((m) => !m.inLift && m.f.root.visible && doorway(m.f.root.position, up.zc));
    if (out.length > 1) twoOut++;
    const ms = crew.members.filter((m) => !m.inLift && !m.riding);
    for (let a = 0; a < ms.length; a++) for (let b = a + 1; b < ms.length; b++) if (flat(ms[a].f.root.position, ms[b].f.root.position) < 0.42) close++;
  };
  count(6);
  until(() => crew.members.length === 6 && crew.members.every(seated), 150, watchUp);
  check(crew.members.length === 6 && crew.members.every(seated), '新来的五个人都坐到了工位上');
  check(maxUp <= CAP && maxUp >= 2, `上来一趟最多 ${CAP} 人`, `最多装了 ${maxUp}`);
  check(twoOut === 0, '出电梯一次只出来一个', `${twoOut} 帧有两个人挤在门洞`);
  check(close < 30, '出来后没人贴在一起', `${close} 帧`);
  until(() => up.state === 'idle', 20);
  check(up.state === 'idle' && up.open === 0, '人出完了电梯关门');

  // —— 电梯门正在关、里面的人叫不回来时把人数调回 6：等他们走了，从另一部电梯补上来 ——
  count(1);
  until(() => down.state === 'closing' && down.riders.length > 0, 120);
  count(6);
  const t6 = until(() => crew.members.length === 6 && crew.members.every(seated) && !crew.members.some((m) => m.leaving), 150);
  check(crew.members.length === 6 && crew.members.every(seated), '电梯里的人叫不回来时，人数也会补齐', `${crew.members.length} 人，用了 ${t6.toFixed(0)} 秒`);

  // —— 排队的人一起被叫回来：从队尾开始一个一个走，不一起挤向过道 ——
  count(1);
  until(() => down.queue.filter((m) => m.qpos !== undefined).length >= 3, 60);
  const qpos = new Map(down.queue.map((m, k) => [m, k])); // 排在队里第几个（0 是队头）
  count(6);
  const inQ = crew.members.filter((m) => m.holdOut);
  const released = [];
  let tq = 0;
  until(() => crew.members.length === 6 && crew.members.every(seated), 120, () => {
    tq += dt;
    for (const m of inQ) if (!m.holdOut && !released.some((r) => r.m === m)) released.push({ m, t: tq });
  });
  const gaps = released.slice(1).map((r, i) => r.t - released[i].t);
  const backFirst = released.every((r, i) => !i || qpos.get(r.m) < qpos.get(released[i - 1].m));
  check(inQ.length >= 3 && released.length === inQ.length && gaps.every((g) => g > 0.7) && backFirst,
    '排队的人被叫回来：从队尾开始一个一个走', `${inQ.length} 人，按队里第几个走 ${released.map((r) => qpos.get(r.m)).join('→')}，间隔 ${gaps.map((g) => g.toFixed(1)).join('/')} 秒`);
  check(crew.members.every(seated), '叫回来的人都回到了工位');

  // —— 组长进出座位走桌子左边那条近路，不绕到桌子前面和右边 ——
  const { route } = await import('./office/routes.js');
  const len = (pts) => pts.reduce((a, q, i) => (i ? a + Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]) : 0), 0);
  const out1 = route({ lead: true }, { node: 'RB' });
  check(len(out1) < 4 && out1.every((q) => q[1] < -1.5), '组长从座位走到长桌背面过道不绕路', `${len(out1).toFixed(1)} 长`);

  // —— 组长：等你、工作中不下桌 ——
  const lead = crew.lead;
  const leftDesk = () => !lead.place.lead;
  crew.setStatus(lead, 'waiting');
  step(20);
  check(!leftDesk(), '组长等你时不下桌');
  crew.setStatus(lead, 'working');
  step(20);
  check(!leftDesk(), '组长工作中不下桌');

  // —— 组长闲下来：8 秒后起身，巡视，在有人坐着的工位后面停下看 ——
  crew.setStatus(lead, 'idle');
  const t0 = until(leftDesk, 20);
  check(t0 > 7.5 && t0 < 9.5, '闲下来大约 8 秒后起身', `${t0.toFixed(1)} 秒`);
  const visited = new Set(), looked = new Map();
  const watchLead = () => {
    const n = lead.place.node;
    if (n) visited.add(n);
    // 停下看的时候：离最近那个坐着的人多远、横着偏多少（肩膀斜后方，不是正后方）
    if (lead.patrol && !crew.meeting && lead.leg?.type === 'wait') {
      const p = lead.f.root.position;
      const near = crew.members.filter((o) => o !== lead && seated(o)).map((o) => o.f.root.position)
        .reduce((b, q) => (!b || Math.hypot(q.x - p.x, q.z - p.z) < Math.hypot(b.x - p.x, b.z - p.z) ? q : b), null);
      if (near) looked.set(near.x.toFixed(2) + ',' + near.z.toFixed(2), { d: Math.hypot(near.x - p.x, near.z - p.z), dx: Math.abs(near.x - p.x) });
    }
  };
  until(() => lead.place.spot && !lead.patrol, 120, watchLead);
  const looks = ['look0', 'look1', 'look2', 'look3', 'look4', 'look5'];
  check(looks.every((n) => visited.has(n)), '巡视走过了每个工位后面', [...visited].join(','));
  const L = [...looked.values()];
  check(looked.size >= 4, '在有人坐着的工位后面停下来看', `看了 ${looked.size} 个人`);
  check(L.every((v) => v.d > 0.6 && v.d < 1.0 && v.dx > 0.3), '看的时候站在肩膀斜后方、离人不到 1', L.map((v) => `隔${v.d.toFixed(2)} 偏${v.dx.toFixed(2)}`).join(' '));
  check(['sofaL', 'sofaR', 'armL', 'armR'].includes(lead.place.spot), '巡视完去休息区坐着', lead.place.spot);

  // —— 组长不在桌前时有人汇报：走到组长跟前面对面 ——
  const r = crew.members.find(seated);
  let wentToDesk = false, minD = 9, talkD = null;
  const watchTalk = () => {
    if (r.place?.spot === 'report') wentToDesk = true;
    if (crew.meeting?.state === 'on') {
      const d = flat(r.f.root.position, lead.f.root.position);
      minD = Math.min(minD, d);
      if (r.leg?.type === 'wait' && talkD === null) talkD = d;
    }
  };
  crew.setStatus(r, 'done');
  until(() => r.reported, 60, watchTalk);
  check(r.reported && !wentToDesk, '组长在休息时来人不去组长桌，直接找组长');
  check(talkD !== null && Math.abs(talkD - 0.95) < 0.2, '两个人面对面隔一小段站着', `隔 ${talkD?.toFixed(2)}`);
  check(minD > 0.75, '来人没撞到组长身上', `最近 ${minD.toFixed(2)}`);
  until(() => seated(r), 30);
  check(seated(r), '说完回到自己工位');

  // —— 组长巡视半路有人汇报：组长停下等，说完接着巡视 ——
  crew.setStatus(r, 'working');
  crew.setStatus(lead, 'working');
  until(() => lead.place.lead && !lead.legs.length && !lead.leg, 60);
  check(!!lead.place.lead, '来活了组长回桌');
  crew.setStatus(lead, 'idle');
  until(() => lead.patrol && lead.patrol.i >= 3, 40);
  const r2 = crew.members.find((m) => seated(m) && m.status !== 'done');
  crew.setStatus(r2, 'done');
  let talk2 = null;
  until(() => r2.reported, 60, () => { if (crew.meeting?.state === 'on' && r2.leg?.type === 'wait' && talk2 === null) talk2 = { d: flat(r2.f.root.position, lead.f.root.position), desk: !!lead.place.lead }; });
  check(talk2 && !talk2.desk && Math.abs(talk2.d - 0.95) < 0.2, '巡视半路来人：在组长身边面对面', talk2 ? `隔 ${talk2.d.toFixed(2)}` : '没碰上');
  until(() => !lead.patrol && lead.place.spot, 60);
  check(!lead.patrol && !!lead.place.spot, '说完组长接着巡视完、去休息', JSON.stringify(lead.place) + ' patrol=' + JSON.stringify(lead.patrol) + ' legs=' + lead.legs.length + ' ' + lead.leg?.type + ' meeting=' + crew.meeting?.state);

  // —— 有人等着汇报、还没开始说，组长来活了：先回桌，在桌前听（不在外面碰面） ——
  crew.setStatus(r2, 'working');
  until(() => lead.place.spot && !lead.patrol && !lead.leg && !lead.legs.length, 60);
  crew.setStatus(lead, 'idle');
  until(() => !lead.place.lead, 20);
  until(() => lead.patrol && lead.patrol.i >= 2, 40);
  const r4 = crew.members.find((m) => seated(m) && m.status !== 'done');
  crew.setStatus(r4, 'done');
  crew.setStatus(lead, 'working');
  let met = null;
  until(() => r4.reported, 60, () => { if (crew.meeting?.state === 'on' && met === null) met = { desk: !!lead.place.lead }; });
  check(r4.reported && met?.desk === true, '来活了先回桌，等着汇报的人到桌前汇报', JSON.stringify(met));
  crew.setStatus(r4, 'working');

  // —— 组长在桌前时汇报：照旧去汇报位 ——
  crew.setStatus(lead, 'waiting');
  until(() => lead.place.lead && !lead.legs.length && !lead.leg, 60);
  crew.setStatus(r2, 'working');
  const r3 = crew.members.find((m) => seated(m) && m.status !== 'done');
  let atReport = false;
  crew.setStatus(r3, 'done');
  until(() => r3.reported, 60, () => { if (r3.place?.spot === 'report') atReport = true; });
  check(atReport, '组长在桌前时去汇报位', `reported=${r3.reported} place=${JSON.stringify(r3.place)} lead=${JSON.stringify(lead.place)} meeting=${crew.meeting?.state} busy=${crew.reportBusy}`);
  return out;
});
for (const line of r) console.log(line);
console.log('报错', errors);
const bad = r.filter((l) => l.startsWith('不对')).length + errors.length;
await browser.close();
process.exit(bad ? 1 : 0);

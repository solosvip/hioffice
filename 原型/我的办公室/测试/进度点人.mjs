// 进度（早会）里点人：几组在工作时，挨个点每个座位上的组长都能请他上台，不被别的东西挡掉；场上只有看得见的人。
// 起因（11-07）：没开工的组原来只是藏起来，人还站在老位置，鼠标指过去先碰到看不见的人，指针变手指、点了却没用。
// 先开预览（README），在仓库根目录运行：node 原型/我的办公室/测试/进度点人.mjs
import { createRequire } from 'node:module';
const T = decodeURIComponent(new URL('../../办公楼/测试/', import.meta.url).pathname).replace(/\/$/, '');
const { chromium } = createRequire(`${T}/pw/package.json`)('playwright-core');
const PAGE = 'http://127.0.0.1:8794/%E6%88%91%E7%9A%84%E5%8A%9E%E5%85%AC%E5%AE%A4/%E8%BF%9B%E5%BA%A6/index.html?embed&bare';
const browser = await chromium.launch({ channel: 'chrome' }); // 用本机的 Chrome 和显卡画，软件模拟太慢
const p = await browser.newPage({ viewport: { width: 1500, height: 860 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(PAGE, { timeout: 90000 });
await p.waitForFunction(() => window.__m, null, { timeout: 60000 });
await p.evaluate(() => { let id = setTimeout(() => {}, 0); while (id--) { clearTimeout(id); clearInterval(id); } }); // 停掉自动换人
// 等所有小人走到位（地上的位置连着半秒没变）；判断写成同步的，waitForFunction 不等 async 函数
const settle = async () => {
  await p.evaluate(() => { window.__still = null; });
  await p.waitForFunction(() => { const m = window.__m.meeting, a = m.seats.flatMap((s) => [s.boss, ...s.members]).map((f) => `${f.root.position.x.toFixed(3)},${f.root.position.z.toFixed(3)}`).join(), w = window.__still, now = performance.now(); if (!w || w.a !== a) { window.__still = { a, t: now }; return false; } return now - w.t > 500; }, null, { timeout: 60000, polling: 100 });
};
const res = [];
const check = (ok, what, extra = '') => res.push([!!ok, what, extra]);
for (const n of [7, 4, 2]) {
  await p.evaluate((n) => window.__m.model.setWorking(n), n);
  await settle();
  // 场上的东西：3D 里的人都是在工作的组的、都看得见
  const scene = await p.evaluate(() => {
    const m = window.__m.meeting, ids = new Set(window.__m.model.groups.map((g) => g.id)), out = { all: 0, bad: [] };
    for (const s of m.seats) for (const f of [s.boss, ...s.members]) { out.all++; if (!ids.has(f.groupId) || !f.root.visible) out.bad.push(s.g.floor); }
    return { ...out, seats: m.seats.length, figs: m.stage.figures.length };
  });
  check(scene.seats === n && !scene.bad.length && scene.figs === scene.all, `${n} 组：场上只有这 ${n} 组的人，都看得见`, `座位 ${scene.seats}，场上的人 ${scene.figs}，座位上的人 ${scene.all}`);
  // 挨个点座位上的组长（台上那个除外）：点他身子中间，他就上台
  const ids = await p.evaluate(() => window.__m.meeting.seats.map((s) => s.g.id));
  const missed = [];
  for (const id of ids) {
    if (await p.evaluate(() => window.__m.meeting.speaker) === id) continue;
    const at = await p.evaluate((id) => window.__m.meeting.where(id), id);
    await p.mouse.move(at.x, at.y, { steps: 2 });
    await p.waitForTimeout(150);
    await p.mouse.down(); await p.mouse.up();
    await p.waitForTimeout(200);
    const sp = await p.evaluate(() => window.__m.meeting.speaker);
    if (sp !== id) missed.push(`${id}（台上是 ${sp}）`);
    await settle();
  }
  check(!missed.length, `${n} 组：点座位上的每个组长，都请上台了`, missed.join('、'));
}
check(!errs.length, '页面没有报错', errs.join('；'));
await browser.close();
for (const [ok, what, extra] of res) console.log(`${ok ? '✓' : '✗'} ${what}${extra ? `  · ${extra}` : ''}`);
const bad = res.filter((r) => !r[0]).length;
console.log(bad ? `━━ ${bad} 条没通过` : `━━ 全部 ${res.length} 条通过`);
process.exit(bad ? 1 : 0);

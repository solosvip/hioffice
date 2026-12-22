// 有人正在坐电梯时换组长、换楼层、人没了：快进 2 分钟后电梯得空着、门关着，场上人数等于名单人数。
// 自己开看板服务（--样例，读一份拷出来改着用的快照，不碰问答台）：node 原型/办公楼/测试/电梯换人.mjs
// 页面自己的动画先停住，只靠这里一步一步推，才能正好卡在「在楼下等」「在轿厢里」「正走进门」这些时刻换人
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';

const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, '');
const ROOT = `${S}/../../..`;
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');

const OUT = `${S}/截图/电梯换人`;
mkdirSync(OUT, { recursive: true });
const FILE = `${OUT}/快照.json`;
const BASE = JSON.parse(readFileSync(`${ROOT}/看板/测试/样例快照.json`, 'utf8'));
const FLOOR = '相册';
let snap = structuredClone(BASE);
const write = () => { writeFileSync(`${FILE}.新`, JSON.stringify(snap)); renameSync(`${FILE}.新`, FILE); };
write();

let bad = 0;
const check = (ok, what, extra = '') => { if (!ok) bad++; console.log(ok ? '通过' : '不对', what, extra); };

const service = spawn('python3', ['-B', `${ROOT}/看板/服务.py`, '--样例', FILE, '--端口', '0'], { stdio: ['ignore', 'pipe', 'inherit'] });
process.on('exit', () => service.kill()); // 中途抛错退出也收掉，不留看板服务进程
const port = await new Promise((done) => createInterface({ input: service.stdout }).once('line', (l) => done(JSON.parse(l).端口)));
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('pageerror', (e) => check(false, '页面报错', e.message));
const URL_ = `http://127.0.0.1:${port}/${['原型', '办公楼', 'office.html'].map(encodeURIComponent).join('/')}#${encodeURIComponent(FLOOR)}`;

// —— 名单：这一层要有谁（名字后面带 * 的是组长），推给页面并等它收到 ——
const who = (short) => `${FLOOR}-${short.replace('*', '')}`;
async function roster(list, floor = FLOOR) {
  const g = snap.组.find((x) => x.名 === floor);
  g.人 = list.map((s) => g.人.find((p) => p.名 === who(s))
    ?? { 名: who(s), 工具: 'Claude Code', 组长: false, 状态: '在岗', 在做: '新来的', 从: snap.时间 });
  list.forEach((s, i) => { g.人[i] = { ...g.人[i], 组长: s.endsWith('*') }; });
  snap.时间 += 1000;
  write();
  const want = list.map((s) => `${who(s)}${s.endsWith('*') ? '*' : ''}`).sort().join();
  await page.waitForFunction(([id, w]) => window.__office.board.floor(id)?.members.map((m) => `${m.name}${m.lead ? '*' : ''}`).sort().join() === w,
    [floor, want], { timeout: 15000 });
}

// 只让这里推着走
const freeze = () => page.evaluate(() => {
  const c = window.__office.crew, real = c.update.bind(c);
  c.update = (dt, camera) => { if (window.__manual) real(dt, camera); };
});
// 一步一步推，直到 cond（拿 crew 当 c）成立或推满 sec 秒。推的时候抛错要记下来：真画面里动画循环一抛错就不再要下一帧，3D 从此不动
const until = async (cond, sec = 60) => {
  const { ok, error } = await page.evaluate(([src, n]) => {
    const test = new Function('c', `return (${src});`);
    window.__manual = true;
    let ok = false, error = '';
    try {
      for (let i = 0; i <= n && !ok; i++) { ok = !!test(window.__office.crew); if (!ok && i < n) window.__office.step(1 / 20); }
    } catch (e) { error = String(e); }
    window.__manual = false;
    return { ok, error };
  }, [cond, Math.round(sec * 20)]);
  if (error) check(false, '往下推时报错（真画面里 3D 就此定住）', error);
  return ok;
};

// 让一个坐着的人站到上行电梯门口（等于正好路过），放开时回原处
const block = (name) => page.evaluate(async (who) => {
  const { SPOTS } = await import(new URL('office/routes.js', location.href).href);
  const m = window.__office.crew.members.find((o) => o.name === who);
  window.__stood = m.f.root.position.toArray();
  m.hold = true;
  m.f.root.position.set(SPOTS.liftOut.at.x, 0, SPOTS.liftOut.at.z);
}, name);
const unblock = (name) => page.evaluate((who) => {
  const m = window.__office.crew.members.find((o) => o.name === who);
  m.f.root.position.fromArray(window.__stood);
  m.hold = false;
}, name);

const state = () => page.evaluate(() => {
  const o = window.__office, c = o.crew, { up, down } = c.lifts;
  const all = [c.lead, ...c.members].filter(Boolean);
  return {
    up: `${up.state} 门${up.open} 厢${up.riders.length} 等${up.pending.length}${up.exiting ? ' 有人正出门' : ''}`,
    down: `${down.state} 门${down.open} 厢${down.riders.length} 队${down.queue.length} 回${down.out.length}${down.boarding ? ' 有人正进门' : ''}`,
    people: all.map((m) => m.name).sort(),
    stuck: all.filter((m) => m.inLift || m.riding || m.leaving).map((m) => m.name),
    // 场景里除了名单上的人还多出几样东西：拿掉的人又被电梯放回场里，这个数就会变
    extra: o.scene.children.length - all.filter((m) => !m.inLift).length,
  };
});
const EMPTY = 'idle 门0 厢0 等0';
const EMPTY_DOWN = 'idle 门0 厢0 队0 回0';

async function scene(title, start, body, floor = FLOOR) {
  snap = structuredClone(BASE);
  snap.时间 += 1e6;
  write();
  await page.goto('about:blank');
  await page.goto(URL_);
  await page.waitForFunction((id) => window.__office?.board.current === id && !!window.__office.crew.lead, FLOOR, { timeout: 15000 });
  await freeze();
  await roster(start);
  await until('false', 90); // 开场调整名单引起的走动先走完
  const base = (await state()).extra;
  const end = await body();
  if (end === null) return;
  await until('false', 120);
  const s = await state();
  const want = end.map(who).sort();
  const ok = s.up === EMPTY && s.down === EMPTY_DOWN && JSON.stringify(s.people) === JSON.stringify(want) && !s.stuck.length
    && (floor !== FLOOR || s.extra === base);
  check(ok, title, ok ? '' : JSON.stringify({ 上: s.up, 下: s.down, 场上: s.people.length, 名单: want.length, 卡住: s.stuck, 多出: s.extra - base }));
}
// 走到指定那一步；走不到说明场景没摆出来，算不对
async function reach(title, cond) {
  const ok = await until(cond);
  if (!ok) check(false, `${title}（没摆出这一步）`);
  return ok;
}

const e = `${FLOOR}-e5`, b = `${FLOOR}-b2`, c3 = `${FLOOR}-c3`;
const riding = `c.lifts.up.riders.some((m) => m.name === '${e}')`;

// 上行：新来的当了组长
for (const [title, cond] of [
  ['还在楼下等电梯时当了组长', `c.lifts.up.pending.some((m) => m.name === '${e}')`],
  ['上行途中当了组长', `${riding} && c.lifts.up.state === 'away'`],
  ['正走出轿厢时当了组长', `c.lifts.up.exiting?.name === '${e}'`],
]) {
  await scene(title, ['a1*', 'b2'], async () => {
    await roster(['a1*', 'b2', 'e5']);
    if (!await reach(title, cond)) return null;
    await roster(['e5*', 'a1', 'b2']);
    return ['a1', 'b2', 'e5'];
  });
}
// 上行：正坐电梯上来的组长被换下
await scene('组长还在轿厢里就换了人', ['a1*', 'b2'], async () => {
  await roster(['e5*', 'a1', 'b2']);
  if (!await reach('组长在轿厢里', `${riding} && c.lifts.up.state === 'away'`)) return null;
  await roster(['a1*', 'e5', 'b2']);
  return ['a1', 'b2', 'e5'];
});

// 下行：走到一半又回来当了组长
for (const [title, cond] of [
  ['正走进轿厢时回来当组长', `c.lifts.down.boarding?.name === '${b}'`],
  ['下行的轿厢里回来当组长', `c.lifts.down.riders.some((m) => m.name === '${b}')`],
]) {
  await scene(title, ['a1*', 'b2', 'c3'], async () => {
    await roster(['a1*', 'c3']);
    if (!await reach(title, cond)) return null;
    await roster(['b2*', 'a1', 'c3']);
    return ['a1', 'b2', 'c3'];
  });
}
// 一趟只装 4 个：第 5 个站在门口等下一趟
await scene('站在门口等下一趟时回来当组长', ['a1*', 'b2', 'c3', 'd4', 'e5', 'f6'], async () => {
  await roster(['a1*']);
  if (!await reach('第 5 个站在门口等', `c.lifts.down.state === 'away' && c.lifts.down.queue[0]?.qpos === 0`)) return null;
  const head = await page.evaluate(() => window.__office.crew.lifts.down.queue[0].name.split('-')[1]);
  await roster([`${head}*`, 'a1']);
  return ['a1', head];
});
await scene('排在队里第二个时回来当组长', ['a1*', 'b2', 'c3', 'd4'], async () => {
  await roster(['a1*']);
  if (!await reach('排队第二个', `c.lifts.down.queue[1]?.qpos === 1`)) return null;
  const second = await page.evaluate(() => window.__office.crew.lifts.down.queue[1].name.split('-')[1]);
  await roster([`${second}*`, 'a1']);
  return ['a1', second];
});

// 人突然没了
await scene('上行途中人就没了', ['a1*', 'b2'], async () => {
  await roster(['a1*', 'b2', 'e5']);
  if (!await reach('上行途中', riding)) return null;
  await roster(['a1*', 'b2']);
  return ['a1', 'b2'];
});
await scene('还在楼下等时人就没了', ['a1*', 'b2'], async () => {
  await roster(['a1*', 'b2', 'e5']);
  await roster(['a1*', 'b2']);
  return ['a1', 'b2'];
});
await scene('两个人一起在路上、其中一个当了组长', ['a1*'], async () => {
  await roster(['a1*', 'e5', 'f6']);
  if (!await reach('两个人在轿厢里', 'c.lifts.up.riders.length === 2')) return null;
  await roster(['f6*', 'a1', 'e5']);
  return ['a1', 'e5', 'f6'];
});

// 一下来很多人：上行电梯站满 4 个、楼下还有人等，开门那一下门口正好有人。轿厢里还有人没出来，门要等着
// （原来满员就马上关门，把人带下去再带回来；再接人时还会取到第 5 个位置报错）
await scene('满员开门时门口正好有人，后来的照样到位', ['a1*', 'b2'], async () => {
  await roster(['a1*', 'b2', 'c3', 'd4', 'e5', 'f6', 'g7']);
  const full = 'c.lifts.up.riders.length === 4 && c.lifts.up.pending.length > 0 && c.lifts.up.state === "opening"';
  if (!await reach('满员到站开门、楼下还有人等', full)) return null;
  const waiting = 'c.lifts.up.state === "open" && c.lifts.up.riders.length === 4';
  await block(b);
  await until('c.lifts.up.state === "away"', 8);
  check(await until(waiting, 0), '门口被挡着 8 秒：门一直开着，4 个人还在这层');
  await unblock(b);
  await until('c.lifts.up.riders.length === 0 || c.lifts.up.state !== "open"', 40);
  check(await until('c.lifts.up.state === "open" && c.lifts.up.riders.length === 0', 0), '这一趟的 4 个都从这层出来了，没被带下去');
  return ['a1', 'b2', 'c3', 'd4', 'e5', 'f6', 'g7'];
});

// 电梯里有人时换楼层再换回来
await scene('电梯里有人时换楼层', ['a1*', 'b2', 'c3'], async () => {
  await roster(['a1*', 'b2', 'e5']);
  if (!await reach('两部电梯都有人', `${riding} && c.lifts.down.queue.some((m) => m.name === '${c3}')`)) return null;
  await page.click('[data-sec="floors"] [data-view="音乐盒"]');
  await page.waitForFunction(() => window.__office.board.current === '音乐盒', null, { timeout: 15000 });
  await page.click(`[data-sec="floors"] [data-view="${FLOOR}"]`);
  await page.waitForFunction((id) => window.__office.board.current === id, FLOOR, { timeout: 15000 });
  return ['a1', 'b2', 'e5'];
}, '换过楼层');

await browser.close();
service.kill();
console.log(bad ? `${bad} 处不对` : '全部通过');
process.exit(bad ? 1 : 0);

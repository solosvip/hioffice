// 真数据下楼层页的走查：换楼层、人来人走、开着面板时来新快照、四种特殊画面、换 20 次楼层不越积越多。
// 自己开看板服务（--样例，读一份拷出来改着用的快照，不碰问答台），不用开预览：node 原型/办公楼/测试/真数据楼层.mjs
// 答题面板换成记账的替身（它本身另有测试 答题面板.mjs），这里只核对楼层页怎么叫它
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';

const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, '');
const ROOT = `${S}/../../..`;
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');

const OUT = `${S}/截图/真数据楼层`;
mkdirSync(OUT, { recursive: true });
const FILE = `${OUT}/快照.json`;
const BASE = JSON.parse(readFileSync(`${ROOT}/看板/测试/样例快照.json`, 'utf8'));
let snap = structuredClone(BASE);
const write = () => { writeFileSync(`${FILE}.新`, JSON.stringify(snap)); renameSync(`${FILE}.新`, FILE); };
write();

let bad = 0;
const check = (ok, what, extra = '') => { if (!ok) bad++; console.log(ok ? '通过' : '不对', what, extra); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// —— 看板服务 ——
let service = null, port = 0;
function serve(at = 0) {
  return new Promise((done, fail) => {
    service = spawn('python3', ['-B', `${ROOT}/看板/服务.py`, '--样例', FILE, '--端口', String(at)], { stdio: ['ignore', 'pipe', 'pipe'] });
    service.stderr.on('data', (d) => process.stderr.write(d));
    createInterface({ input: service.stdout }).once('line', (line) => { port = JSON.parse(line).端口; done(); });
    service.once('error', fail);
  });
}
const stop = () => new Promise((done) => { service.once('exit', done); service.kill('SIGTERM'); });
process.on('exit', () => service?.kill()); // 中途抛错退出也收掉，不留看板服务进程

const STUB = `export function setupAnswer({ onSent, onClose }) {
  const s = window.__answer = { calls: [], current: null, onSent, onClose };
  return {
    open(id, info) { s.calls.push(['open', id, info]); s.current = id; },
    close() { s.calls.push(['close']); s.current = null; },
    place() {},
    get current() { return s.current; },
  };
}`;

await serve();
const browser = await chromium.launch({ channel: 'chrome' });
// 电脑的时区故意设在别处：页面上的钟和窗外的天色都得照北京时间
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, timezoneId: 'America/Los_Angeles' });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
// 服务停掉那一段，连接被拒的报错是预期的
page.on('console', (m) => { if (m.type() === 'error' && !/ERR_CONNECTION_REFUSED|ERR_INCOMPLETE_CHUNKED|net::ERR_/.test(m.text())) errors.push(m.text()); });
await page.route('**/office/answer.js', (r) => r.fulfill({ contentType: 'text/javascript', body: STUB }));
const PAGE = ['原型', '办公楼', 'office.html'].map(encodeURIComponent).join('/');
const url = (hash) => `http://127.0.0.1:${port}/${PAGE}${hash ? `#${encodeURIComponent(hash)}` : ''}`;

const wait = (fn, arg, ms = 15000) => page.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);
const floorIs = (id, ms) => wait((id) => window.__office?.board.current === id && !!window.__office.crew.lead, id, ms);
// 这一层 3D 里的人：[名字, 坐哪, 状态, 牌子收起没有]，走掉中的不算
const crewNow = () => page.evaluate(() => {
  const c = window.__office.crew;
  return [c.lead, ...c.members].filter((m) => m && !m.leaving).map((m) => ({
    name: m.name, lead: m === c.lead, seat: m.place?.seat ?? (m.place?.lead ? 'lead' : null), status: m.status,
    quiet: m.f.badgeEl.classList.contains('quiet'), lift: !!(m.inLift || m.riding),
  })).sort((a, b) => a.name.localeCompare(b.name, 'zh'));
});
const names = async () => (await crewNow()).map((m) => m.name);
// 摆位置走动画帧，机器忙时一帧要很久，按秒数等会量早：改窗口大小后等页面真的走过两帧
const frames = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
// 换层后等 3D 真的画出两帧，再数显卡里的东西（没画过的还没算进去）
const drawn = () => page.evaluate(() => new Promise((done) => {
  const r = window.__office.renderer.info.render, at = r.frame;
  const see = () => (r.frame >= at + 2 ? done() : requestAnimationFrame(see));
  see();
}));
const step = (seconds) => page.evaluate((n) => { for (let i = 0; i < n; i++) window.__office.step(1 / 20); }, Math.round(seconds * 20));
const text = (sel) => page.evaluate((s) => document.querySelector(s)?.innerText.replace(/\s+/g, ' ').trim() ?? '', sel);
const shown = (sel) => page.evaluate((s) => [...document.querySelectorAll(s)]
  .filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').length, sel);
const group = (name) => snap.组.find((g) => g.名 === name);
const member = (name, lead = false) => ({ 名: name, 工具: 'Claude Code', 组长: lead, 状态: '在岗', 在做: '新来的', 从: snap.时间 });
const push = () => { snap.时间 += 1000; write(); };

// —— 1. 打开某一层 ——
await page.goto(url('相册'));
check(await floorIs('相册', 30000), '# 后面是哪个项目就打开哪层'); // 第一次打开要搭整个 3D，云端机器慢时超过 15 秒
let c = await crewNow();
check(same(c.map((m) => m.name), ['相册-a1', '相册-b2', '相册-c3', '相册-d4']) && c.find((m) => m.lead)?.name === '相册-a1', '3D 里是这一层真在岗的窗口，组长在组长桌');
check(c.every((m) => m.seat !== null && !m.lift), '第一次打开直接坐好，没人在坐电梯', JSON.stringify(c.map((m) => m.seat)));
const loud = c.filter((m) => !m.quiet).map((m) => m.name);
check(same(loud, ['相册-a1', '相册-c3']) && c.filter((m) => m.quiet).every((m) => m.status === 'working'), '等你的挂「!」，在岗的头顶什么都不挂');
check(await text('#floorTitle') === '相册 · 3F', '标题是项目和楼层', await text('#floorTitle'));
check(await text('#stats') === '4 等你 10 在岗', '顶部只写等你和在岗', await text('#stats'));
const [sky, wall, sun] = await page.evaluate(() => ['lightInfo', 'clock', 'lightClock'].map((id) => document.getElementById(id).textContent));
const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3)), apart = Math.abs(minutes(wall) - minutes(sun)) % 1439;
check(sky.startsWith('北京') && apart <= 1, '窗外的天色和页面上的钟是同一个时间', `钟 ${wall} 天色 ${sun} ${sky}`);
const all = await page.evaluate(() => document.body.innerText);
check(!/示例|原型|在干活|空闲|等组长/.test(all), '页面上没有示例数据和用不上的说法', (all.match(/示例|原型|在干活|空闲|等组长/) ?? [''])[0]);
check(await shown('#btnDebug') === 0 && await shown('[data-go]') === 0 && await shown('#toRoom') === 0, '调试、切过去都不露出来');
check(await shown('#backRoom') === 1 && (await text('#backRoom')) === '我的办公室', '左上角有回我的办公室');
const need = await page.$$eval('[data-sec="need"] .need b', (b) => b.map((x) => x.textContent));
check(same(need, ['读书笔记-j0', '音乐盒-f6', '相册-a1', '相册-c3']), '在等你列全部楼层的，等得久的在前', need.join(' '));
check(same(await page.$$eval('[data-sec="floors"] .lv', (l) => l.map((x) => x.textContent)), ['7F', '6F', '5F', '4F', '3F', '2F']), '楼层列表从高到低');

// —— 左栏：「已完成」后面写今天做完几件（列表只带最近 12 件，不能拿它的长度当件数） ——
check(await text('[data-sec="finished"] .count') === '今天 1 件', '已完成：标题后面写今天几件', await text('[data-sec="finished"] .count'));

// —— 左栏：「已完成」「占用白板」一次只开一个；开着时正看的那层还看得见，活动流水不露半行 ——
const left = () => page.evaluate(() => {
  const q = (s) => document.querySelector(s), box = (e) => e.getBoundingClientRect();
  const inside = (e, a) => box(e).top >= box(a).top - 0.5 && box(e).bottom <= box(a).bottom + 0.5;
  const floors = q('[data-sec="floors"] .body'), log = q('[data-sec="activity"]');
  const rows = [...log.querySelectorAll('.log')].filter((e) => e.getClientRects().length);
  return {
    open: [...document.querySelectorAll('.col-left .fold.open')].map((e) => e.dataset.sec),
    current: inside(floors.querySelector('[aria-current="true"]'), floors),
    half: rows.filter((e) => !inside(e, log) || box(e).bottom > innerHeight).length,
    rows: rows.length, log: !log.hidden,
  };
});
for (let i = 0; i < 12; i++) snap.白板.push({ 资源: `端口 ${5000 + i}`, 谁: '相册-a1', 到: snap.时间 + 600000, 说明: '走查用', 排队: [] });
push();
await wait(() => window.__office.board.locks.length >= 12);
for (const [w, h] of [[1440, 900], [1280, 720]]) {
  await page.setViewportSize({ width: w, height: h });
  await frames();
  let l = await left();
  check(l.half === 0 && l.log === l.rows > 0, `${w}×${h} 都收着：活动流水要么整行要么不显示`, JSON.stringify(l));
  for (const sec of ['finished', 'locks']) {
    await page.click(`[data-sec="${sec}"] .fold-h`);
    await frames();
    l = await left();
    check(same(l.open, [sec]), `${w}×${h} 只开着 ${sec} 一个`, JSON.stringify(l.open));
    check(l.current && l.half === 0 && l.log === l.rows > 0, `${w}×${h} 开着 ${sec}：这一层看得见、流水不露半行`, JSON.stringify(l));
  }
  await page.click('[data-sec="locks"] .fold-h');
  await frames();
}
await page.setViewportSize({ width: 1440, height: 900 });
snap = structuredClone(BASE);
push();
await wait(() => window.__office.board.locks.length < 12);

// —— 2. 换楼层、前进后退、刷新 ——
await page.click('[data-sec="floors"] [data-view="音乐盒"]');
check(await floorIs('音乐盒'), '点楼层列表换层');
c = await crewNow();
check(same(c.map((m) => m.name), ['音乐盒-f6', '音乐盒-g7']) && c.every((m) => !m.lift), '整批换掉、不坐电梯');
check(decodeURIComponent(await page.evaluate(() => location.hash)) === '#音乐盒', '# 跟着变');
await page.goBack();
check(await floorIs('相册'), '后退回到上一层');
await page.goForward();
check(await floorIs('音乐盒'), '前进也对');
await page.reload();
check(await floorIs('音乐盒'), '刷新还在这一层');
await page.goto(url('没有这个项目'));
check(await floorIs('小工具') && decodeURIComponent(await page.evaluate(() => location.hash)) === '#小工具', '没有这个项目就看楼层最高的，# 跟着改');

// —— 3. 同一层里人来人走：坐电梯，别人不挪座 ——
await page.goto(url('相册'));
await floorIs('相册');
const seats = async () => Object.fromEntries((await crewNow()).map((m) => [m.name, m.seat]));
const before = await seats();
group('相册').人.push(member('相册-e9'));
push();
check(await wait(() => window.__office.crew.members.some((m) => m.name === '相册-e9' && (m.inLift || m.riding))), '新来的坐电梯上来');
await step(30);
let after = await seats();
check(typeof after['相册-e9'] === 'number' && ['相册-a1', '相册-b2', '相册-c3', '相册-d4'].every((n) => after[n] === before[n]), '上来后找空位坐下，别人不挪座', JSON.stringify(after));
group('相册').人 = group('相册').人.filter((p) => p.名 !== '相册-b2');
push();
check(await wait(() => window.__office.crew.members.find((m) => m.name === '相册-b2')?.leaving), '下班的走向电梯');
await step(40);
check(!(await page.evaluate(() => window.__office.crew.members.some((m) => m.name === '相册-b2'))), '坐电梯下去了');
const later = await seats();
check(['相册-c3', '相册-d4', '相册-e9'].every((n) => later[n] === after[n]), '有人走了别人不挪座', JSON.stringify(later));

// —— 4. 开着气泡时来新快照：不关、不重画、镜头不动 ——
await page.click('[data-sec="floor"] .row[data-name="相册-d4"]');
await page.waitForSelector('#bubble:not([hidden])');
await step(3);
const cam = () => page.evaluate(() => window.__office.camera.position.toArray().map((v) => Math.round(v * 100)));
// 等镜头飞到位。不能看两次读数一样就当停了：起步很慢，电脑一卡就量早了
await page.waitForFunction(() => !window.__office.flying, null, { timeout: 30000 });
await step(3);
const camBefore = await cam();
await page.evaluate(() => { document.querySelector('#bubble header').dataset.mark = '1'; });
group('音乐盒').人[1].在做 = '换了一句话';
push();
check(await wait(() => window.__office.board.member('音乐盒', '音乐盒-g7')?.doing === '换了一句话'), '别处变了几秒内更新');
check(await page.evaluate(() => !document.querySelector('#bubble').hidden && document.querySelector('#bubble header').dataset.mark === '1'), '开着的气泡不关也不重画');
await page.waitForTimeout(600);
const camAfter = await cam();
check(same(camAfter, camBefore), '镜头不动', `${camBefore} → ${camAfter}`);
await page.click('#bubble .x');
// 列表滚到一半时数据变了：不滚回顶上
await page.setViewportSize({ width: 1100, height: 420 });
await frames(); // 等左栏按新高度摆好
const top = await page.evaluate(() => { const b = document.querySelector('[data-sec="floors"] .body'); b.scrollTop = 40; return b.scrollTop; });
group('记账本').人.push(member('记账本-n1'));
push();
await wait(() => window.__office.board.floor('记账本').members.length === 2);
check(top > 0 && await page.evaluate(() => document.querySelector('[data-sec="floors"] .body').scrollTop) === top, '楼层列表不滚回顶上', `${top}`);
await page.setViewportSize({ width: 1440, height: 900 });

// —— 5. 查看：接答题面板，交一件接着开这个人的下一件 ——
group('相册').在等你.push({ 号: 'z9', 问: '第二件', 谁: '相册-c3', 从: snap.时间, 急: false, 高危: false, 版本: 1 });
push();
await wait(() => window.__office.board.member('相册', '相册-c3').queue.length === 1);
check((await text('[data-sec="need"] .count')) === '5', '在等你按件数数');
await page.click('[data-sec="need"] .go[data-name="相册-c3"]');
let calls = await page.evaluate(() => window.__answer.calls);
check(same(calls.at(-1), ['open', '20261222-111000-cccc', { 项目: '相册', 楼: 3, 窗口: '相册-c3' }]), '查看：打开这个人第一件', JSON.stringify(calls.at(-1)));
await page.evaluate(() => window.__answer.onSent('20261222-111000-cccc'));
calls = await page.evaluate(() => window.__answer.calls);
check(calls.at(-1)[0] === 'open' && calls.at(-1)[1] === 'z9', '交了一件接着开下一件', JSON.stringify(calls.at(-1)));
check((await text('[data-sec="need"] .count')) === '4', '交掉的马上不算');
await page.evaluate(() => window.__answer.onSent('z9'));
// 本人没有下一件了：接着开「在等你」里排最前（等得最久）的那件，面板不关
const oldest = () => page.evaluate(() => { const m = window.__office.board.attention[0]; return m ? { 号: m.ask.号, 窗口: m.name } : null; });
const lastCall = () => page.evaluate(() => window.__answer.calls.at(-1));
const callCount = () => page.evaluate(() => window.__answer.calls.length);
let front = await oldest(), call = await lastCall();
c = await crewNow();
check(call[0] === 'open' && call[1] === front?.号 && call[2].窗口 === front.窗口 && c.find((m) => m.name === '相册-c3').quiet,
  '本人没有下一件：接着开在等你里最前那件，这个人回到在岗', JSON.stringify(call));
check(await page.evaluate((n) => document.querySelector(`[data-sec="need"] [data-name="${n}"]`).closest('.need').getAttribute('aria-current') === 'true',
  front.窗口), '「在等你」里标出的跟着换到正在答的那一行');

// 交得慢，这期间点开了别的：交成了只撤掉那件，眼前的不动
const first = front.号;
await page.click('[data-sec="need"] .go >> nth=2');
const viewing = (await lastCall())[1];
let n = await callCount();
const total = () => text('[data-sec="need"] .count');
const owed = Number(await total());
await page.evaluate((id) => window.__answer.onSent(id), first);
check(viewing !== first && await callCount() === n && Number(await total()) === owed - 1, '点开了别的之后才交成：眼前的不动，交掉的撤下', `${n} → ${await callCount()}`);
// 交得慢，这期间关了面板：不许自己又弹出来
await page.evaluate(() => { window.__answer.current = null; window.__answer.onClose(); });
n = await callCount();
await page.evaluate((id) => window.__answer.onSent(id), viewing);
check(await callCount() === n && Number(await total()) === owed - 2, '面板关了之后才交成：不再弹出来', `${n} → ${await callCount()}`);

// 一路交到底：最后一件交完才关
await page.click('[data-sec="need"] .go >> nth=0');
for (let i = 0; i < 12 && await page.evaluate(() => window.__answer.current); i++) await page.evaluate(() => window.__answer.onSent(window.__answer.current));
call = await lastCall();
check(call[0] === 'close' && await oldest() === null && await total() === '', '全部交完才关面板', `${JSON.stringify(call)} 还剩 ${await total()}`);

// —— 6. 四种特殊画面 ——
const banner = () => text('#stateBanner'), card = () => text('#stateCard');
snap = structuredClone(BASE);
snap.组 = snap.组.filter((g) => g.名 !== '相册');
push();
check(await wait(() => document.querySelector('#stateCard').dataset.kind === 'empty' && !document.querySelector('#stateCard').hidden), '这一层没人', await card());
await step(40);
check((await names()).length === 0 && (await text('#floorTitle')) === '相册 · 3F', '人走光了还停在这一层');
snap.组 = [];
snap.已完成 = []; snap.动态 = []; snap.白板 = [];
push();
await page.goto(url(''));
check(await wait(() => document.querySelector('#stateCard').dataset.kind === 'none'), '一个项目都没有', await card());
check((await text('#floorTitle')) === 'hioffice' && await shown('.plan-bar') === 0, '没有项目时不挂楼层和总计划');
snap = structuredClone(BASE);
snap.连上 = false;
for (const g of snap.组) { g.在等你 = []; for (const p of g.人) p.状态 = '在岗'; }
push();
await page.goto(url('相册'));
await floorIs('相册');
check((await banner()).startsWith('连不上问答台'), '问答台连不上写明白', await banner());
check(await text('[data-sec="finished"] .count') === '', '问答台连不上：已完成后面不写数');
check((await text('[data-sec="need"] .body')) === '连不上问答台，看不到谁在等你' && (await text('#stats')).startsWith('— 等你'), '不说没人在等你', await text('#stats'));
check((await text('.live-pill')) === '连不上问答台', '右上角不再写实时', await text('.live-pill'));
snap = structuredClone(BASE);
push();
check(await wait(() => document.querySelector('#stateBanner').hidden), '连上了自己收掉');
const at = port;
await stop();
check(await wait(() => document.querySelector('#stateBanner').textContent.includes('和看板断开了')), '和看板断开写明白', await banner());
check((await banner()).includes('现在看不到谁在等你'), '断开时的说法和早会一样', await banner());
check(await page.evaluate(() => document.body.classList.contains('stale') && !document.querySelector('[data-sec="need"] .need')), '断开后画面褪色、旧的在等你不显示');
await serve(at);
const back = () => document.querySelector('#stateBanner').hidden && document.querySelectorAll('[data-sec="need"] .need').length === 4;
check(await wait(back, null, 30000), '服务回来后自己接上');

// —— 7. 换 20 次楼层，内存和画面里的东西不越积越多 ——
const weigh = () => page.evaluate(() => ({
  geo: window.__office.renderer.info.memory.geometries, tex: window.__office.renderer.info.memory.textures,
  tags: document.querySelectorAll('.name-tag, .fig-badge').length,
}));
const hop = async (id) => { await page.evaluate((h) => { location.hash = encodeURIComponent(h); }, id); await floorIs(id); await drawn(); };
for (const id of ['音乐盒', '相册', '读书笔记', '小工具', '记账本', '天气调研', '音乐盒', '相册']) await hop(id);
const w0 = await weigh();
for (let i = 0; i < 20; i++) await hop(i % 2 ? '相册' : '音乐盒');
const w1 = await weigh();
check(w1.geo <= w0.geo && w1.tex <= w0.tex && w1.tags === w0.tags, '换 20 次楼层不越积越多', `${JSON.stringify(w0)} → ${JSON.stringify(w1)}`);

// —— 8. 第一份数据到之前：顶上和各块不许先冒数字，也不许先说「没人在等你」 ——
const bare = await browser.newPage({ viewport: { width: 1440, height: 900 } });
bare.on('pageerror', (e) => errors.push(e.message));
await bare.route('**/api/events', () => {}); // 一直不回话
await bare.goto(url(''));
await bare.waitForSelector('#stats .stat');
const head = await bare.evaluate(() => ({
  stats: document.querySelector('#stats').textContent,
  counts: [...document.querySelectorAll('[data-sec] > header .count')].map((e) => e.textContent),
  words: ['need', 'floors'].map((k) => document.querySelector(`[data-sec="${k}"] .body`).textContent.trim()),
  card: document.querySelector('#stateCard').textContent,
}));
check(head.stats === '—等你—在岗', '数据没到：顶上写「—」，不写数字', head.stats);
check(head.counts.every((t) => !t), '数据没到：各块标题后面不写数', JSON.stringify(head.counts));
check(head.words.every((t) => !t) && head.card.includes('正在接上看板'), '数据没到：不先说「没人在等你」「还没有项目」', JSON.stringify(head.words));
await bare.close();

// —— 9. 不是当前窗口时画得慢些：盖在别的窗口后面时系统仍当它看得见，不降速开一整天都在满速画 ——
// 动画节拍换成这里一拍一拍推（屏幕的 60Hz），机器忙不忙数出来都一样
const slow = await browser.newPage({ viewport: { width: 800, height: 600 } });
slow.on('pageerror', (e) => errors.push(e.message));
await slow.addInitScript(() => {
  const raf = window.requestAnimationFrame.bind(window), now = performance.now.bind(performance), queue = [];
  let at = null;
  window.requestAnimationFrame = (cb) => (at === null ? raf(cb) : queue.push(cb));
  performance.now = () => at ?? now();
  // 接过节拍：之后要的帧都排到 queue 里。手头已经要出去的那一帧得等它真的走完（机器忙时可能好几秒），所以等两个真帧
  window.__hand = () => new Promise((done) => { at = now(); raf(() => raf(done)); });
  window.__beat = (n) => { for (let i = 0; i < n; i++) { at += 1000 / 60; for (const cb of queue.splice(0)) cb(at); } };
});
snap = structuredClone(BASE);
push();
await slow.goto(url('相册'));
await slow.waitForFunction(() => window.__office?.board.current === '相册', null, { timeout: 30000 });
await slow.evaluate(() => window.__hand());
const drawnIn = (focused) => slow.evaluate((v) => {
  document.hasFocus = () => v;
  window.__beat(30);
  const at0 = window.__office.renderer.info.render.frame;
  window.__beat(180);
  return window.__office.renderer.info.render.frame - at0;
}, focused);
const fg = await drawnIn(true), bg = await drawnIn(false), fg2 = await drawnIn(true);
check(Math.abs(fg - 90) <= 2 && Math.abs(fg2 - 90) <= 2, '当前窗口：每秒画 30 帧', `3 秒 ${fg}、${fg2} 帧`);
check(Math.abs(bg - 60) <= 2, '不是当前窗口：每秒画 20 帧', `3 秒 ${bg} 帧`);

check(!errors.length, '页面没有报错', errors.slice(0, 5).join(' | '));
console.log(bad ? `━━ ${bad} 条不对` : '━━ 全部通过');
await browser.close();
await stop();
process.exit(bad ? 1 : 0);

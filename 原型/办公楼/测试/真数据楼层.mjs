// 真数据下楼层页的走查：换楼层、人来人走、开着面板时来新快照、四种特殊画面、换 20 次楼层不越积越多。
// 自己开看板服务（--样例，读一份拷出来改着用的快照，不碰问答台）。只在 GitHub 上跑：python3 工具/云上跑.py 走查楼层
// 一段一间页。要改快照、停服务的各起各的看板；只看不改的合用一台。久的写在前面，机器先走它们
// 答题面板换成记账的替身（它本身另有测试 答题面板.mjs），这里只核对楼层页怎么叫它
import { 开浏览器 } from './开浏览器.mjs';
import { 分段走 } from './分段.mjs';
import { 节拍 } from './节拍.mjs';
import { 在一间里 } from './一间页.mjs';
import { 样例快照, 起看板 } from './样例看板.mjs';
import { 忙闲段 } from './忙闲段.mjs';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const [browser, shared] = await Promise.all([开浏览器(), 起看板(样例快照())]);

const STUB = `export function setupAnswer({ onSent, onClose }) {
  const s = window.__answer = { calls: [], current: null, onSent, onClose };
  return {
    open(id, info) { s.calls.push(['open', id, info]); s.current = id; },
    close() { s.calls.push(['close']); s.current = null; },
    place() {},
    get current() { return s.current; },
  };
}`;

// —— 一段里用的 ——
function tools(page) {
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
  // 摆位置走动画帧，机器忙时一帧要很久，按秒数等会量早：改窗口大小后等页面真的走过两帧
  const frames = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const step = (seconds) => page.evaluate((n) => { for (let i = 0; i < n; i++) window.__office.step(1 / 20); }, Math.round(seconds * 20));
  const text = (sel) => page.evaluate((s) => document.querySelector(s)?.innerText.replace(/\s+/g, ' ').trim() ?? '', sel);
  const shown = (sel) => page.evaluate((s) => [...document.querySelectorAll(s)]
    .filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').length, sel);
  const hashNow = async () => decodeURIComponent(await page.evaluate(() => location.hash));
  // 在 3D 里真点一下这个小人：镜头先飞到它跟前（免得被两栏挡住），再按它这一刻在屏幕上的位置点
  const tap = async (name) => {
    await page.keyboard.press('Escape'); // 开着的气泡可能正盖着要点的那个人
    await page.evaluate((n) => { const o = window.__office; o.focusOn(o.crew.byName(n).f.root.position); }, name);
    await wait(() => !window.__office.flying);
    await frames();
    const at = await page.evaluate((n) => {
      const o = window.__office, f = o.crew.byName(n).f, v = new o.camera.position.constructor(0, f.shape.top / 2, 0);
      f.hopper.localToWorld(v);
      v.project(o.camera);
      return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight };
    }, name);
    await page.mouse.click(at.x, at.y);
  };
  // 拦下「切过去」，记下叫的是谁；回什么由 reply(名) 定（可以先压着不回）
  const jumps = async (reply = () => ({})) => {
    const calls = [];
    await page.route('**/api/people/show', async (r) => {
      const name = r.request().postDataJSON().名;
      calls.push(name);
      await r.fulfill({ contentType: 'application/json', body: JSON.stringify(await reply(name)) });
    });
    return calls;
  };
  // 叫没叫、叫的谁：请求晚一步才到这边，等它凑够 n 个；要核对「没叫」也先等这一下
  const settled = async (calls, n) => {
    for (let i = 0; i < 40 && calls.length < n; i++) await page.waitForTimeout(50);
    await page.waitForTimeout(200);
    return calls;
  };
  return { page, wait, floorIs, crewNow, frames, step, text, shown, hashNow, tap, jumps, settled };
}

// 一段：开一间页，走完看它报没报错。snap 给了就自己起一台看板，能改快照（改 snap 再 push）、停服务；没给就用合用的那台，只看不改
const on = (body, { snap = null, size = [1440, 900], stub = true, before = null } = {}) => (t) => 在一间里(browser, t, '真数据楼层', {
  viewport: { width: size[0], height: size[1] },
  timezoneId: 'America/Los_Angeles', // 电脑的时区故意设在别处：页面上的钟和窗外的天色都得照北京时间
}, async ({ page, check }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // 服务停掉那一段，连接被拒的报错是预期的
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_CONNECTION_REFUSED|ERR_INCOMPLETE_CHUNKED|net::ERR_/.test(m.text())) errors.push(m.text()); });
  if (stub) await page.route('**/office/answer.js', (r) => r.fulfill({ contentType: 'text/javascript', body: STUB }));
  await before?.(page);
  const board = snap ? await 起看板(snap) : shared, s = tools(page);
  const push = (next = snap) => { snap = next; snap.时间 += 1000; board.写(snap); };
  const group = (name) => snap.组.find((g) => g.名 === name);
  const member = (name) => ({ 名: name, 工具: 'Claude Code', 组长: false, 状态: '在岗', 在做: '新来的', 从: snap.时间 });
  // 打开某一层。第一次打开要搭整个 3D，机器慢时超过 15 秒
  const open = async (id) => { await page.goto(board.网址(id)); return s.floorIs(id, 30000); };
  await body({ ...s, check, board, open, push, group, member });
  await check(!errors.length, '页面没有报错', errors.slice(0, 5).join(' | '));
});

const segments = {};

// —— 换 20 次楼层，内存和画面里的东西不越积越多 ——
segments.换二十次楼层 = on(async ({ page, check, open }) => {
  await open('相册');
  // 换过去、人坐好了，再等 3D 真的画出两帧，才数显卡里的东西（没画过的还没算进去）
  const hop = (ids) => page.evaluate(async (ids) => {
    const frame = () => new Promise((f) => requestAnimationFrame(f)), o = window.__office, drawn = o.renderer.info.render;
    for (const id of ids) {
      const by = performance.now() + 15000, at = drawn.frame;
      location.hash = encodeURIComponent(id);
      while (o.board.current !== id || !o.crew.lead) { if (performance.now() > by) throw new Error(`15 秒没换到「${id}」`); await frame(); }
      for (const from = Math.max(at, drawn.frame); drawn.frame < from + 2;) await frame();
    }
  }, ids);
  const weigh = () => page.evaluate(() => ({
    geo: window.__office.renderer.info.memory.geometries, tex: window.__office.renderer.info.memory.textures,
    tags: document.querySelectorAll('.name-tag, .fig-badge').length,
  }));
  await hop(['音乐盒', '相册', '读书笔记', '小工具', '记账本', '天气调研', '音乐盒', '相册']);
  const w0 = await weigh();
  await hop(Array.from({ length: 20 }, (_, i) => (i % 2 ? '相册' : '音乐盒')));
  const w1 = await weigh();
  await check(w1.geo <= w0.geo && w1.tex <= w0.tex && w1.tags === w0.tags, '换 20 次楼层不越积越多', `${JSON.stringify(w0)} → ${JSON.stringify(w1)}`);
});

// —— 特殊画面：问答台连不上、和看板断开，回来了自己接上 ——
segments.连不上和断开 = on(async ({ page, check, open, wait, text, push, board }) => {
  const banner = () => text('#stateBanner');
  await open('相册');
  const blind = 样例快照();
  blind.连上 = false;
  for (const g of blind.组) { g.在等你 = []; for (const p of g.人) p.状态 = '在岗'; }
  push(blind);
  await wait(() => !document.querySelector('#stateBanner').hidden);
  await check((await banner()).startsWith('连不上问答台'), '问答台连不上写明白', await banner());
  await check(await text('[data-sec="finished"] .count') === '', '问答台连不上：已完成后面不写数');
  const stats = await text('#stats');
  await check((await text('[data-sec="need"] .body')) === '连不上问答台，看不到谁在等你' && stats.startsWith('— 等你'), '不说没人在等你', stats);
  await check((await text('.live-pill')) === '连不上问答台', '右上角不再写实时', await text('.live-pill'));
  push(样例快照());
  await check(await wait(() => document.querySelector('#stateBanner').hidden), '连上了自己收掉');
  await board.停();
  await check(await wait(() => document.querySelector('#stateBanner').textContent.includes('和看板断开了')), '和看板断开写明白', await banner());
  await check((await banner()).includes('现在看不到谁在等你'), '断开时的说法和早会一样', await banner());
  const faded = await page.evaluate(() => document.body.classList.contains('stale') && !document.querySelector('[data-sec="need"] .need'));
  await check(faded, '断开后画面褪色、旧的在等你不显示');
  await board.起();
  const back = () => document.querySelector('#stateBanner').hidden && document.querySelectorAll('[data-sec="need"] .need').length === 4;
  await check(await wait(back, null, 30000), '服务回来后自己接上');
}, { snap: 样例快照() });

// —— 换楼层、前进后退、刷新 ——
segments.换楼层和刷新 = on(async ({ page, check, open, floorIs, crewNow, hashNow, board }) => {
  await open('相册');
  await page.click('[data-sec="floors"] [data-view="音乐盒"]');
  await check(await floorIs('音乐盒'), '点楼层列表换层');
  const c = await crewNow();
  await check(same(c.map((m) => m.name), ['音乐盒-f6', '音乐盒-g7']) && c.every((m) => !m.lift), '整批换掉、不坐电梯');
  await check(await hashNow() === '#音乐盒', '# 跟着变');
  await page.goBack();
  await check(await floorIs('相册'), '后退回到上一层');
  await page.goForward();
  await check(await floorIs('音乐盒'), '前进也对');
  await page.reload();
  await check(await floorIs('音乐盒', 30000), '刷新还在这一层');
  await page.goto(board.网址('没有这个项目'));
  await check(await floorIs('小工具') && await hashNow() === '#小工具', '没有这个项目就看楼层最高的，# 跟着改');
});

// —— 不是当前窗口时画得慢些：盖在别的窗口后面时系统仍当它看得见，不降速开一整天都在满速画 ——
segments.不是当前窗口 = on(async ({ page, check, open }) => {
  await open('相册');
  await page.evaluate(() => window.__接拍());
  const drawnIn = (focused) => page.evaluate(async (v) => {
    document.hasFocus = () => v;
    await window.__走拍(30);
    const at0 = window.__office.renderer.info.render.frame;
    await window.__走拍(180);
    return window.__office.renderer.info.render.frame - at0;
  }, focused);
  const fg = await drawnIn(true), bg = await drawnIn(false), fg2 = await drawnIn(true);
  await check(Math.abs(fg - 90) <= 2 && Math.abs(fg2 - 90) <= 2, '当前窗口：每秒画 30 帧', `3 秒 ${fg}、${fg2} 帧`);
  await check(Math.abs(bg - 60) <= 2, '不是当前窗口：每秒画 20 帧', `3 秒 ${bg} 帧`);
}, { size: [800, 600], before: (page) => page.addInitScript(节拍) });

// —— 查看：接答题面板，交一件接着开这个人的下一件 ——
segments.查看和交回 = on(async ({ page, check, open, wait, crewNow, text, push, group }) => {
  const calls = () => page.evaluate(() => window.__answer.calls), lastCall = async () => (await calls()).at(-1), callCount = async () => (await calls()).length;
  const sent = (id) => page.evaluate((id) => window.__answer.onSent(id), id), total = () => text('[data-sec="need"] .count');
  await open('相册');
  group('相册').在等你.push({ 号: 'z9', 问: '第二件', 谁: '相册-c3', 从: 0, 急: false, 高危: false, 版本: 1 });
  push();
  await wait(() => window.__office.board.member('相册', '相册-c3').queue.length === 1);
  await check(await total() === '5', '在等你按件数数');
  await page.click('[data-sec="need"] .go[data-name="相册-c3"]');
  let call = await lastCall();
  await check(same(call, ['open', '20261222-111000-cccc', { 项目: '相册', 楼: 3, 窗口: '相册-c3' }]), '查看：打开这个人第一件', JSON.stringify(call));
  await sent('20261222-111000-cccc');
  call = await lastCall();
  await check(call[0] === 'open' && call[1] === 'z9', '交了一件接着开下一件', JSON.stringify(call));
  await check(await total() === '4', '交掉的马上不算');
  await sent('z9');
  // 本人没有下一件了：接着开「在等你」里排最前（等得最久）的那件，面板不关
  const oldest = () => page.evaluate(() => { const m = window.__office.board.attention[0]; return m ? { 号: m.ask.号, 窗口: m.name } : null; });
  const front = await oldest(), c3 = (await crewNow()).find((m) => m.name === '相册-c3');
  call = await lastCall();
  await check(call[0] === 'open' && call[1] === front?.号 && call[2].窗口 === front.窗口 && c3.quiet,
    '本人没有下一件：接着开在等你里最前那件，这个人回到在岗', JSON.stringify(call));
  const marked = (n) => document.querySelector(`[data-sec="need"] [data-name="${n}"]`).closest('.need').getAttribute('aria-current') === 'true';
  await check(await page.evaluate(marked, front.窗口), '「在等你」里标出的跟着换到正在答的那一行');

  // 交得慢，这期间点开了别的：交成了只撤掉那件，眼前的不动
  await page.click('[data-sec="need"] .go >> nth=2');
  const viewing = (await lastCall())[1], owed = Number(await total());
  let n = await callCount();
  await sent(front.号);
  await check(viewing !== front.号 && await callCount() === n && Number(await total()) === owed - 1,
    '点开了别的之后才交成：眼前的不动，交掉的撤下', `${n} → ${await callCount()}`);
  // 交得慢，这期间关了面板：不许自己又弹出来
  await page.evaluate(() => { window.__answer.current = null; window.__answer.onClose(); });
  n = await callCount();
  await sent(viewing);
  await check(await callCount() === n && Number(await total()) === owed - 2, '面板关了之后才交成：不再弹出来', `${n} → ${await callCount()}`);

  // 一路交到底：最后一件交完才关
  await page.click('[data-sec="need"] .go >> nth=0');
  await page.evaluate(() => { for (let i = 0; i < 12 && window.__answer.current; i++) window.__answer.onSent(window.__answer.current); });
  call = await lastCall();
  await check(call[0] === 'close' && await oldest() === null && await total() === '', '全部交完才关面板', `${JSON.stringify(call)} 还剩 ${await total()}`);
}, { snap: 样例快照() });

// —— 同一层里人来人走：坐电梯，别人不挪座 ——
segments.人来人走 = on(async ({ page, check, open, wait, crewNow, step, push, group, member }) => {
  await open('相册');
  const seats = async () => Object.fromEntries((await crewNow()).map((m) => [m.name, m.seat]));
  const before = await seats();
  group('相册').人.push(member('相册-e9'));
  push();
  await check(await wait(() => window.__office.crew.members.some((m) => m.name === '相册-e9' && (m.inLift || m.riding))), '新来的坐电梯上来');
  await step(30);
  const after = await seats();
  await check(typeof after['相册-e9'] === 'number' && ['相册-a1', '相册-b2', '相册-c3', '相册-d4'].every((n) => after[n] === before[n]),
    '上来后找空位坐下，别人不挪座', JSON.stringify(after));
  group('相册').人 = group('相册').人.filter((p) => p.名 !== '相册-b2');
  push();
  await check(await wait(() => window.__office.crew.members.find((m) => m.name === '相册-b2')?.leaving), '下班的走向电梯');
  await step(40);
  await check(!(await page.evaluate(() => window.__office.crew.members.some((m) => m.name === '相册-b2'))), '坐电梯下去了');
  const later = await seats();
  await check(['相册-c3', '相册-d4', '相册-e9'].every((n) => later[n] === after[n]), '有人走了别人不挪座', JSON.stringify(later));
}, { snap: 样例快照() });

// —— 开着气泡时来新快照：不关、不重画、镜头不动 ——
segments.开着气泡来新快照 = on(async ({ page, check, open, wait, frames, step, push, group, member }) => {
  await open('相册');
  await page.click('[data-sec="floor"] .row[data-name="相册-d4"]');
  await page.waitForSelector('#bubble:not([hidden])');
  await step(3);
  const cam = () => page.evaluate(() => window.__office.camera.position.toArray().map((v) => Math.round(v * 100)));
  // 等镜头飞到位（要飞近一秒，拨钟让它一帧一帧快快飞完）。不能看两次读数一样就当停了：起步很慢，电脑一卡就量早了
  await page.clock.runFor(1200);
  await page.waitForFunction(() => !window.__office.flying, null, { timeout: 30000 });
  await step(3);
  const camBefore = await cam();
  await page.evaluate(() => { document.querySelector('#bubble header').dataset.mark = '1'; });
  group('音乐盒').人[1].在做 = '换了一句话';
  push();
  await check(await wait(() => window.__office.board.member('音乐盒', '音乐盒-g7')?.doing === '换了一句话'), '别处变了几秒内更新');
  const kept = await page.evaluate(() => !document.querySelector('#bubble').hidden && document.querySelector('#bubble header').dataset.mark === '1');
  await check(kept, '开着的气泡不关也不重画');
  await page.clock.runFor(600);
  const camAfter = await cam();
  await check(same(camAfter, camBefore), '镜头不动', `${camBefore} → ${camAfter}`);
  await page.click('#bubble .x');
  // 列表滚到一半时数据变了：不滚回顶上
  await page.setViewportSize({ width: 1100, height: 420 });
  await frames(); // 等左栏按新高度摆好
  const top = await page.evaluate(() => { const b = document.querySelector('[data-sec="floors"] .body'); b.scrollTop = 40; return b.scrollTop; });
  group('记账本').人.push(member('记账本-n1'));
  push();
  await wait(() => window.__office.board.floor('记账本').members.length === 2);
  await check(top > 0 && await page.evaluate(() => document.querySelector('[data-sec="floors"] .body').scrollTop) === top, '楼层列表不滚回顶上', `${top}`);
}, { snap: 样例快照(), before: (page) => page.clock.install() });

// —— 左栏：「已完成」「占用白板」一次只开一个；开着时正看的那层还看得见，活动流水不露半行 ——
const busy = 样例快照();
for (let i = 0; i < 12; i++) busy.白板.push({ 资源: `端口 ${5000 + i}`, 谁: '相册-a1', 到: busy.时间 + 600000, 说明: '走查用', 排队: [] });
segments.左栏 = on(async ({ page, check, open, wait, frames }) => {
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
  await open('相册');
  await wait(() => window.__office.board.locks.length >= 12);
  for (const [w, h] of [[1440, 900], [1280, 720]]) {
    await page.setViewportSize({ width: w, height: h });
    await frames();
    let l = await left();
    await check(l.half === 0 && l.log === l.rows > 0, `${w}×${h} 都收着：活动流水要么整行要么不显示`, JSON.stringify(l));
    for (const sec of ['finished', 'locks']) {
      await page.click(`[data-sec="${sec}"] .fold-h`);
      await frames();
      l = await left();
      await check(same(l.open, [sec]), `${w}×${h} 只开着 ${sec} 一个`, JSON.stringify(l.open));
      await check(l.current && l.half === 0 && l.log === l.rows > 0, `${w}×${h} 开着 ${sec}：这一层看得见、流水不露半行`, JSON.stringify(l));
    }
    await page.click('[data-sec="locks"] .fold-h');
    await frames();
  }
}, { snap: busy });

// —— 特殊画面：这一层的人走光了 ——
segments.这一层没人 = on(async ({ check, open, wait, crewNow, step, text, push }) => {
  await open('相册');
  const gone = 样例快照();
  gone.组 = gone.组.filter((g) => g.名 !== '相册');
  push(gone);
  const empty = () => document.querySelector('#stateCard').dataset.kind === 'empty' && !document.querySelector('#stateCard').hidden;
  await check(await wait(empty), '这一层没人', await text('#stateCard'));
  await step(40);
  await check((await crewNow()).length === 0 && (await text('#floorTitle')) === '相册 · 3F', '人走光了还停在这一层');
}, { snap: 样例快照() });

// —— 打开某一层 ——
segments.打开某一层 = on(async ({ page, check, open, crewNow, text, shown, tap, jumps, settled }) => {
  await check(await open('相册'), '# 后面是哪个项目就打开哪层');
  const c = await crewNow();
  await check(same(c.map((m) => m.name), ['相册-a1', '相册-b2', '相册-c3', '相册-d4']) && c.find((m) => m.lead)?.name === '相册-a1', '3D 里是这一层真在岗的窗口，组长在组长桌');
  await check(c.every((m) => m.seat !== null && !m.lift), '第一次打开直接坐好，没人在坐电梯', JSON.stringify(c.map((m) => m.seat)));
  const loud = c.filter((m) => !m.quiet).map((m) => m.name);
  await check(same(loud, ['相册-a1', '相册-c3']) && c.filter((m) => m.quiet).every((m) => m.status === 'working'), '等你的挂「!」，在岗的头顶什么都不挂');
  await check(await text('#floorTitle') === '相册 · 3F', '标题是项目和楼层', await text('#floorTitle'));
  await check(await text('#stats') === '4 等你 6 在岗', '顶部只写等你和在岗，一个人只算一处', await text('#stats'));
  const [sky, wall, sun] = await page.evaluate(() => ['lightInfo', 'clock', 'lightClock'].map((id) => document.getElementById(id).textContent));
  const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3)), apart = Math.abs(minutes(wall) - minutes(sun)) % 1439;
  await check(sky.startsWith('北京') && apart <= 1, '窗外的天色和页面上的钟是同一个时间', `钟 ${wall} 天色 ${sun} ${sky}`);
  const all = await page.evaluate(() => document.body.innerText);
  await check(!/示例|原型|在干活|空闲|等组长/.test(all), '页面上没有示例数据和用不上的说法', (all.match(/示例|原型|在干活|空闲|等组长/) ?? [''])[0]);
  await check(await shown('#btnDebug') === 0 && await shown('[data-go]') === 0 && await shown('#toRoom') === 0, '调试、切过去都不露出来');
  await check(await shown('#backRoom') === 1 && (await text('#backRoom')) === '我的办公室', '左上角有回我的办公室');
  const need = await page.$$eval('[data-sec="need"] .need b', (b) => b.map((x) => x.textContent));
  await check(same(need, ['读书笔记-j0', '音乐盒-f6', '相册-a1', '相册-c3']), '在等你列全部楼层的，等得久的在前', need.join(' '));
  await check(same(await page.$$eval('[data-sec="floors"] .lv', (l) => l.map((x) => x.textContent)), ['7F', '6F', '5F', '4F', '3F', '2F']), '楼层列表从高到低');
  // 列表只带最近 12 件，不能拿它的长度当件数
  await check(await text('[data-sec="finished"] .count') === '今天 1 件', '已完成：标题后面写今天几件', await text('[data-sec="finished"] .count'));
  const rows = await page.$$eval('[data-sec="floor"] .row small', (l) => l.map((x) => x.textContent.replace(/\s+/g, ' ').trim()));
  const 大小字 = `${await text('.fl-big')} / ${await text('.fl-sub')}`;
  await check(rows.every((t) => t.split(' · ').length === 2) && 大小字 === '2 等你 / 2 在岗', '看不出忙闲：每行只写状态和在做什么，问着你的不再算进在岗', 大小字);
  const calls = await jumps();
  await tap('相册-b2');
  await check((await settled(calls, 0)).length === 0 && await text('#bubble .name b') === '相册-b2' && await shown('[data-go]') === 0,
    '看不出忙闲的点了只冒气泡，没有「切过去」', `${calls}`);
});

// —— 特殊画面：一个项目都没有 ——
segments.没有项目 = on(async ({ page, check, wait, text, shown, board }) => {
  await page.goto(board.网址(''));
  await check(await wait(() => document.querySelector('#stateCard').dataset.kind === 'none', null, 30000), '一个项目都没有', await text('#stateCard'));
  await check((await text('#floorTitle')) === 'hioffice' && await shown('.plan-bar') === 0, '没有项目时不挂楼层和总计划');
}, { snap: { ...样例快照(), 组: [], 已完成: [], 动态: [], 白板: [] } });

// —— 第一份数据到之前：顶上和各块不许先冒数字，也不许先说「没人在等你」 ——
segments.数据没到 = on(async ({ page, check, board }) => {
  await page.goto(board.网址(''));
  await page.waitForSelector('#stats .stat');
  const head = await page.evaluate(() => ({
    stats: document.querySelector('#stats').textContent,
    counts: [...document.querySelectorAll('[data-sec] > header .count')].map((e) => e.textContent),
    words: ['need', 'floors'].map((k) => document.querySelector(`[data-sec="${k}"] .body`).textContent.trim()),
    card: document.querySelector('#stateCard').textContent,
  }));
  await check(head.stats === '—等你—在岗', '数据没到：顶上写「—」，不写数字', head.stats);
  await check(head.counts.every((t) => !t), '数据没到：各块标题后面不写数', JSON.stringify(head.counts));
  await check(head.words.every((t) => !t) && head.card.includes('正在接上看板'), '数据没到：不先说「没人在等你」「还没有项目」', JSON.stringify(head.words));
}, { stub: false, before: (page) => page.route('**/api/events', () => {}) }); // 一直不回话

Object.assign(segments, 忙闲段(on, same)); // 忙闲、点小人切过去那几段，写在旁边那个文件里
await 分段走(segments);

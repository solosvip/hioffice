// 早会接真数据（工单 20）。两部分：
//   一、规则（只用 node）：看板快照翻成早会认的样子——谁在等你、几件、先后、做到哪、连不上时不冒充
//   二、走查（要装好的浏览器控制工具）：自己起静态服务发 原型/，用假的推送替掉看板服务和答题面板，在「我的办公室」里点一遍
// 在仓库根目录运行：node 原型/零件/测试/真数据早会.mjs（只跑规则：加 --只规则；换截图目录：--截图=<目录>；
// 每种画面三种窗口大小都要截图自查：加 --全部大小）
import { readFileSync } from 'node:fs';
import { translate, createLiveModel } from '../进度/M/真数据.js';
import { createModel, stateOf, progress, counts, ago } from '../进度/M/model.js';
import * as 侧栏 from '../进度/M/侧栏数据.js';
import { arrange } from '../进度/M/在等你排队.js';
import { spreadTags } from '../进度/M/名字牌让位.js';
import { many, walkTags } from './名字牌压人.js';

const res = [];
const check = (ok, name, extra = '') => { res.push(ok); console.log(`${ok ? '✓' : '✗'} ${name}${extra ? `  ${extra}` : ''}`); };
const eq = (a, b, name) => {
  const [got, want] = [JSON.stringify(a), JSON.stringify(b)];
  check(got === want, name, got === want ? '' : `要 ${want}，得 ${got}`);
};
const sample = () => JSON.parse(readFileSync(new URL('../../../看板/测试/样例快照.json', import.meta.url), 'utf8'));

// —— 一、规则 ——
const t = translate(sample());
eq(t.link, 'ok', '快照正常：连接正常');
eq(t.lines.map((l) => l.id), ['知识库整理', '项目开发', '探索研究', '没分类'], '工作分类按楼层从低到高排，「没分类」排最后');
eq(t.groups.map((g) => [g.name, g.floor, g.line]), [
  ['读书笔记', '2F', '知识库整理'], ['相册', '3F', '项目开发'], ['天气调研', '4F', '探索研究'],
  ['记账本', '5F', '项目开发'], ['音乐盒', '6F', '项目开发'], ['小工具', '7F', '没分类']], '组按楼层从低到高（新项目往后添，别人不用挪）');
eq(t.groups.map((g) => stateOf(g)), ['need', 'need', 'moving', 'moving', 'need', 'moving'], '一组只分在等你、在岗、做完了：没总计划、久没动静都算在岗');
const photo = t.groups.find((g) => g.name === '相册');
eq(counts(photo), { done: 1, total: 3 }, '总计划按段数：做完 1 段，共 3 段');
eq(Math.round(progress(photo) * 1000), 444, '进度：做完的段算 1，在做的段按做完几件算（1/3）');
eq(progress(t.groups.find((g) => g.name === '小工具')), 0, '没开进度的项目：进度 0，不是算不出来');
eq(photo.people.map((p) => [p.name, p.lead, p.waiting]),
  [['相册-a1', true, true], ['相册-b2', false, false], ['相册-c3', false, true], ['相册-d4', false, false]], '组长在前；等你的是自己有事问着的人');
check(photo.people.every((p) => Array.isArray(p.look) && p.look.length === 2), '每个人都有样子（形状、颜色）');
eq(t.waits.map((w) => w.id.slice(-4)), ['aaaa', 'bbbb', 'dddd', 'cccc'], '在等你的先后：急的在前，同样急的等得久的在前');
eq(t.waits.filter((w) => w.risk).map((w) => w.id.slice(-4)), ['bbbb'], '高危看得出来');
eq(t.today, { need: 4, duty: 10, decided: 2, done: 1 }, '今天四个数：在等你几件、在岗几个 AI、定了几件、做完几件');
eq(t.news.slice(0, 2).map((n) => [n.floor, n.name, n.kind]), [['3F', '相册', 'need'], ['3F', '相册', 'need']], '「刚刚」来自动态，问的算要你定');

// 全做完、又没人在问：做完了
const all = sample();
const nb = all['组'].find((g) => g['名'] === '读书笔记');
nb['在等你'] = []; nb['人'][0]['状态'] = '在岗';
eq(stateOf(translate(all).groups.find((g) => g.name === '读书笔记')), 'done', '总计划每段都做完、没人在问：做完了');

// 一个项目都还没分过类：不画分区和圆牌
const none = sample();
for (const g of none['组']) g['分类'] = '没分类';
eq(translate(none).lines, [{ id: '没分类', name: '没分类', quiet: true }], '全是没分类：只有一类，地上不画分区和圆牌');

// 「几分钟前」和问答台一样舍掉零头（答题面板里并排摆着两边的时间）
const 过了 = (分) => 1000 * 60e3 - 分 * 60e3;
eq([ago, 侧栏.ago].map((f) => [0.9, 3.7, 59.9, 119.9].map((分) => f(过了(分), 1000 * 60e3))),
  [['刚刚', '3 分钟前', '59 分钟前', '1 小时前'], ['刚刚', '3 分钟前', '59 分钟前', '1 小时半前']], '几分钟前、几小时前：零头舍掉，不四舍五入');
eq([3.7, 59.9].map((分) => 侧栏.dur(过了(分), 1000 * 60e3)), ['3 分钟', '59 分钟'], '已经多久：也舍掉零头');

// 连不上问答台、和看板断开：旧的「在等你」不当真的
for (const [name, patch, link] of [['连不上问答台', { 连上: false }, 'down'], ['和看板断开', { 断了: true }, 'lost']]) {
  const r = translate({ ...sample(), ...patch });
  eq(r.link, link, `${name}：认得出`);
  check(!r.waits.length && r.groups.every((g) => stateOf(g) !== 'need' && g.people.every((p) => !p.waiting)), `${name}：一件在等你的都不摆出来`);
  eq([r.today.need, r.today.decided, r.today.done], [null, null, null], `${name}：靠问答台的三个数写不出来，不写 0 冒充`);
}
eq(translate(null).groups, [], '快照还没到：一个组都没有，没有示例数据');
eq(translate(null).link, 'wait', '快照还没到：写明在接');

// 断线又连上：一直在等你的那几组不算新冒出来的，刚做好的也不算又做好一遍；连着的时候真来了新的才跳
for (const [name, patch] of [['连不上问答台', { 连上: false }], ['和看板断开', { 断了: true }]]) {
  const m = createLiveModel(), off = { ...sample(), ...patch };
  for (const g of off['组']) g['最近'] = [];
  m.load(sample());
  m.load(off);
  const back = m.load(sample());
  eq([back.raised, back.cheered], [[], []], `${name}又恢复：没有新事，谁都不跳`);
  const more = sample(), g = more['组'][0];
  g['在等你'] = [...g['在等你'], { ...more['组'].flatMap((x) => x['在等你'])[0], 号: '新来的' }];
  eq(m.load(more).raised, [g['名']], `${name}又恢复以后：真来了新的，那一组跳一下`);
}

// 名字牌挤在一起：不挤的不动，挤的让开，出画面的收回来
{
  const tag = (x, y) => ({ x, y, w: 100, h: 24 });
  const box = ([t, [dx, dy]]) => ({ l: t.x + dx - 50, r: t.x + dx + 50, t: t.y + dy, b: t.y + dy + 24 });
  const apart = (a, b) => a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t;
  eq(spreadTags([tag(100, 0), tag(300, 0)], [], 800).map(([, m]) => m), [[0, 0], [0, 0]], '名字牌不挤：一张都不挪');
  const tight = spreadTags([tag(200, 0), tag(230, 10), tag(260, 0)], [], 800).map(box);
  check(tight.every((a, i) => tight.every((b, j) => i === j || apart(a, b))), '三张名字牌挤在一起：让开以后谁也不压谁');
  const [edge] = spreadTags([tag(20, 0)], [], 800).map(box);
  check(edge.l >= 3, '名字牌伸出画面：收回来');
  eq(spreadTags([], [], 800), [], '一张名字牌都没有：不出错');
  const kept = spreadTags([tag(200, 0), { ...tag(299, 0), last: [0, 0] }], [], 800).map(box);
  check(apart(...kept), '上回的位置和别的名字牌叠着 1 像素：不沿用');
  const head = { l: 140, r: 260, t: 20, b: 120, of: 'b', give: 2 }; // 别组的头顶伸到牌子底下，横着挪不出它的范围
  eq(spreadTags([{ ...tag(200, 0), id: 'a' }], [head], 800).map(([, m]) => m), [[0, -8]], '横着、往下都躲不开别人的头：往上提一点，不压它');
  const few = (pts) => spreadTags([{ ...tag(200, 0), id: 'a' }], [{ l: 230, r: 260, t: 10, b: 40, of: 'b', give: 1, pts }], 800, { gentle: true })[0][1];
  eq([few([[255, 30]]), few([[245, 12]])[0] < 0], [[0, 0], true], '组少时照老办法摆：方框碰到、真身没盖到就不挪；真盖到了才躲');
  const by = (x, pts) => ({ l: x + 30, r: x + 60, t: 10, b: 40, of: 'z', give: 1, pts }); // 牌子右下角旁边站着别组的人
  const two = spreadTags([{ ...tag(200, 0), id: 'a' }, { ...tag(500, 0), id: 'c' }], [by(200, [[245, 12]]), by(500, [[555, 30]])], 800, { gentle: true });
  const moveOf = (id) => two.find(([t]) => t.id === id)[1];
  eq([moveOf('a')[0] < 0, moveOf('c')], [true, [0, 0]], '组少时只挪真盖到人的那一块，只是方框碰到的原地不动');
}

eq(arrange(['a'], [{ id: 'a', since: 1 }, { id: 'b', since: 2, urgent: true }]), ['b', 'a'], '新来的急事插到不急的前面');
eq(arrange(['a'], [{ id: 'a', since: 1 }, { id: 'b', since: 2, urgent: true }], 'a'), ['a', 'b'], '正开着的那件不被新来的急事顶掉');
eq(arrange(['u', 'a'], [{ id: 'u', since: 1, urgent: true }, { id: 'a', since: 2 }, { id: 'v', since: 3, urgent: true }]),
  ['u', 'v', 'a'], '急事排在急事后面');
eq(arrange([], [{ id: 'x', since: 5 }, { id: 'y', since: 9, urgent: true }]), ['y', 'x'], '第一次看到：急的在前');

// 示例数据那条路照旧
const demo = createModel();
const dh = demo.byId('hioffice');
eq([stateOf(dh), Math.round(progress(dh) * 1000), demo.groups.length], ['need', 550, 7], '示例数据的状态和进度和以前一样');

// —— 二、走查 ——
// 假的推送：替掉 EventSource，脚本自己决定什么时候来哪份快照、什么时候断；连着推送的是最外面那页，往那页塞
function fakeFeed() {
  window.__真数据 = { 答题: 0 };
  const all = [];
  window.EventSource = class {
    constructor() { this.on = {}; all.push(this); }
    addEventListener(n, f) { this.on[n] = f; }
    close() {}
  };
  window.__推 = (s) => { for (const e of all) e.on['快照']?.({ data: JSON.stringify(s) }); };
  window.__断 = () => { for (const e of all) e.onerror?.(); };
}
// 假的答题面板：照 真数据接口.md 的样子（hioffice 自己那个由 看板 那边的测试管）
const ANSWER_STUB = `export function setupAnswer({ bounds, onSent, onClose }) {
  let cur = null;
  const el = Object.assign(document.createElement('div'), { id: 'answer-stub', hidden: true });
  el.style.cssText = 'position:fixed;z-index:20;border-radius:20px;background:#fff;'
    + 'box-shadow:0 14px 40px rgba(0,0,0,.14);padding:20px;font:600 15px sans-serif';
  document.body.append(el);
  const place = () => {
    const B = bounds();
    Object.assign(el.style, { left: B.left + 16 + 'px', top: B.top + 'px', width: B.right - B.left - 32 + 'px', height: B.bottom - B.top + 'px' });
  };
  const api = { place, get current() { return cur; },
    open(no, meta) { cur = no; window.__ans.log.push([no, meta]); el.textContent = '答题面板（测试替身）'; el.hidden = false; place(); },
    close() { cur = null; el.hidden = true; } };
  window.__ans = { log: [], send: () => onSent(cur), sent: (no) => onSent(no), bounds,
    close: () => { const no = cur; api.close(); onClose(no); } };
  return api;
}`;

// 只发 原型/ 里的文件
async function serve() {
  const { createServer } = await import('node:http');
  const { readFile } = await import('node:fs/promises');
  const root = decodeURIComponent(new URL('../../', import.meta.url).pathname);
  const TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json' };
  const server = createServer(async (req, rsp) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    try {
      const body = await readFile(root + path.slice(1));
      rsp.writeHead(200, { 'content-type': `${TYPE[path.split('.').pop()] ?? 'application/octet-stream'}; charset=utf-8` });
      rsp.end(body);
    } catch { rsp.writeHead(404); rsp.end(); }
  });
  await new Promise((ok) => server.listen(Number(process.env.PORT || 0), '127.0.0.1', ok));
  return server;
}

async function walk() {
  const { mkdir } = await import('node:fs/promises');
  const { createRequire } = await import('node:module');
  const pw = decodeURIComponent(new URL('../../办公楼/测试/pw/package.json', import.meta.url).pathname);
  const { chromium } = createRequire(pw)('playwright-core');
  const shots = process.argv.find((a) => a.startsWith('--截图='))?.slice('--截图='.length)
    ?? decodeURIComponent(new URL('../../../项目测试文件/真数据早会', import.meta.url).pathname);
  await mkdir(shots, { recursive: true });
  const server = await serve();
  const home = `http://127.0.0.1:${server.address().port}/${encodeURIComponent('我的办公室')}/index.html`;
  const browser = await chromium.launch({ channel: 'chrome' });
  const errs = [];
  const now = sample().时间 + 60e3; // 时钟钉在快照后一分钟：「今天」「几分钟前」每次一样
  async function openPage(url = home) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    ctx.setDefaultTimeout(60000); // 本机常有别的窗口在跑重活，给足
    await ctx.addInitScript(fakeFeed);
    const part = (end) => (u) => decodeURIComponent(u.pathname).endsWith(end);
    await ctx.route(part('/办公楼/office/answer.js'), (r) => r.fulfill({ contentType: 'text/javascript', body: ANSWER_STUB }));
    await ctx.route(part('/办公楼/answer.css'), (r) => r.fulfill({ contentType: 'text/css', body: '' }));
    const page = await ctx.newPage();
    await page.clock.setFixedTime(now);
    page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(url);
    const f = await (await page.waitForSelector('iframe')).contentFrame();
    await f.waitForFunction(() => window.__m);
    return { ctx, page, f };
  }
  const push = async (f, snap, wait = 300) => { await f.page().evaluate((s) => window.__推(s), snap); await f.waitForTimeout(wait); };
  const still = (f) => f.waitForFunction(() => window.__m.meeting.seats.every((s) => !s.boss.path));
  // 等到名字牌不再挪地方（走完、镜头也停了）
  const settled = async (f) => {
    await still(f);
    await f.evaluate(() => { window.__was = null; });
    // 在外面循环（waitForFunction 遇到异步判断会直接当成过了）；机器忙时可能一帧都没画，所以画过两帧再比
    for (let i = 0; i < 120; i++) {
      const same = await f.evaluate(async () => {
        await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
        const at = [...document.querySelectorAll('.seat')].flatMap((e) => { const b = e.getBoundingClientRect(); return [b.x, b.y]; });
        const was = window.__was;
        window.__was = at;
        return was?.length === at.length && at.every((v, i) => Math.abs(v - was[i]) < 2);
      });
      if (same) return;
      await f.waitForTimeout(250);
    }
    throw new Error('名字牌一直在动，没停下来');
  };
  const text = (f) => f.evaluate(() => document.body.innerText);
  const SIZES = [[1440, 900], [1728, 1080], [1100, 760], [900, 900], [960, 640]]; // 900 那个是右半边挪到下面的版式；960×640 是应用最小窗口
  // 改窗口大小：等页面里真的收到、画过两帧、名字牌也停了
  const resize = async (page, [width, height]) => {
    await page.setViewportSize({ width, height });
    const f = page.frames()[1];
    await f.waitForFunction((w) => Math.abs(innerWidth - w) < 40, width);
    await f.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
    await settled(f);
  };
  const shot = async (page, name) => {
    await page.screenshot({ path: `${shots}/${name}-1440.png` });
    if (!process.argv.includes('--全部大小')) return;
    for (const size of SIZES.slice(1)) {
      await resize(page, size);
      await page.screenshot({ path: `${shots}/${name}-${size[0]}.png` });
    }
    await resize(page, SIZES[0]);
  };
  const step = (name) => console.log(`—— ${name}`);

  step('打开、快照还没到');
  const { ctx, page, f } = await openPage();
  check((await text(f)).includes('正在接上看板'), '快照还没到：写明在接');
  const heads = (frame) => frame.evaluate(() => [...document.querySelectorAll('.side .col h3')].map((h) => h.textContent.trim()));
  eq(await heads(f), ['在等你还没接上', '在岗还没接上', '刚刚还没接上'], '快照还没到：三栏都不写 0、不说「没有人」');
  eq(await f.evaluate(() => [window.__m.model.groups.length, ...['.seat', '.demo, .polish'].map((q) => document.querySelectorAll(q).length)]),
    [0, 0, 0], '没有示例数据，没有演示按钮和「调一调」');
  const whole = await page.evaluate(() => [
    [...document.querySelectorAll('.block')].map((e) => e.dataset.block).join(), document.querySelectorAll('footer, .slot').length,
    document.querySelector('.block').getBoundingClientRect().height === innerHeight,
  ]);
  eq(whole, ['各组进度,动态和日记,AI 用量,出问题,定时任务', 0, true], '我的办公室：早会占满第一屏，下面是另外四块，没有占位条和开发用的链接');

  step('快照来了');
  await push(f, sample());
  await settled(f);
  const st = () => f.evaluate(() => {
    const { meeting, waits, side } = window.__m;
    return {
      seats: meeting.seats.length, badge: Object.fromEntries(meeting.seats.map((s) => [s.g.id, s.boss.badge.visible])),
      speaker: meeting.speaker, order: waits.order.map((id) => id.slice(-4)), shown: side.current,
    };
  });
  const s = await st();
  eq([s.seats, s.order], [6, ['aaaa', 'bbbb', 'dddd', 'cccc']], '六个项目都站着；顶上那一叠按急的在前');
  eq(['音乐盒', '相册', '记账本', '小工具'].map((id) => s.badge[id]), [true, true, false, false], '在等你的头顶挂「!」，在岗的不挂牌子');
  const cols = await f.evaluate(() => [...document.querySelectorAll('.side .col')].map((c) => [
    c.querySelector('h3 b').textContent, c.querySelectorAll('.card').length,
  ]));
  eq(cols, [['在等你', 3], ['在岗', 3], ['刚刚', 0]], '侧栏两栏：在等你、在岗');
  eq(await f.evaluate(() => [...document.querySelectorAll('.side .cols h3 .n')].map((n) => n.textContent)), ['3 组', '3 组'],
    '两栏标题数的是组，写明单位：和上面的「几件」「几个 AI」分得清');
  eq(await f.evaluate(() => [...document.querySelectorAll('.side .b-kpis .k')].map((k) => k.innerText.replace(/\s+/g, ''))),
    ['4件在等你', '10个AI在岗', '2件今天定了', '1件今天做完'], '今天四个数');
  const [shownClock, beijingClock] = await f.evaluate(async () => {
    const { beijing } = await import('../../../办公楼/office/feed.js');
    return [document.querySelector('.side .t-clock').textContent, beijing(Date.now()).时分];
  });
  eq(shownClock, beijingClock, '时间按北京时间');
  const banned = ['停了', '停住', '好久没动', '在干活', '空闲', '等组长', '工作时长', '总工时', '快进一步', '切过去', 'papyrus'];
  const body = await text(f);
  eq(banned.filter((w) => body.includes(w)), [], '画面上没有猜出来的状态、工时和示例内容');
  await shot(page, '1-进来');

  step('点一组看项目看板');
  await f.click('.side .card[data-id="相册"] .c-open');
  await f.waitForTimeout(1200);
  const rows = await f.evaluate(() => [...document.querySelectorAll('.side .pb-it')].map((r) => (
    `${r.querySelector('b').textContent} ${r.querySelector('.pb-r').textContent}`)));
  eq(rows, ['能存照片 2/2 件', '找得到 1/3 件', '分享出去 0/2 件'], '总计划一段一行，写做完几件/一共几件');
  const board = await f.evaluate(() => {
    const count = (q) => document.querySelectorAll(`.side ${q}`).length, go = document.querySelector('.side .pb-go');
    return {
      waits: count('.pb-need'), risk: count('.pb-need[data-risk]'), people: count('.pb-pp'), decided: count('.pb-dec li'), recent: count('.pb-news'),
      go: go.textContent.trim(), href: decodeURIComponent(go.getAttribute('href')), target: go.target,
    };
  });
  eq(board, { waits: 2, risk: 1, people: 4, decided: 1, recent: 3, go: '去 3F 看看 →', href: '../../../办公楼/office.html#相册', target: '_top' },
    '项目看板：两件在等你（一件高危）、四个人、定过的事、最近做好的、去那一层楼在最外层打开');
  eq((await st()).speaker, '相册', '点哪组哪组上台');
  eq(await f.evaluate(() => ['decided', 'recent'].map((k) => document.querySelector(`.side [data-sec="${k}"] h3`).textContent)),
    ['最近定过的事', '最近做好的'], '这两栏只给最近几条，标题上不写数（写了像是一共这么多件）');
  await shot(page, '2-项目看板');

  step('长句子、开着看板时来新快照');
  const long = sample();
  const one = '做地图上的缩略图：先把照片按拍摄地点分组，每个地点挑一张最清楚的当封面，放大以后再一张张铺开；缩放的时候封面要跟着换，不能闪，也不能把原图整张读进来。';
  long.组.find((g) => g.名 === '相册').人[1].在做 = one.repeat(2); // 两百字上下，三行放不下
  await push(f, long);
  const second = () => f.evaluate(() => {
    const li = [...document.querySelectorAll('.pb-pp')][1], tx = li.querySelector('.pp-do');
    return { over: li.classList.contains('over'), more: li.querySelector('.pp-more').textContent, height: tx.clientHeight };
  });
  const clamp = await second();
  await f.click('.pb-pp:nth-child(2) .pp-more');
  const full = await second();
  check(clamp.over && clamp.height <= 62 && full.more === '收起' && full.height > clamp.height,
    '「在做」太长收成三行，点开看全', `${clamp.height} → ${full.height}`);

  // 不掉台、不回顶、展开的不收起、没人走动
  await still(f);
  await f.evaluate(() => { document.querySelector('.side').scrollTop = 160; });
  const places = () => f.evaluate(() => window.__m.meeting.seats.map((x) => {
    const p = x.boss.root.position;
    return [x.g.id, +p.x.toFixed(2), +p.z.toFixed(2)];
  }));
  const before = await places();
  const book = long.组.find((g) => g.名 === '记账本');
  book.现在做 = book.人[0].在做 = '导出表格的金额对齐好了';
  await push(f, long, 800);
  const kept = await f.evaluate(() => [
    document.querySelector('.side').scrollTop, window.__m.side.current, window.__m.meeting.speaker,
    document.querySelectorAll('.pp-do[data-open]').length,
  ]);
  eq(kept, [160, '相册', '相册', 1], '新快照来了：侧栏不滚回顶、还是这组、台上的人不下台、展开的不收起');
  eq(await places(), before, '组和人没变：一个人都不走动');
  await f.click('.side .pb-go', { trial: true });
  await f.click('[data-back]');
  await f.click('.side .card[data-id="小工具"] .c-open');
  check((await text(f)).includes('这个项目还没有总计划'), '没开进度的项目写明还没有总计划');
  await f.click('[data-back]');

  step('一组走了、来了一组');
  const moved = sample();
  moved.组 = [...moved.组.filter((g) => g.名 !== '天气调研'), { ...moved.组.find((g) => g.名 === '小工具'), 名: '植物日记', 楼: 8 }];
  await f.evaluate(() => window.__m.open('天气调研'));
  await push(f, moved);
  await still(f);
  eq(await f.evaluate(() => [window.__m.meeting.seats.map((x) => x.g.id).sort().join(), window.__m.side.current, window.__m.meeting.speaker]),
    [['小工具', '植物日记', '相册', '记账本', '读书笔记', '音乐盒'].sort().join(), null, null], '组走了、来了：座位跟着换，正看着的那组走了就回到全部');

  step('答题：查看、交一件接着下一件、都交完就关');
  await push(f, sample());
  await settled(f);
  await f.click('.w-card[data-front] [data-open]');
  await f.waitForTimeout(600);
  const opened = () => f.evaluate(() => [
    window.__ans.log.at(-1)?.[0].slice(-4), window.__m.answer.current?.slice(-4), window.__m.meeting.speaker,
  ]);
  eq(await opened(), ['aaaa', 'aaaa', '音乐盒'], '点最前那张「查看」：开答题面板，这组上台');
  eq(await f.evaluate(() => window.__ans.log.at(-1)[1]), { 项目: '音乐盒', 楼: 6, 窗口: '音乐盒-f6' }, '面板拿到项目、楼、窗口');
  const fit = await f.evaluate(() => {
    const B = window.__ans.bounds(), w = document.querySelector('.waits').getBoundingClientRect();
    return B.top >= w.bottom && B.bottom > B.top + 200 && B.right > B.left + 300;
  });
  check(fit, '面板的位置在那一叠下面、会场那块里');
  const revised = sample(); // 正开着的那件、排在中间的一件被 AI 改了版：还是那个事号
  for (const g of revised.组) for (const w of g.在等你) if (/aaaa|dddd/.test(w.号)) w.版本 += 1;
  await push(f, revised);
  eq([await opened(), (await st()).order], [['aaaa', 'aaaa', '音乐盒'], ['aaaa', 'bbbb', 'dddd', 'cccc']], '改了版：留在原来的位置，开着的还是最前那张');
  await push(f, sample());
  await shot(page, '3-查看');
  await resize(page, [900, 900]); // 窄一点版式从左右变上下
  const inside = await f.evaluate(() => {
    const B = window.__ans.bounds(), p = document.querySelector('#answer-stub').getBoundingClientRect();
    return [B.bottom - B.top > 200, p.left >= B.left, p.right <= B.right, p.top >= B.top - 1, p.bottom <= B.bottom + 1];
  });
  eq(inside, [true, true, true, true, true], '窗口变了、版式跟着换：会场没被挤扁，面板也挪到新的那块里');
  await resize(page, SIZES[0]);
  await f.evaluate(() => window.__ans.send());
  await f.waitForTimeout(700);
  eq([await opened(), (await st()).order], [['bbbb', 'bbbb', '相册'], ['bbbb', 'dddd', 'cccc']], '交了一件：从叠里拿掉，接着开下一件');
  await push(f, sample()); // 快照还没跟上，这件还在里面
  eq((await st()).order, ['bbbb', 'dddd', 'cccc'], '快照还没跟上时，刚答掉的不再冒出来');
  for (let i = 0; i < 3; i++) { await f.evaluate(() => window.__ans.send()); await f.waitForTimeout(200); }
  await f.waitForFunction(() => document.querySelector('.waits').hidden);
  eq(await f.evaluate(() => [window.__m.answer.current, window.__m.waits.order.length]), [null, 0], '都交完了：面板关掉，那一叠收起');

  // 交得慢（带大图要几秒）：没交完就点开了另一件，或者关了面板——交成时眼前的不能被换掉
  const quiet = sample();
  for (const g of quiet.组) g.在等你 = [];
  await push(f, quiet); // 先清掉「刚答过」的记号，再把四件事放回来
  await push(f, sample());
  await f.click('.w-card[data-front] [data-open]');
  const current = () => f.evaluate(() => window.__m.answer.current);
  const 甲 = await current();
  await f.evaluate(() => window.__m.look(window.__m.waits.order[1]));
  const 乙 = await current();
  const opens = () => f.evaluate(() => window.__ans.log.length);
  const count = await opens();
  await f.evaluate((no) => window.__ans.sent(no), 甲);
  eq([await current() === 乙, await opens() - count, (await st()).order], [true, 0, ['bbbb', 'dddd', 'cccc']],
    '换到了另一件时前一件才交成：从叠里拿掉，眼前这件不换');
  await f.evaluate(() => window.__ans.close());
  await f.evaluate((no) => window.__ans.sent(no), 乙);
  eq([await current(), await opens() - count, (await st()).order], [null, 0, ['dddd', 'cccc']],
    '面板关了以后才交成：从叠里拿掉，面板不自己弹出来');

  step('从通知点进来：#查看=<事号>');
  const note = await openPage(`${home}#${encodeURIComponent('查看')}=20261222-111000-cccc`);
  await note.f.waitForTimeout(300);
  eq(await note.f.evaluate(() => window.__ans.log.length), 0, '快照还没到：先记着，不乱开');
  await push(note.f, sample(), 800);
  const landed = () => note.f.evaluate(() => [
    window.__ans.log.map(([n]) => n.slice(-4)), window.__m.meeting.speaker, window.top.location.hash,
  ]);
  eq(await landed(), [['cccc'], '相册', ''], '快照到了打开那一件，# 清掉');
  await note.page.evaluate(() => { location.hash = '查看=20261222-101000-aaaa'; });
  await note.f.waitForFunction(() => window.__ans.log.length === 2);
  eq(await note.f.evaluate(() => [window.__ans.log.at(-1)[0].slice(-4), window.top.location.hash]), ['aaaa', ''], '网页已经开着：只改 # 也打得开');
  await note.page.evaluate(() => { location.hash = '查看=已经没了的事号'; });
  await note.f.waitForTimeout(600);
  eq(await note.f.evaluate(() => [window.__ans.log.length, window.top.location.hash]), [2, ''], '事号已经没了：什么都不开，# 也清掉');
  await note.ctx.close();

  step('三种特殊画面');
  const screen = () => f.evaluate(() => [
    document.querySelector('.link-banner span').textContent, document.querySelector('.waits').hidden,
  ]);
  await push(f, { ...sample(), 组: [], 动态: [], 今天: { 定了: 0, 做完: 0 } }, 1200);
  check(await f.evaluate(() => !document.querySelector('.empty-card').hidden && !document.querySelectorAll('.seat').length),
    '一组都没有：写明现在没有人在岗');
  await shot(page, '4-没人在岗');
  const down = sample();
  down.连上 = false;
  for (const g of down.组) { g.在等你 = []; for (const p of g.人) p.状态 = '在岗'; }
  await push(f, down);
  await settled(f);
  eq([...await screen(), await f.evaluate(() => document.querySelector('.b-kpis .k .v').textContent)],
    ['连不上问答台', true, '—'], '连不上问答台：写明，不摆在等你，不写 0 冒充');
  eq((await heads(f))[0], '在等你看不到', '连不上问答台：「在等你」那栏标题也不写 0');
  await shot(page, '5-连不上问答台');
  await push(f, sample());
  await f.page().evaluate(() => window.__断());
  await f.waitForTimeout(700); // 会场褪色有 0.3 秒过渡
  eq([...await screen(), await f.evaluate(() => document.querySelector('#board').dataset.link)],
    ['和看板断开了，正在重连', true, 'lost'], '和看板断开：写明，旧的在等你不摆，会场褪色');
  const side = await f.evaluate(() => document.querySelector('.side').innerText);
  eq([side.includes('现在看不到谁在等你'), side.includes('断开前')], [true, false], '断开后旧的「在等你」不摆了：说看不到谁在等，不说「断开前的样子」');
  await shot(page, '6-和看板断开');

  // 外壳左上角 78×28 是系统按钮：这一块不能有能点的东西
  const hit = await f.evaluate(() => [6, 30, 54, 76].flatMap((x) => [6, 16, 26].map((y) => (
    document.elementFromPoint(x, y)?.closest('button, a, [role="button"]')?.className))).filter(Boolean));
  eq(hit, [], '左上角红黄绿按钮那一块没有能点的东西');

  await walkTags({ openPage, page, f, push, settled, step, eq, sample, SIZES, shots });

  step('组走了又回来，画面里的东西不越攒越多');
  const geometries = () => window.__m.meeting.stage.renderer.info.memory.geometries;
  const shapes = async (n) => { await push(f, many(sample(), n)); await settled(f); return f.evaluate(geometries); };
  const seen = [await shapes(4), await shapes(8), await shapes(4), await shapes(8)];
  eq(seen[3], seen[1], '同样这 8 组走掉再回来，画面里的形状数和原来一样');

  step('不是当前窗口时画得稀（和楼层页一样 20 帧）');
  const oneSecond = (back = false) => f.evaluate((back) => new Promise((done) => { // 数一秒：浏览器给了几次机会、画了几帧、动画走了多少时间
    const { renderer, onFrame } = window.__m.meeting.stage, from = renderer.info.render.frame, dts = [], hook = (dt) => dts.push(dt);
    const hooks = onFrame(hook);
    if (back) delete window.top.document.hasFocus; // 记上了再切回当前窗口，第一下也数得到
    let ticks = 0;
    requestAnimationFrame(function tick() { ticks++; if (hooks.has(hook)) requestAnimationFrame(tick); });
    setTimeout(() => {
      hooks.delete(hook);
      done({ n: renderer.info.render.frame - from, ticks, time: +dts.reduce((a, b) => a + b, 0).toFixed(2), most: Math.max(...dts) });
    }, 1000);
  }), back);
  const inFront = async (where, set, at = page) => { // 算当前窗口的情况：每次机会都画
    await at.evaluate(set);
    const got = await oneSecond();
    check(got.n >= got.ticks - 2, `${where}：算当前窗口，照满帧画`, JSON.stringify(got));
    return got;
  };
  const near = await inFront('焦点在外层页面', () => document.activeElement.blur());
  await inFront('焦点在早会里的框里（像答题框）', () => {
    const x = Object.assign(document.body.appendChild(document.createElement('iframe')), { id: 'probe' });
    x.contentWindow.focus();
  }, f);
  await f.evaluate(() => { document.querySelector('#probe').remove(); window.focus(); }); // 答题框收走时自己把焦点还回来，见 答题面板.mjs
  await page.evaluate(() => { document.hasFocus = () => false; });
  const away = await oneSecond();
  check(away.n >= 5 && away.n <= 21, '不是当前窗口：还在动，一秒最多 20 帧', JSON.stringify(away));
  check(away.time >= near.time * 0.85, '画得稀了，走路、转身、镜头不变慢', `一秒走过 ${away.time}，当前窗口时 ${near.time}`);
  const back = await oneSecond(true);
  check(back.n >= back.ticks - 2 && back.most <= 0.051, '切回来：马上照满帧画，第一下不猛跳', JSON.stringify(back));

  eq(errs, [], '页面没有报错');
  await ctx.close();
  await browser.close();
  server.close();
  console.log(`截图在 ${shots}`);
}

if (!process.argv.includes('--只规则')) await walk();
const bad = res.filter((ok) => !ok).length;
console.log(`\n${res.length - bad}/${res.length} 通过`);
process.exit(bad ? 1 : 0);

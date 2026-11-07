// 进度（围坐看进度）的项目看板（用户 11-07）：点哪组看哪组、不会自己换人；看板主体是总计划，上面是几项做完、分段进度条、在等你的事（带「查看」，没有查看页的也有），
// 下面是谁在做、最近进展、去那一层楼；版式只用一套尺子：字号 4 级、左边两条线右边一条线、块与块之间一样远。
// 先开预览（README），在仓库根目录运行：node 原型/零件/测试/项目看板.mjs
import { createRequire } from 'node:module';
const T = decodeURIComponent(new URL('../../办公楼/测试/', import.meta.url).pathname).replace(/\/$/, '');
const { chromium } = createRequire(`${T}/pw/package.json`)('playwright-core');
const PAGE = 'http://127.0.0.1:8794/%E9%9B%B6%E4%BB%B6/%E8%BF%9B%E5%BA%A6/M/index.html?embed&bare&nopolish';
const browser = await chromium.launch({ channel: 'chrome' });
const p = await browser.newPage({ viewport: { width: 1500, height: 900 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(PAGE, { timeout: 90000 });
await p.waitForFunction(() => window.__m, null, { timeout: 60000 });
const res = [];
const check = (ok, what, extra = '') => res.push([!!ok, what, extra]);
const near = (xs, d = 1) => xs.length > 0 && Math.max(...xs) - Math.min(...xs) <= d;

// 一打开：台上空着，侧栏是全部
const start = await p.evaluate(() => ({ sp: window.__m.meeting.speaker, mode: document.querySelector('.side').dataset.mode }));
check(start.sp === null && start.mode === 'all', '一打开：台上空着，侧栏是全部', `${start.sp} ${start.mode}`);
// 页面上哪儿都不写「早会」「第几位」
check(await p.evaluate(() => !/早会|第 \d+\/\d+ 位/.test(document.body.innerText + document.title)), '页面上没有「早会」「第几位」');

// 点侧栏里一张卡：这组组长上台、侧栏换成这组的项目看板（挑一组在等你的，好查「在等你」那块）
const id = await p.evaluate(() => window.__m.model.groups.find((g) => g.need).id);
await p.click(`.side .card[data-id="${id}"] .c-open`);
await p.waitForTimeout(300);
const opened = await p.evaluate(() => ({ sp: window.__m.meeting.speaker, mode: document.querySelector('.side').dataset.mode }));
check(opened.sp === id && opened.mode === 'group', '点侧栏的卡片：他上台、侧栏是这组的项目看板', `${opened.sp} ${opened.mode}`);

// 看板的内容和顺序
const b = await p.evaluate((id) => {
  const g = window.__m.model.byId(id), side = document.querySelector('.side');
  const kids = [...side.children].map((e) => e.dataset.sec ?? ['pb-nav', 'pb-head', 'pb-need', 'pb-go'].find((c) => e.classList.contains(c)));
  const track = [...side.querySelectorAll('.pb-track i')].map((i) => i.dataset.s);
  const doing = side.querySelector('.pb-it[data-s="doing"]');
  return {
    kids, track, plan: g.plan.map((x) => x.st), count: side.querySelector('.pb-prog b')?.textContent,
    done: String(g.plan.filter((x) => x.st === 'done').length),
    look: side.querySelector('.pb-need .pb-look')?.textContent ?? '', page: g.need.page,
    q: side.querySelector('.pb-need b')?.textContent, wantQ: g.need.q,
    items: side.querySelectorAll('.pb-it').length,
    doingHas: doing ? ['为什么做', '定过的事'].filter((t) => doing.textContent.includes(t)) : [], pip: doing?.querySelector('.pb-pip')?.textContent ?? '',
    // 正在做那项的两段：各一块底色（和卡片不一样），小标题在块里最上面
    blocks: doing ? [...doing.querySelectorAll('.pb-more > div')].map((d) => ({ h: d.firstElementChild?.tagName, t: d.firstElementChild?.textContent, pill: getComputedStyle(d.firstElementChild).backgroundColor, bg: getComputedStyle(d).backgroundColor, card: getComputedStyle(doing).backgroundColor })) : [],
    chip: getComputedStyle(side.querySelector('.pb-sec h3 .n')).backgroundColor,
    people: [...side.querySelectorAll('.pb-pp')].map((e) => ({ st: e.querySelector('.pb-r').textContent, tx: e.querySelector('small').textContent })),
  };
}, id);
check(b.kids.join(' ') === 'pb-nav pb-head pb-need plan people recent pb-go', '从上往下：返回、项目名和进度条、在等你、总计划、谁在做、最近进展、去那一层', b.kids.join(' '));
check(b.track.join() === b.plan.join() && b.count === b.done, '分段进度条一项一段、颜色对得上，「几项做完」数对', `${b.track.join()} / ${b.count}`);
check(b.items === b.plan.length, '总计划每一项都列出来', `${b.items}/${b.plan.length}`);
check(b.doingHas.length === 2 && b.pip === `正在等你：${b.wantQ}`, '正在做的那项：写着为什么做、定过的事，挂着「正在等你：等的什么」', `${b.doingHas.join('、')} ${b.pip}`);
check(b.blocks.length === 2 && b.blocks.every((x) => x.h === 'H4' && x.bg !== x.card && !/rgba\(0, 0, 0, 0\)/.test(x.bg)) && b.blocks.map((x) => x.t).join() === '为什么做,定过的事' && b.blocks.every((x) => x.pill === b.chip), '正在做的那项：为什么做、定过的事各一块底色，小标题是和「总计划 8」同色的灰胶囊、在块顶上（用户 11-07）', JSON.stringify(b.blocks.map((x) => x.t + ' ' + x.bg)));
check(b.q === b.wantQ && b.look === '查看', '在等你那块写着问的什么，右边有「查看」（点了在会场那块打开查看面板，见 在等你.mjs）', b.look);
const st = await p.evaluate((page) => fetch(new URL(`../../../办公楼/asks/${page}.html`, location.href)).then((r) => r.status), b.page);
check(st === 200, '这件事的查看页打得开', String(st));
// 没有查看页的那件（面板里先看原话）：看板上照样有「查看」
const noPage = await p.evaluate(async () => { const { model, open } = window.__m, g = model.groups.find((x) => x.need && !x.need.page); open(g.id); await new Promise((r) => setTimeout(r, 100));
  const t = document.querySelector('.side .pb-need .pb-look')?.textContent; open(window.__m.meeting.seats[0].g.id === g.id ? g.id : g.id); return t; });
check(noPage === '查看', '没有做好查看页的那件，看板上照样有「查看」（用户 11-07）', noPage);
await p.evaluate((id) => window.__m.open(id), id); await p.waitForTimeout(200);
check(b.people.every((x) => !x.tx.includes(b.wantQ)) && !b.people.some((x) => x.st === '在干活'), '谁在做：不重复问的内容；在等你时没人写「在干活」', b.people.map((x) => `${x.st}·${x.tx}`).join('；'));

// 版式：最外一条线是摘要和各块的边，块里缩进 20 再有两条线（记号和标题、正文），右边同样；字号只有 20 / 15 / 13 / 12；块与块之间一样远
const L = await p.evaluate(() => {
  const side = document.querySelector('.side'), R = (e) => e.getBoundingClientRect();
  const firstText = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getClientRects()[0] ?? R(e); };
  const inner = R(side).left + parseFloat(getComputedStyle(side).paddingLeft), right = R(side).right - parseFloat(getComputedStyle(side).paddingRight);
  // 最外一条线：摘要的字、各块灰底和等你那张卡的边、底下的按钮；块里缩进 20：记号和块标题一条、正文一条；右边同样两条
  const lefts0 = [...side.querySelectorAll('.pb-head small, .pb-head h2, .pb-prog, .pb-track, .pb-need, .pb-sec, .pb-go')].map((e) => R(e).left);
  const leftsIn = [...side.querySelectorAll('.pb-sec h3, .pb-mk, .pb-none')].map((e) => R(e).left);
  const lefts1 = [...side.querySelectorAll('.pb-tx')].map((e) => R(e).left);
  const rights = [...side.querySelectorAll('.pb-prog > span:last-child, .pb-track, .pb-need, .pb-sec, .pb-go')].map((e) => R(e).right);
  const rightsIn = [...side.querySelectorAll('.pb-r, .pb-look, .pb-sec h3')].map((e) => R(e).right);
  const heads = [...side.querySelectorAll('.pb-sec h3')].map((h) => ({ name: h.querySelector('b').textContent, n: h.querySelector('.n')?.textContent, bg: getComputedStyle(h.parentElement).backgroundColor }));
  const back = firstText(side.querySelector('.back')).left;
  const sizes = new Set();
  const walk = (n) => { for (const c of n.childNodes) { if (c.nodeType === 3 && c.textContent.trim()) sizes.add(parseFloat(getComputedStyle(n).fontSize)); else if (c.nodeType === 1) walk(c); } };
  walk(side);
  const blocks = [...side.children].filter((e) => !e.matches('.pb-nav'));
  const gaps = blocks.slice(1).map((e, i) => Math.round(R(e).top - R(blocks[i]).bottom));
  return { inner, right, lefts0, leftsIn, lefts1, rights, rightsIn, heads, back, sizes: [...sizes].sort((a, c) => a - c), gaps };
});
const IN = 20, x1 = L.inner + IN, x2 = x1 + 24 + 12;
check(near([L.inner, ...L.lefts0]), '最外一条线：楼层、项目名、进度条、等你那张卡、三块灰底、底下的按钮都对齐', [...new Set(L.lefts0.map(Math.round))].join('、'));
check(near([x1, ...L.leftsIn]), '块里第一条线：各块标题、每行的记号、等你那张卡的「!」都对齐', [...new Set(L.leftsIn.map(Math.round))].join('、'));
check(near([x2, ...L.lefts1]), '块里第二条线：总计划每项、等你的事、谁在做、最近进展的正文都对齐', [...new Set(L.lefts1.map(Math.round))].join('、'));
check(near([L.right, ...L.rights]), '右边最外一条线：几项做完、进度条、等你那张卡、三块灰底、按钮都对齐', [...new Set(L.rights.map(Math.round))].join('、'));
check(near([L.right - IN, ...L.rightsIn]), '右边块里一条线：每行右边的小字、「查看」、块标题右边都对齐', [...new Set(L.rightsIn.map(Math.round))].join('、'));
check(L.heads.length === 3 && L.heads.every((h) => h.n !== undefined && h.bg !== 'rgba(0, 0, 0, 0)'), '总计划、谁在做、最近进展各一块灰底，标题旁写着几条（用户 11-07：原来三块混在一起）', L.heads.map((h) => `${h.name} ${h.n}`).join('、'));
check(Math.abs(L.back - L.inner) <= 2, '「← 全部」的字也在左边第一条线上', `${Math.round(L.back)} / ${Math.round(L.inner)}`);
check(L.sizes.every((s) => [20, 15, 13, 12].includes(s)), '字号只有 20 / 15 / 13 / 12 四级', L.sizes.join('、'));
check(L.gaps.length >= 4 && L.gaps.every((g) => g === 24), '块与块之间都空 24', L.gaps.join('、'));

// 不会自己换人：放着 13 秒（以前 12 秒换一个），台上还是他
await p.waitForTimeout(13000);
check(await p.evaluate(() => window.__m.meeting.speaker) === id, '放着不动 13 秒：台上还是他，不会自己换人');

// 点左边另一个组长：换成他的看板
const other = await p.evaluate((id) => window.__m.meeting.seats.find((s) => s.g.id !== id).g.id, id);
await p.evaluate((o) => window.__m.open(o), other);
await p.waitForTimeout(200);
check(await p.evaluate((o) => window.__m.meeting.speaker === o && document.querySelector('.side .pb-head h2').firstChild.textContent === window.__m.model.byId(o).name, other), '点另一组：换成他上台、看他的看板');
// 「← 全部」和 Esc：台上的人回座位，侧栏回到全部
await p.click('.side .back'); await p.waitForTimeout(200);
check(await p.evaluate(() => window.__m.meeting.speaker === null && document.querySelector('.side').dataset.mode === 'all'), '点「← 全部」：台上空了，侧栏回到全部');
await p.evaluate((o) => window.__m.open(o), other); await p.keyboard.press('Escape'); await p.waitForTimeout(200);
check(await p.evaluate(() => window.__m.meeting.speaker === null && document.querySelector('.side').dataset.mode === 'all'), '按 Esc：台上空了，侧栏回到全部');
check(!errs.length, '页面没有报错', errs.join('；'));
await browser.close();
for (const [ok, what, extra] of res) console.log(`${ok ? '✓' : '✗'} ${what}${extra ? `  · ${extra}` : ''}`);
const bad = res.filter((r) => !r[0]).length;
console.log(bad ? `━━ ${bad} 条没通过` : `━━ 全部 ${res.length} 条通过`);
process.exit(bad ? 1 : 0);

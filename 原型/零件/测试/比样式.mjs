// 收拾样式时证明画面没变：拿这条分支和主线，同样的数据、同一个时刻各开一遍，每个元素算出来的样式逐项比，按钮再比悬停、按下、焦点、禁用四种样子。
// 只在 GitHub 上单叫：python3 工具/云上跑.py 走查比样式（只比几个场面，在机器上加 --段=<场面,场面>）
// 元素按它在网页里的位置对上，不按类名：收拾样式时类名就是要换的。主线自己先开两遍，两遍都不一样的（小人走动、循环的动画）当底噪，不算。
// 有意改了的写进 说好要变的.js，连为什么一起写；别的差别一处都不放过。
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { 开浏览器 } from '../../办公楼/测试/开浏览器.mjs';
import { 分段走 } from '../../办公楼/测试/分段.mjs';
import { 起小服务 } from '../../办公楼/测试/小服务.mjs';
import { 两版, 到头, 样例, 起服务 } from './走查底子.mjs';
import { 差在哪, 收样式 } from './样式差.js';
import { 说好要变的 } from './说好要变的.js';

const 仓库 = fileURLToPath(new URL('../../../', import.meta.url)), 主线 = `${tmpdir()}/比样式-主线-${process.pid}/`;
const git = (...话) => execFileSync('git', 话, { cwd: 仓库, stdio: ['ignore', 'inherit', 'inherit'] });
git('fetch', '-q', '--depth=1', 'origin', 'main');
git('worktree', 'add', '-q', '--detach', 主线, 'FETCH_HEAD');
process.on('exit', () => git('worktree', 'remove', '--force', 主线));

// —— 场面：网页开好以后，把要比的样子摆出来 ——
const 点 = (页, 选) => 页.waitForFunction((选) => { const e = document.querySelector(选); e?.click(); return !!e; }, 选, { timeout: 30000 });
// 露出来就不许再藏：提醒条过几秒自己收，机器慢的时候收样式收到一半，它就没了
const 都露出来 = (页, 选) => 页.evaluate((选) => {
  for (const e of document.querySelectorAll(选)) { e.hidden = false; Object.defineProperty(e, 'hidden', { get: () => false, set() {} }); }
}, 选);
const 不往下演 = () => { // 示例页开着几秒就自己有人干完活、有人来问：几秒以后的事一概不来，三份停在同一步
  const 原 = window.setTimeout;
  window.setTimeout = (做, 多久 = 0, ...参) => (多久 < 5000 ? 原(做, 多久, ...参) : 0);
  window.setInterval = () => 0;
  Object.defineProperty(Object.prototype, 'demo', { get: () => false, set() {} }); // 小人自己的演示（crew.demo）跟着画面走，不靠定时器：从头就开不起来
};
const 会场 = async (p) => { const 框 = await p.waitForSelector('#scene iframe'), 会 = await 框.contentFrame(); await 会.waitForSelector('.side .card'); return 会; };
const 右边装齐 = (p) => p.waitForFunction(() => [...document.querySelectorAll('.page')].every((页) => { // 右边几页在后台一页接一页装，框的高再跟上里面的
  const 框 = 页.querySelector('iframe');
  return 页.matches('.ready') && 框.contentDocument.documentElement.scrollHeight - 框.offsetHeight < 1;
}), null, { timeout: 60000 });
const 楼层 = (大小, 摆) => ({ 大小, 路: `原型/办公楼/office.html#${encodeURIComponent('相册')}`, 摆: async (p, 台) => {
  await p.waitForFunction(() => window.__office?.board.current === '相册' && !!window.__office.crew.lead, null, { timeout: 60000 });
  await 摆(p, 台);
} });
const 办公室 = (大小, 摆, 版 = '标准') => ({ 大小, 路: '', 版, 摆: async (p) => { await 摆(p); await 右边装齐(p); } });
const 示例 = (路, 好了, 摆) => ({ 大小: [1440, 900], 示例: true, 路, 摆: async (p) => {
  await p.waitForFunction(好了, null, { timeout: 60000 });
  await 摆(p);
} });

async function 点组长再来一件(p, 台) {
  await 点(p, '[data-sec="floor"] .row');
  await p.waitForSelector('#bubble .x', { state: 'attached' });
  const 组 = structuredClone(样例.组), 相册 = 组.find((g) => g.名 === '相册');
  相册.在等你.push({ ...相册.在等你[0], 号: '刚冒出来的', 谁: '相册-b2', 问: '刚冒出来的一件', 高危: false });
  台.写({ 组, 时间: 样例.时间 + 1000 });
  await p.waitForSelector('#notice .go', { state: 'attached', timeout: 30000 });
  await 都露出来(p, '#notice, #stateBanner, #stateCard');
}
async function 开回答框(页) { await 页.waitForSelector('.answer-h', { state: 'attached' }); await 都露出来(页, '.answer, .answer [hidden]'); }
// 话筒右头那颗平时藏着，要总控停下来等你、没开着才冒出来
async function 露出话筒那颗(p, 态, 字) {
  await 会场(p);
  await p.evaluate(([态, 字]) => {
    const 筒 = document.querySelector('.mic'), 颗 = 筒.querySelector('.open + .go');
    颗.textContent = 字; 筒.dataset.s = 态;
  }, [态, 字]);
  await 都露出来(p, '.mic .open + .go, .mic .toast');
}
const 场面 = {
  楼层页: 楼层([1440, 900], 点组长再来一件),
  楼层页窄窗: 楼层([390, 844], 点组长再来一件),
  楼层页查看: 楼层([1440, 900], async (p) => { await 点(p, '[data-sec="need"] .go'); await 开回答框(p); }),
  楼层页总计划: 楼层([1440, 900], async (p) => { await 点(p, '.plan-bar'); await p.waitForSelector('.pl-item', { state: 'attached' }); }),
  办公室标准: 办公室([1440, 900], (p) => 露出话筒那颗(p, '等准', '去看')),
  办公室窄窗: 办公室([390, 844], (p) => 露出话筒那颗(p, '没开', '叫它来')),
  办公室看一组: 办公室([1951, 1308], async (p) => { const 会 = await 会场(p); await 点(会, '.side .card[data-id="相册"] .c-open'); await 会.waitForSelector('.pb-need'); }),
  办公室查看: 办公室([1440, 900], async (p) => { const 会 = await 会场(p); await 点(会, '.w-card[data-front] [data-open]'); await 开回答框(会); }),
  办公室极简: 办公室([1440, 900], async (p) => {
    const { 到极简, 河 } = 两版(p);
    await 到极简();
    await 河.locator('.river').evaluate((河) => 河.removeAttribute('data-enter')); // 头一回画的淡入，下一回重画才摘掉：摘没摘看赶不赶巧
  }, '极简'),
  话筒点开: 办公室([1440, 900], async (p) => { await 会场(p); await 点(p, '.mic .open'); await 都露出来(p, '.mic .below'); }),
  示例楼层页: 示例('办公楼/office.html', () => !!window.__office?.crew.lead, async (p) => {
    await 点(p, '[data-sec="floor"] .row');
    await p.evaluate(() => document.body.classList.add('debug-on')); // 气泡底下那排小圆点
    await 点(p, '[data-sec="need"] .go');
    await 都露出来(p, '#ask, #ask .ask-sending, #bubble');
  }),
  示例早会: 示例('零件/进度/M/index.html?embed&bare&nopolish', () => !!window.__m, async (p) => {
    await 点(p, '.w-card[data-front] .w-tx');
    await 都露出来(p, '#ask, #ask .ask-sending');
  }),
};

// —— 开一遍、收一遍 ——
const 态们 = { 悬停: ['hover'], 按下: ['hover', 'active'], 焦点: ['focus', 'focus-visible'] };
const 按钮 = 'button, a, summary, [role="button"]';
const 都收 = async (p, 头, 参) => {
  const 收到 = [];
  for (const 框 of p.frames()) if (框.url().startsWith(头)) 收到.push(await 框.evaluate(收样式, 参)); // 答题那一页没开，框里是浏览器自己的出错页，不比
  return 收到;
};
// 让按钮都装成悬停、按下、焦点的样子再收。来了新数据，那一块会重画，新换上的按钮没人按着：收完核对还是不是原来那几颗，换过就重新认、重新收
async function 装着收(p, c, 头, 们) {
  const 每框 = (做) => Promise.all(p.frames().filter((框) => 框.url().startsWith(头)).map((框) => 框.evaluate(做, 按钮)));
  for (let 回 = 1; ; 回 += 1) {
    await 每框((按钮) => { window.__钮们 = [...document.querySelectorAll(按钮)]; });
    const 点们 = [], 找 = (n) => {
      if (['BUTTON', 'A', 'SUMMARY'].includes(n.nodeName)) 点们.push(n.nodeId);
      for (const x of [...(n.children ?? []), ...(n.contentDocument ? [n.contentDocument] : [])]) 找(x);
    };
    找((await c.send('DOM.getDocument', { depth: -1, pierce: true })).root);
    const 装成 = (们) => Promise.all(点们.map((nodeId) => c.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: 们 }).catch(() => {}))); // 被换掉的装不上
    await 装成(们);
    await 到头(p);
    const 收到 = await 都收(p, 头, { 只看: 按钮 });
    const 没换 = await 每框((按钮) => {
      const 现 = [...document.querySelectorAll(按钮)], 原 = window.__钮们;
      return 现.length === 原?.length && 现.every((x, i) => x === 原[i]);
    });
    await 装成([]);
    if (没换.every(Boolean)) return 收到;
    if (回 === 5) throw new Error('按钮一直在重画，连着五回都没收完整');
  }
}
async function 开一遍(b, 在哪, { 大小: [w, h], 路, 版, 示例, 摆 }) {
  const 台 = 示例 ? await 起小服务({}, `${在哪}原型/`) : await 起服务({}, 在哪), 头 = 示例 ? `${台.根}/` : 台.网址;
  const 间 = await b.newContext({ viewport: { width: w, height: h } });
  try {
    const p = await 间.newPage();
    await p.clock.setFixedTime(样例.时间); // 「几分钟前」长短不一样，会把旁边的挤动
    if (版) await p.addInitScript((版) => { try { localStorage['hioffice.版'] ??= 版; } catch { /* 空白页没有它 */ } }, 版);
    if (示例) await p.addInitScript(不往下演);
    await p.goto(头 + 路);
    await 摆(p, 台);
    await p.evaluate(() => document.fonts.ready.then(() => {}));
    // 有两样不是网页动画，「到头」看不见，得自己等：「在等你」那一叠，进来、离开的那张过零点几秒才摘掉记号；
    // 楼层页点了人，镜头要飞过去，还没飞近时小人头顶的名字都收着
    const 站稳了 = () => !document.querySelector('.w-card:is(.in, .out)') && !window.__office?.flying;
    for (const 框 of p.frames()) if (框.url().startsWith(头)) await 框.waitForFunction(站稳了);
    await 到头(p);
    const 收 = { 平时: await 都收(p, 头, {}) }, c = await 间.newCDPSession(p);
    await c.send('DOM.enable'); await c.send('CSS.enable');
    for (const [态, 们] of Object.entries(态们)) 收[态] = await 装着收(p, c, 头, 们);
    收.禁用 = await 都收(p, 头, { 只看: 按钮, 禁用: true });
    return 收;
  } finally { await 间.close(); (台.收 ?? 台.关)(); }
}

const b = await 开浏览器();
// 先查这把尺子自己准不准：两张只差几处的小网页，差的要一处不多、一处不少地报出来。它漏报的话，下面全绿也不作数
async function 量得出差别({ check }) {
  const 间 = await b.newContext(), p = await 间.newPage();
  let 几回 = 0;
  const 量 = async (名, 样 = '', 多 = '') => {
    await p.setContent(`<style>i { display: block; height: 10px; color: red; border: 1px solid; } i::after { content: "尾"; } ${样}
      @keyframes 闪 { to { opacity: 0; } } u { position: absolute; animation: 闪 1s infinite; } s { position: absolute; transition: opacity 9s; }</style>
      <u style="transform: translateX(${几回 += 1}px)">一直闪、脚本挪着走的</u><u style="left: ${几回}px">也是</u><s>慢慢变淡的</s><i class="${名}">甲</i><i>乙</i><i>丙</i>${多}`);
    await p.locator('s').evaluate((s) => { s.getBoundingClientRect(); getComputedStyle(s).opacity; s.style.opacity = 0.2; });
    await p.waitForTimeout(37 * 几回); // 每回闪到、淡到的地方都不一样
    return [await p.evaluate(收样式, {})];
  };
  const 原 = await 量('旧名'), 底 = await 量('旧名', 'i:last-of-type { opacity: 0.4; }'); // 主线自己两遍就不一样的那处
  const 改 = await 量('新名', `i::after { padding-left: 4px; } i:first-of-type { color: blue; } i:last-of-type { opacity: 0.7; }
    i:nth-of-type(2) { text-align: right; }`, '<b></b>');
  const 报 = ({ 差 }) => 差.map((x) => `${x.谁} ${x.哪样} ${x.几处}`).sort().join('｜'), 同 = 差在哪(原, await 量('旧名'), await 量('旧名'));
  check(!同.差.length && !同.底噪, '没改过的开三遍，一处都不报，连底噪都没有：循环动画、变到一半的和脚本挪的不算', `${报(同)} 底噪 ${同.底噪}`);
  const 头一个 = 'i.新名（原来 i.旧名）', 它的尾 = 'i.新名::after（原来 i.旧名::after）';
  const 应该 = ['b 有没有 1', `${头一个} color 1`, `${它的尾} color 1`, `${它的尾} padding-left 1`, 'i::after padding-left 2',
    'i text-align 1', 'i::after text-align 1', 'i 字在哪 1'].sort().join('｜');
  check(报(差在哪(原, 底, 改)) === 应该, '改了颜色、假元素，字挪了，多了一个：都报；边线跟着字变色、主线自己就在变的：不报', 报(差在哪(原, 底, 改)));
  await 间.close();
}
const 用上了 = new Set();
const 比一场 = (名, 场) => async ({ check, 说 }) => {
  const [甲, 乙, 新] = await Promise.all([主线, 主线, 仓库].map((在哪) => 开一遍(b, 在哪, 场)));
  for (const 态 of Object.keys(新)) {
    const { 差, 比了, 底噪 } = 差在哪(甲[态], 乙[态], 新[态]), 有意 = new Map(), 没说过 = [];
    for (const x of 差) {
      const 这处 = { 谁: x.谁, 哪样: x.哪样, 变: `${x.原} → ${x.新}`, 态, 场: 名 };
      const 条 = 说好要变的.find((y) => Object.entries(这处).every(([项, 是]) => !y[项] || y[项].test(是)));
      if (条) { 用上了.add(条); 有意.set(条, (有意.get(条) ?? 0) + x.几处); } else 没说过.push(x);
    }
    check(比了 > 0 && !没说过.length, `${态}：没说过的差别一处都没有`, `比了 ${比了} 个元素，底噪 ${底噪} 项`);
    for (const x of 没说过) 说(`    ${x.谁}  ${x.哪样}：${x.原} → ${x.新}${x.几处 > 1 ? `（${x.几处} 处）` : ''}  「${x.字}」`);
    for (const [条, 几处] of 有意) 说(`    有意的 ${几处} 处：${条.为什么}`);
  }
};
const 比完 = Object.fromEntries(Object.keys(场面).map((名) => [名, Promise.withResolvers()]));
await 分段走({
  量得出差别,
  ...Object.fromEntries(Object.entries(场面).map(([名, 场]) => [名, (t) => 比一场(名, 场)(t).finally(比完[名].resolve)])),
  // 合进主线以后，名单里的一处都对不上了。留着不删，下回真有毛病会被它放过去
  名单里没有用不上的: async ({ check }) => {
    await Promise.all(Object.values(比完).map((x) => x.promise));
    const 剩 = 说好要变的.filter((条) => !用上了.has(条)).map((条) => 条.为什么);
    check(!剩.length, '说好要变的.js 里每一条都用上了，用不上的删掉', 剩.join('；'));
  },
}, { 同时: 3 });

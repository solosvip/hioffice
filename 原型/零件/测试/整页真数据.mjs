// 「我的办公室」外层接真数据（工单 32）：五张标签上的件数和那两句，要和点进去看到的一样；断开了、没读到就照实说。两段：
//   规则：推来一份快照，标签该写什么、什么时候不用重写——node 原型/零件/测试/整页真数据.mjs --只规则（只用 node，几秒）
//   走查：起一个样例模式的看板服务，开浏览器真的翻一遍（要先装浏览器控制工具，见 README）
import { 走几段, 样例, 添一件做好的, 里面, 场框 } from './走查底子.mjs';

const 现在 = 样例.时间, 分 = 6e4, 时 = 60 * 分;
// 「定时」那张标签只说任务（总控定的），样例里都是脚本：照「备份照片」的钟点补一件任务
const 带任务 = (态 = '好') => ({ ...样例.定时, 们: [...样例.定时.们, { ...样例.定时.们.find((x) => x.名 === '备份照片'), 号: 'boss', 名: '写日报', 态,
  自家: { 说过: '每天写日报', 说于: 现在, 后来: null, 夹: '/x', 单错: '', 回们: [] } }] });
let 没过 = 0, 共 = 0;
const 对 = (ok, what, got = '') => { 共++; if (!ok) 没过++; console.log(`${ok ? '✓' : '✗ 没过'} ${what}${got ? `  · ${got}` : ''}`); };

// —— 规则 ——
// 替身只有四样，都是外面的东西：推送、取日记、钟、别的页面发来的话。算法全用真的
const 听 = {}, 源们 = [], 出错 = [];
let 钟 = 现在, 日记 = 样例.日记, 取了 = 0, 取不到 = false, 再取 = null, 每分 = null;
const 真的 = { fetch, setInterval, setTimeout }, 真钟 = Date.now;
const 替身 = {
  __真数据: { 答题: 0 },
  EventSource: class { constructor() { this.on = {}; 源们.push(this); } addEventListener(名, f) { this.on[名] = f; } },
  fetch: async () => { 取了++; if (取不到) throw new Error('没通'); return { ok: true, json: async () => structuredClone(日记) }; },
  addEventListener: (名, f) => { 听[名] = f; },
  location: { origin: 'http://看板' },
  reportError: (e) => 出错.push(e.message),
  setInterval: (f) => { 每分 = f; return 0; },
  setTimeout: (f, 等) => (等 === 3000 ? (再取 = f) : 真的.setTimeout(f, 等)), // 3000：没取到，过三秒再取。不真的等
};
Object.assign(globalThis, 替身);
Date.now = () => 钟;
const { 跟着料 } = await import('../../我的办公室/料.js');
const { 算要紧 } = await import('../../我的办公室/算要紧.js');
const { 订日记 } = await import('../动态日记/D/真数据.js');

const 收到 = [];
跟着料((料们) => 收到.push(算要紧(料们)));
const 眼下 = (号) => { const x = 收到.at(-1)[号]; return [x.句, x.补, x.数, x.色].join('｜'); };
const 歇 = () => new Promise((好) => setTimeout(好, 5));
const { 日记: _, ...头一份 } = { ...样例, 日记印: 样例.日记.印, 定时: 带任务() };
let 上份 = 头一份;
const 推 = async (改 = {}) => { 上份 = { ...上份, ...改 }; 源们[0].on['快照']({ data: JSON.stringify(上份) }); await 歇(); };
const 改等你 = (做) => ({ 组: 上份.组.map((g) => ({ ...g, 在等你: 做(g.在等你) })) });
const 说一声 = (件, origin = 'http://看板') => 听.message?.({ origin, data: { 早会: '答掉', 件 } });

对(收到.length === 1 && Object.values(收到[0]).every((x) => x.句 === '还没读到' && !x.色), '一上来快照还没到：五张都写「还没读到」，不拿示例顶', 收到.length ? 眼下('早会') : '没叫');
await 推();
对(眼下('早会') === '4 件在等你｜｜4｜waiting', '第一份快照到了：几件在等你', 眼下('早会'));
对(眼下('动态').startsWith('今天做完 ') && 取了 === 1, '日记取一次，动态也有了', `${眼下('动态')}；取了 ${取了} 次`);

let 次 = 收到.length;
await 推({ 组: 上份.组.map((g) => ({ ...g, 现在做: '换了句话' })), 时间: 现在 + 1000 });
对(收到.length === 次 && 取了 === 1, '快照变了，标签上写的没变：不往外给，也不重取日记', `叫了 ${收到.length - 次} 次`);
钟 += 分; 每分?.();
对(收到.length === 次, '过了一分钟，写的没变：也不往外给');

const 头 = 上份.组.flatMap((g) => g.在等你)[0], 件 = `${头.号}:${头.版本}`;
说一声(件, 'http://别家');
对(眼下('早会').startsWith('4 件'), '别家网页说的不算');
说一声(件);
对(眼下('早会') === '3 件在等你｜｜3｜waiting', '刚答掉一件：快照还没跟上，标签当场就减', 眼下('早会'));
await 推({ 时间: 现在 + 2000 });
对(眼下('早会').startsWith('3 件'), '还带着那件的快照又来一份：不会又冒回去', 眼下('早会'));
await 推(改等你((们) => 们.filter((w) => w.号 !== 头.号)));
对(眼下('早会').startsWith('3 件'), '快照跟上了：还是 3', 眼下('早会'));
await 推(改等你((们) => (们.length && !们.some((w) => w.号 === 头.号) && 们 === 上份.组.find((g) => g.在等你.length).在等你 ? [{ ...头, 版本: 头.版本 + 1 }, ...们] : 们)));
对(眼下('早会').startsWith('4 件'), '同一件又来问一遍：算新的', 眼下('早会'));

日记 = { ...日记, 印: '新的', 件: [] }; await 推({ 日记印: '新的' });
对(取了 === 2, '日记印变了才再取一次', `取了 ${取了} 次`);
const 那一页 = [], 退 = 订日记((x) => 那一页.push(x.印));
对(那一页.join() === '新的' && 取了 === 2, '「动态」那一页来要日记：手上有就马上给，不另取', `给了 ${那一页.length} 次，取了 ${取了} 次`);
取不到 = true; 日记 = { ...日记, 印: '更新的' }; await 推({ 日记印: '更新的' });
对(那一页.length === 1 && 再取 && !出错.length, '这一回没取到：手上的先留着，过三秒再取');
取不到 = false; 再取?.(); await 歇();
对(那一页.join() === '新的,更新的', '再取到了：里外都换成新的', 那一页.join());
退(); 日记 = { ...日记, 印: '又新的' }; 推({ 日记印: '又新的' }); await 推({ 时间: 现在 + 3000 }); // 正取着又来一份快照：不重复取
对(那一页.length === 2 && 取了 === 5, '那一页拿掉以后不再给它，外面照样跟着', `给了 ${那一页.length} 次，取了 ${取了} 次`);
const 下一班 = 上份.定时.们.filter((x) => x.自家 && x.类 === '定点' && x.下).sort((a, b) => a.下 - b.下)[0], 前 = 眼下('定时');
次 = 收到.length; 钟 = 下一班.下 - 时; 每分?.();
对(收到.length === 次 + 1 && 前.includes('下一班明天 3:00') && 眼下('定时').includes('下一班 3:00'), '没有新快照，时间走到了那天：「明天」自己去掉', 眼下('定时'));
钟 = 现在;

次 = 出错.length;
await 推({ 额度: [null] });
对(眼下('用量').startsWith('还没读到') && 眼下('早会').startsWith('4 件') && 出错.length > 次, '一块的料坏了：报出来，另外四张照写', 眼下('用量'));
await 推({ 额度: 样例.额度 });

源们[0].onerror(); await 歇();
const 断前 = ['动态', '用量', '出问题', '定时'].every((号) => /^和看板断开了｜断开前：/.test(眼下(号)));
对(眼下('早会') === '和看板断开了｜｜0｜' && 断前, '断开了：五张都先说断了，早会不留旧的件数', ['早会', '出问题'].map(眼下).join('；'));
await 推({ 连上: false });
对(眼下('早会') === '连不上问答台｜｜0｜' && 眼下('定时') === 前, '连不上问答台：早会照实说，跟问答台不相干的照常', ['早会', '定时'].map(眼下).join('；'));
对(源们.length === 1, '从头到尾只开一条推送');

for (const 名 in 替身) delete globalThis[名];
Object.assign(globalThis, 真的); Date.now = 真钟;
if (没过 || process.argv.includes('--只规则')) { console.log(没过 ? `\n${没过} 条没过` : `\n全部 ${共} 条通过`); process.exit(没过 ? 1 : 0); }

// —— 走查 ——
// 答题面板要连问答台，样例模式里没有：换成只会说「这件交了」的替身，后面早会怎么藏、怎么往外说，都走真的
const 答题替身 = `export function setupAnswer({ onSent }) {
  window.__交了 = onSent;
  return { current: null, open() {}, close() {}, place() {} };
}`;
// 打开之前：钟停在样例的那一刻，换上替身，数着要过几回推送、几回日记
async function 先(p) {
  const 要过 = { 推送: 0, 日记: 0 };
  await p.clock.setFixedTime(现在 + 分);
  await p.route((u) => decodeURIComponent(u.pathname).endsWith('/office/answer.js'), (r) => r.fulfill({ contentType: 'text/javascript', body: 答题替身 }));
  p.on('request', (r) => { const 路 = new URL(r.url()).pathname; if (路 === '/api/events') 要过.推送++; if (路 === '/api/diary') 要过.日记++; });
  return { 要过 };
}
const 印 = ({ 句, 补, 数, 色 }) => [句, 补, 数, 色].join('｜');
// 这一页上要看的几样，都是照实读出来的
const 手 = (p) => ({
  等你的数: p.frameLocator(场框).locator('.k[data-k="need"] b'),
  标签: (号) => p.locator(`#tab-${号}`).evaluate((t) => {
    const 点 = t.querySelector('.n'), 小 = t.querySelector('small'), 亮 = 点.hasAttribute('data-on'); // 没亮着的，里面是正在淡掉的旧数
    return { 句: t.querySelector('strong').textContent, 补: 小.hidden ? '' : 小.textContent, 数: 亮 ? 点.textContent : '', 色: 亮 ? 点.dataset.s : '' };
  }),
  有: async (号, 选) => (await 里面(p, 号).locator(选).count()) > 0,
  等标签: (号, 句) => p.locator(`#tab-${号} strong`, { hasText: 句 }).waitFor({ state: 'attached', timeout: 30000 }),
  翻: async (号, 选) => { await p.click(`#tab-${号}`); await 里面(p, 号).locator(选).first().waitFor({ timeout: 30000 }); },
  字们: (号, 选) => 里面(p, 号).locator(选).allTextContents(),
});
// 翻到每一页，拿页里写的和标签对：标签上写的数不另算一遍，从页里读。动态在左边铺着，点它就是换到极简，所以放最后看
async function 对一遍(何时, { p, 到极简, check }) {
  const { 等你的数, 标签, 有, 翻, 字们 } = 手(p);
  const 几件 = await 等你的数.textContent(), 签 = await 标签('早会');
  check(签.数 === 几件 && 签.句 === `${几件} 件在等你`, `${何时}｜在等你：和左边会场的侧栏是同一个数`, 印(签));
  await 翻('用量', '.sum');
  const 总 = (await 字们('用量', '.sum'))[0], 量 = await 标签('用量');
  const 哪家 = (态们) => 有('用量', 态们.map((x) => `.four > li[data-s="${x}"]`).join()); // 页里有没有哪家是这几种
  const 量色 = await 哪家(['out', 'low', 'wait', 'over']) ? 'error' : await 哪家(['spare']) ? 'waiting' : '';
  check([量.句, 量.补].filter(Boolean).join('；') === 总 && 量.色 === 量色, `${何时}｜用量：和顶上那句一字不差，颜色也一样`, `${印(量)}  页里 ${总} ${量色}`);
  await 翻('出问题', '.rows .row');
  const 行 = await 里面(p, '出问题').locator('.rows .row').count(), 坏 = await 标签('出问题');
  const 坏色 = await 有('出问题', '.row[data-s="bad"]') ? 'error' : 'waiting';
  check(坏.数 === String(行) && 坏.句 === `${行} 样要管` && 坏.色 === 坏色, `${何时}｜出问题：和页里的行数一样；页里有红的，角标才红`, `${印(坏)}  页里 ${坏色}`);
  await 翻('定时', '.sum');
  const 没成 = (await 字们('定时', '.sum b'))[0] ?? '', 班 = await 标签('定时');
  check(!!没成 && 班.色 === 'error' && 班.句 === '1 样上回没成' && 没成.startsWith(班.补.split('，')[0]), `${何时}｜定时：没成的是同一样`, `${印(班)}  页里 ${没成}`);
  const 动 = await 标签('动态');
  await p.click('#tab-动态');
  await 到极简();
  const 顶 = (await 字们('动态', '.nums li')).map((x) => x.replace(/\s/g, ''));
  check(顶.length === 1 && 动.句 === `今天做完 ${parseInt(顶[0], 10)} 件`, `${何时}｜动态：和左边长河顶上那个数对得上`, `${印(动)}  长河 ${顶.join(' ')}`);
}
// 快照、日记都到了：标签写上了，会场那边的侧栏也有数了
const 都到了 = (p) => {
  const { 等标签, 等你的数 } = 手(p);
  return Promise.all([等标签('早会', '件在等你'), 等标签('动态', '今天做完'), 等你的数.filter({ hasText: /\d/ }).waitFor({ timeout: 30000 })]);
};
const 头一组 = 样例.组.find((g) => g.在等你.length), 新件 = { ...头一组.在等你[0], 号: '20261221-000000-zzzz', 问: '刚问的' };
const 多一件 = { 组: 样例.组.map((g) => (g === 头一组 ? { ...g, 在等你: [新件, ...g.在等你] } : g)) };

await 走几段({
  刚打开: async (场) => {
    const { p, 要过, 拨, 到标准, 写, check } = 场;
    await 都到了(p);
    await 对一遍('刚打开', 场);
    写({ 总控: { 态: '没开', 等什么: '', 可看: false, 件们: [] } });
    await p.locator('.mic[data-s="没开"]').waitFor({ timeout: 30000 });
    const 筒上 = await p.locator('.mic').evaluate((m) => [...m.querySelectorAll('.open b, .act, .turn')].map((x) => x.textContent).join('｜'));
    check(筒上 === '总控没开着｜叫它来', '话筒接的是真总控，不是只会背台词的那个：没开着就照实说，给「叫它来」', 筒上);
    await 拨('标准'); await 到标准();
    check(要过.推送 === 1 && 要过.日记 === 1, '五块都看过、两版来回换过：整页一条推送，日记只取一次', JSON.stringify(要过));
  },

  // 数据变了：标签和页里一起变，日记也只多取一次
  数据变了: async (场) => {
    const { p, 写, 要过, check } = 场, { 等标签 } = 手(p);
    await 都到了(p);
    写({ ...多一件, 定时: 带任务('没跑成'), 日记: 添一件做好的('没开进度的', 现在 - 2 * 分), 出问题: { ...样例.出问题, 毛病: 样例.出问题.毛病.slice(0, 1) } });
    await Promise.all([等标签('早会', '5 件'), 等标签('动态', '今天做完 1 件'), 等标签('出问题', '1 样')]);
    await 对一遍('数据变了', 场);
    check(要过.推送 === 1 && 要过.日记 === 2, '日记印变了：里外合着只多取一次', JSON.stringify(要过));
  },

  // 在早会里答掉一件：快照没动，标签当场就减
  答掉一件: [{ 头一份: 多一件 }, async ({ p, 会, check }) => {
    const { 等你的数, 标签, 等标签 } = 手(p);
    await 等标签('早会', '5 件');
    await 会.locator('body').evaluate(async (_, no) => {
      while (!window.__交了) await new Promise((好) => setTimeout(好, 20)); // 会场搭好了才接上答题那一页
      window.__交了(no);
    }, 新件.号);
    await 等标签('早会', '4 件');
    const 里外 = [(await 标签('早会')).数, await 等你的数.textContent()].join();
    check(里外 === '4,4', '刚答掉一件：快照还没跟上，标签和会场一起减到 4', 里外);
  }],

  // 头一组的事都答完了，它那张卡从「在等你」挪到「在岗」，再挪回来
  卡片换栏: async ({ p, 会, 写, check }) => {
    const { 等你的数 } = 手(p), 几件 = 样例.组.flatMap((g) => g.在等你).length;
    const 等到 = (数) => 等你的数.filter({ hasText: new RegExp(`^${数}$`) }).waitFor({ timeout: 30000 });
    await 等到(几件);
    await 会.locator('body').evaluate(() => {
      const 真的 = Element.prototype.animate;
      window.__滑了 = 0;
      Element.prototype.animate = function 数着(...参) { if (this.matches('.card')) window.__滑了++; return 真的.apply(this, 参); };
    });
    const 滑了 = () => 会.locator('body').evaluate(() => { const 几张 = window.__滑了; window.__滑了 = 0; return 几张; });
    写({ 组: 样例.组.map((g) => (g === 头一组 ? { ...g, 在等你: [] } : g)) });
    await 等到(几件 - 头一组.在等你.length);
    const 平常 = await 滑了();
    await p.emulateMedia({ reducedMotion: 'reduce' });
    写({ 组: 样例.组 });
    await 等到(几件);
    const 少动画 = await 滑了();
    check(平常 > 0 && 少动画 === 0, '侧栏的卡片换栏时滑过去；系统设了「减弱动态效果」就直接到位', `平常滑了 ${平常} 张，减弱以后 ${少动画} 张`);
  },

  // 问不到的时候照实说
  问不到: async ({ p, 写, check }) => {
    const { 标签, 等标签 } = 手(p);
    await 都到了(p);
    写({ 额度: null, 定时: null, 出问题: null });
    await Promise.all([等标签('用量', '还没读到额度'), 等标签('定时', '还没读到'), 等标签('出问题', '还没查全')]);
    const 空着 = await Promise.all(['用量', '定时', '出问题'].map(标签));
    check(空着.every((x) => !x.数 && !/都好着|都够用|没有定时任务/.test(x.句)), '没读到、没查完：照实说，不写「都好着」「都够用」', 空着.map(印).join('；'));
  },

  断开了: async ({ p, 断开, check }) => {
    const { 等你的数, 标签, 等标签 } = 手(p);
    await 都到了(p);
    // 右边三页在后台一页接一页装：都装好了再断，断开以后才有得比；装到一半就断，那一页连自己的样式都读不到
    await p.waitForFunction(() => document.querySelectorAll('.page').length === document.querySelectorAll('.page.ready').length, null, { timeout: 30000 });
    await 里面(p, '出问题').locator('.rows .row').first().waitFor({ state: 'attached', timeout: 30000 });
    断开();
    await Promise.all(['早会', '动态', '用量', '出问题', '定时'].map((号) => 等标签(号, '和看板断开了')));
    const [早, 坏] = await Promise.all(['早会', '出问题'].map(标签));
    check(!早.数 && (await 等你的数.textContent()) === '—', '和看板断开了：早会的件数里外都不留旧的', 印(早));
    check(坏.补.startsWith('断开前：') && 坏.数 === String(await 里面(p, '出问题').locator('.rows .row').count()), '另外几张先说断了，再说断开前，和页里还摆着的一样', 印(坏));
  },
}, { 先, 同时: 6, 头一份: { 定时: 带任务('没跑成') } });

// 「我的办公室」外层接真数据（工单 32）：五张标签上的件数和那两句，要和点进去看到的一样；断开了、没读到就照实说。两段：
//   规则：推来一份快照，标签该写什么、什么时候不用重写——node 原型/零件/测试/整页真数据.mjs --只规则（只用 node，几秒）
//   走查：起一个样例模式的看板服务，开浏览器真的翻一遍（要先装浏览器控制工具，见 README）
import { 开场, 样例, 里面, 框在, 场框, 河框, 停稳 } from './走查底子.mjs';

const 现在 = 样例.时间, 分 = 6e4, 时 = 60 * 分;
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
const { 日记: _, ...头一份 } = { ...样例, 日记印: 样例.日记.印 };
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
const 下一班 = 上份.定时.们.filter((x) => x.类 === '定点' && x.下).sort((a, b) => a.下 - b.下)[0], 前 = 眼下('定时');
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
const { b, 网址, 写, check, 断开, 收拾, 结账 } = await 开场({});
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } }), 错 = [], 要过 = { 推送: 0, 日记: 0 };
  await p.clock.setFixedTime(现在 + 分); // 样例是那一刻的，钟也停在那一刻
  await p.route((u) => decodeURIComponent(u.pathname).endsWith('/office/answer.js'), (r) => r.fulfill({ contentType: 'text/javascript', body: 答题替身 }));
  p.on('request', (r) => { const 路 = new URL(r.url()).pathname; if (路 === '/api/events') 要过.推送++; if (路 === '/api/diary') 要过.日记++; });
  p.on('pageerror', (e) => 错.push(e.message));
  await p.goto(网址);

  const 会 = p.frameLocator(场框), 等你的数 = 会.locator('.k[data-k="need"] b');
  const 标签 = (号) => p.locator(`#tab-${号}`).evaluate((t) => {
    const 点 = t.querySelector('.n'), 小 = t.querySelector('small'), 亮 = 点.hasAttribute('data-on'); // 没亮着的，里面是正在淡掉的旧数
    return { 句: t.querySelector('strong').textContent, 补: 小.hidden ? '' : 小.textContent, 数: 亮 ? 点.textContent : '', 色: 亮 ? 点.dataset.s : '' };
  });
  const 印 = ({ 句, 补, 数, 色 }) => [句, 补, 数, 色].join('｜');
  const 有 = async (号, 选) => (await 里面(p, 号).locator(选).count()) > 0;
  const 等标签 = (号, 句) => p.locator(`#tab-${号} strong`, { hasText: 句 }).waitFor({ state: 'attached', timeout: 30000 });
  const 翻 = async (号, 选, 话) => { await p.click(`#tab-${号}`); await 里面(p, 号).locator(选, 话 ? { hasText: 话 } : {}).first().waitFor({ timeout: 30000 }); };
  const 字们 = (号, 选) => 里面(p, 号).locator(选).allTextContents();

  await 等标签('早会', '件在等你'); await 等标签('动态', '今天做完');
  // 动态在左边铺着（点它就是换到极简），看完拨回来接着看右边三页
  const 到极简 = async () => { await p.click('#tab-动态'); await 里面(p, '动态').locator('.nums li').first().waitFor({ timeout: 30000 }); };
  const 回标准 = async () => {
    await p.click('#mode [data-mode="标准"]');
    await 会.locator('#people canvas').first().waitFor({ timeout: 30000 }); await 会.locator(河框).waitFor({ state: 'detached', timeout: 30000 });
  };
  // 翻到每一页，拿页里写的和标签对：标签上写的数不另算一遍，从页里读
  async function 对一遍(何时) {
    const 几件 = await 等你的数.textContent(), 签 = await 标签('早会');
    check(签.数 === 几件 && 签.句 === `${几件} 件在等你`, `${何时}｜在等你：和左边会场的侧栏是同一个数`, 印(签));
    const 动 = await 标签('动态');
    await 到极简();
    const 顶 = (await 字们('动态', '.nums li')).map((x) => x.replace(/\s/g, ''));
    check(顶.length === 1 && 动.句 === `今天做完 ${parseInt(顶[0], 10)} 件`, `${何时}｜动态：和左边长河顶上那个数对得上`, `${印(动)}  长河 ${顶.join(' ')}`);
    await 回标准();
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
  }
  await 对一遍('刚打开');
  // 三页都站在侧栏那块玻璃上：内容多高就多高，长出来的在玻璃里面滚，白卡离玻璃边都是 16
  for (const 号 of ['用量', '出问题', '定时']) {
    await 翻(号, '.card'); await 停稳(p);
    const 离 = await 框在(p, 号).evaluate((框) => {
      const 外 = 框.getBoundingClientRect(), 叶 = document.getElementById('leaf').getBoundingClientRect(), 比 = 外.width / 框.offsetWidth;
      const 卡们 = [...框.contentDocument.querySelectorAll('.card')].map((e) => e.getBoundingClientRect());
      const 左 = 外.left + Math.min(...卡们.map((r) => r.left)) * 比, 右 = 外.left + Math.max(...卡们.map((r) => r.right)) * 比;
      return [左 - 叶.left, 叶.right - 右].map((x) => Math.round(x * 10) / 10);
    });
    check(离.every((x) => Math.abs(x - 16) <= 0.5), `${号}：白卡离玻璃左右都是 16，和「进行中」的卡片对齐`, 离.join());
  }
  check(await p.locator('.mic').count() === 0, '总控还没接上：真数据的页面上不放只会背台词的话筒');
  check(要过.推送 === 1 && 要过.日记 === 1, '五块都看过、两版来回换过：整页一条推送，日记只取一次', JSON.stringify(要过));

  // 数据变了：标签和页里一起变，日记也只多取一次
  const 头一组 = 样例.组.find((g) => g.在等你.length), 新件 = { ...头一组.在等你[0], 号: '20261221-000000-zzzz', 问: '刚问的' };
  const 一件 = { ...样例.日记.件[0], 号: '刚做完的', 项目: '没开进度的', 问于: 现在 - 9 * 分, 答于: 现在 - 5 * 分, 做完于: 现在 - 2 * 分, 答: '选了甲', 话: '做好了' };
  写({ 组: 样例.组.map((g) => (g === 头一组 ? { ...g, 在等你: [新件, ...g.在等你] } : g)), 日记: { ...样例.日记, 印: '变了', 件: [一件, ...样例.日记.件] },
    出问题: { ...样例.出问题, 毛病: 样例.出问题.毛病.slice(0, 1) } });
  await Promise.all([等标签('早会', '5 件'), 等标签('动态', '今天做完 1 件'), 等标签('出问题', '1 样')]);
  await 对一遍('数据变了');
  check(要过.推送 === 1 && 要过.日记 === 2, '日记印变了：里外合着只多取一次', JSON.stringify(要过));

  // 在早会里答掉一件：快照没动，标签当场就减
  await 会.locator('body').evaluate((_, no) => window.__交了(no), 新件.号);
  await 等标签('早会', '4 件');
  const 里外 = [(await 标签('早会')).数, await 等你的数.textContent()].join();
  check(里外 === '4,4', '刚答掉一件：快照还没跟上，标签和会场一起减到 4', 里外);

  // 窗口拉窄：外面和早会自己是同一种排法。1000～1047 宽时出过岔子——标签到了底下，早会却还是左右排
  await p.click('#tab-早会');
  for (const [宽, 高, 该] of [[1020, 1250, 'wide,lr'], [980, 1250, 'tall,tb'], [960, 640, 'wide,lr'], [1440, 900, 'wide,lr']]) {
    await p.setViewportSize({ width: 宽, height: 高 }); await 停稳(p);
    const 排 = [await p.evaluate(() => document.documentElement.dataset.form), await 会.locator('#board').getAttribute('data-layout')].join();
    check(排 === 该, `${宽}×${高}：标签和早会是同一种排法`, 排);
  }

  // 翻一页，会场不让位：画布一次都不重画大小（应用里换一次画布大小要卡一下）
  const 画布 = 会.locator('#people canvas').first(), 多出 = () => 画布.evaluate((c) => c.clientWidth - c.parentElement.clientWidth);
  await 停稳(p);
  for (let 回 = 0; 回 < 40 && await 多出(); 回++) await p.waitForTimeout(250); // 刚变过窗口大小，画布过半秒才收到正好
  await 画布.evaluate((c) => {
    window.__换 = 0;
    new MutationObserver(() => window.__换++).observe(c, { attributes: true, attributeFilter: ['width', 'height'] });
  });
  await p.click('#tab-用量'); await 停稳(p); await p.waitForTimeout(700);
  const 布 = { 换了: await 画布.evaluate(() => window.__换), 多出: await 多出() };
  check(!布.换了 && !布.多出, '翻一页，会场的画布一次都不换大小，正好和会场一样宽', JSON.stringify(布));

  // 翻着别的页，点会场里的小人：翻回「进行中」，看的就是他那一组
  const 他 = await 会.locator('body').evaluate(() => {
    const { meeting } = window.__m, 组 = meeting.seats.at(-1).g.id, { x, y } = meeting.where(组);
    return { 组, 在: [x, y] };
  });
  const 框角 = await p.locator(场框).boundingBox();
  await p.mouse.click(框角.x + 他.在[0], 框角.y + 他.在[1]);
  await p.locator('#tab-早会[aria-selected="true"]').waitFor({ timeout: 10000 }).catch(() => {});
  const 看着 = [await p.locator('.tab[aria-selected="true"]').getAttribute('id'), await 会.locator('body').evaluate(() => window.__m.meeting.speaker)].join();
  check(看着 === `tab-早会,${他.组}`, '翻着「用量」点会场里的小人：翻回来，看的就是他那一组', 看着);
  await 会.locator('body').press('Escape'); await 等你的数.waitFor(); // 退回总览

  // 问不到的时候照实说
  写({ 额度: null, 定时: null, 出问题: null });
  await Promise.all([等标签('用量', '还没读到额度'), 等标签('定时', '还没读到'), 等标签('出问题', '还没查全')]);
  const 空着 = await Promise.all(['用量', '定时', '出问题'].map(标签));
  check(空着.every((x) => !x.数 && !/都好着|都够用|没有定时任务/.test(x.句)), '没读到、没查完：照实说，不写「都好着」「都够用」', 空着.map(印).join('；'));

  写({}); await 等标签('用量', '用');
  断开();
  await Promise.all(['早会', '动态', '用量', '出问题', '定时'].map((号) => 等标签(号, '和看板断开了')));
  const 断了的 = Object.fromEntries(await Promise.all(['早会', '出问题'].map(async (号) => [号, await 标签(号)])));
  check(!断了的.早会.数 && (await 等你的数.textContent()) === '—', '和看板断开了：早会的件数里外都不留旧的', 印(断了的.早会));
  check(断了的.出问题.补.startsWith('断开前：') && 断了的.出问题.数 === String(await 里面(p, '出问题').locator('.rows .row').count()), '另外几张先说断了，再说断开前，和页里还摆着的一样', 印(断了的.出问题));
  check(!错.length, '全程没有报错', 错.join('；'));
} finally { await 收拾(); }
结账();

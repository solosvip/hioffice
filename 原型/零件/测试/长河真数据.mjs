// 「长河」接真数据（工单 25）。两段：
//   规则：看板的日记和快照怎么变成画图的料——node 原型/零件/测试/长河真数据.mjs --只规则（工具/跑检查.sh 的「长河」也跑它）
//   走查：开浏览器把「我的办公室」换到极简，左边铺着的就是它，真的点一遍（要先装浏览器控制工具，见 README）；带 --拍 <夹> 存图
import { 真料 } from '../动态日记/D/真料.js';
import { 近一天, 最近做成, 那天做完 } from '../动态日记/D/数.js';
import { 路线图 } from '../动态日记/D/路线.js';
import { 零点 } from '../共用/写法.js';
import { 走查, 样例 } from './走查底子.mjs';

const res = [], check = (ok, what, got = '') => { res.push(ok); console.log(`${ok ? '✓' : '✗'} ${what}${got ? `  · ${got}` : ''}`); };
const 分 = 6e4, 时 = 36e5, 日 = 864e5, 现在 = 样例.时间, { 日记, ...快照 } = 样例;

// —— 规则 ——
const 件 = (号, 问于, 答于, 做完于, 改) => ({ 号, 项目: '相册', 名: '相册-a1', 问: '问', 答: 答于 && '选了甲', 话: 做完于 && '好了', 问于, 答于, 做完于, ...改 });
const 做 = (件们, 改快照 = {}, 改日记 = {}) => 真料({ ...日记, 件: 件们, 进度: {}, ...改日记 }, { ...快照, ...改快照 }, 现在);
const 哪些 = (料, i) => 料.天们[i].件.map((x) => x.号).join();
let 料 = 做([件('隔夜', 现在 - 日, 现在 - 5 * 分, 现在 - 分), 件('老没答', 现在 - 3 * 日, null, null), 件('老没写结果', 现在 - 2 * 日, 现在 - 2 * 日 + 分, null)]);
check(料.天们.length === 14 && 哪些(料, 0) === '隔夜,老没答', '今天：今天有动静的，加上还在等你的；早就答过没写结果的不赖在今天', 哪些(料, 0));
check(哪些(料, 1) === '隔夜' && 哪些(料, 2) === '老没写结果' && 哪些(料, 3) === '老没答', '跨天的事，哪天有动静就在哪天', [1, 2, 3].map((i) => 哪些(料, i)).join(' | '));
for (const [改, 话] of [[{ 连上: false }, '连不上问答台'], [{ 断了: true }, '重连']]) {
  料 = 做([件('甲', 现在 - 分, null, null), 件('乙', 现在 - 9 * 分, 现在 - 分, null)], 改);
  check(料.说.includes(话) && 哪些(料, 0) === '乙', `${话}：照实说，旧的「在等你」不当真的画`, 料.说);
}
料 = 做([], { 组: [] });
check(!料.项目们.length && 料.说 === '最近两周还没有动静', '什么都没有时说一句，不拿示例顶上', 料.说);
料 = 做([件('甲', 现在 - 分, null, null, { 项目: '没人在岗过' }), 件('乙', 现在 - 分, null, null, { 名: '早就离岗的' })]);
check(料.项目们.map((g) => g.项目).join() === '相册,没人在岗过' && 料.项目们[1].楼 === null, '没排过楼层的项目也在，排最后');
const 色们 = 做(['问答', '样式库', '小抄', '旅行'].map((项目, i) => 件(String(i), 现在 - 分, null, null, { 项目 }))).项目们.map((g) => g.色);
check(new Set(色们).size === 4, '没排过楼层的几个项目颜色也分得开', 色们.join('、'));
check(料.天们[0].件.every((x) => x.样子.length === 2), '离岗了的窗口也认得出样子');
const 今天写 = new Date(现在 + 8 * 36e5).toISOString().slice(0, 10), 昨天写 = new Date(现在 + 8 * 36e5 - 日).toISOString().slice(0, 10);
料 = 做([], {}, { 进度: { 相册: [{ 名: '一', 态: '在做', 件: [今天写, 昨天写, null].map((完) => ({ 名: '单', 态: '做完', 完 })) }], 空的: [] } });
check(料.进度('相册').件.map((x) => x.完).join('|') === '0|1|' && 料.进度('空的') === null, '工单哪天做完，按北京时间数是几天前；没写日子的不归到哪天', 料.进度('相册').件.map((x) => x.完).join('|'));
// 没开进度的项目，底下那张卡列它最近做成的
const 没开的 = [
  件('刚做的', 现在 - 9 * 分, 现在 - 5 * 分, 现在 - 分, { 话: '新的' }),
  件('前两天做的', 现在 - 2 * 日, 现在 - 2 * 日 + 分, 现在 - 2 * 日 + 9 * 分, { 话: '旧的' }),
  件('隔了一夜才做完', 现在 - 日, 现在 - 日 + 分, 现在 - 9 * 分, { 话: '隔夜的' }),
  件('还在做', 现在 - 9 * 分, 现在 - 分, null),
  件('别家的', 现在 - 9 * 分, 现在 - 5 * 分, 现在 - 2 * 分, { 项目: '记账本' }),
];
料 = 做(没开的);
const 相册 = 料.项目们.find((g) => g.项目 === '相册'), 列 = 最近做成(料, 相册).map((x) => `${x.哪天} ${x.名}`).join();
const 摞着 = 料.天们.reduce((n, _, i) => n + 那天做完(料, 相册, i).length, 0);
check(列 === '今天 新的,今天 隔夜的,前天 旧的' && 摞着 === 3, '没开进度的：做成的几件新的在前，没做完的、别家的不算，和河里的方块一样多', `${列} · ${摞着}`);
料 = 做(没开的, {}, { 进度: { 相册: [{ 名: '一', 态: '在做', 件: [] }] } });
check(!最近做成(料, 相册).length, '开了进度的有路线图，不另列');
// 一过零点，今天的河不能清空：画的是最近 24 小时
const 刚过 = 零点(现在) + 5 * 分, 夜里 = [件('昨晚', 刚过 - 60 * 分, 刚过 - 50 * 分, 刚过 - 40 * 分), 件('跨零点', 刚过 - 9 * 分, 刚过 - 分, null),
  件('前天', 刚过 - 2 * 日, 刚过 - 2 * 日 + 分, 刚过 - 2 * 日 + 9 * 分), 件('老没答', 刚过 - 3 * 日, null, null)];
const 河里 = 近一天(真料({ ...日记, 件: 夜里, 进度: {} }, 快照, 刚过)).件.map((x) => x.号).sort().join();
check(河里 === ['昨晚', '跨零点', '老没答'].sort().join(), '刚过零点：昨晚的还在今天的河里，跨零点的、还没答的只画一次，一天以前的不画', 河里);
// 路线上按事说话（和项目卡、问答台「进度」同一个数），工单只管画小方块
const 单 = (段, 态) => ({ 名: '一张单', 段, 态, 完: 态 === '做完' ? 3 : null });
const 一段 = (态, 好, 等, 共, 单态 = '做完') => ({ 名: 态, 态: '做完', 按事: { 态, 好, 等, 共 }, 件: [单(态, 单态), 单(态, 单态), 单(态, 单态)] });
const 段们 = [一段('好了', 2, 0, 2), 一段('等你', 1, 3, 4, '等你'), 一段('一半', 1, 0, 3), 一段('在做', 0, 0, 2, '在做'), 一段('没开始', 0, 0, 5, '可做')];
const 料卡 = 做([], {}, { 进度: { 相册: 段们 } }).进度('相册');
const 卡 = 路线图({ 项目: '相册' }, 料卡, '');
const 抓 = (式) => [...卡.matchAll(式)].map((m) => m[1]).join('｜');
check(抓(/<small>([^<]*)<\/small><\/div><\/li>/g) === '做好了｜等你 3 件｜1 / 3 件｜正在做｜还没开始', '每一段底下的字按事数，和问答台一个说法', 抓(/<small>([^<]*)<\/small><\/div><\/li>/g));
check(抓(/<li data-s="([^"]*)"/g) === '做完｜等你｜一半｜在做｜没开始' && 卡.includes('<b class="num">3</b></div>'), '圆点的样子跟事走，不跟工单走', 抓(/<li data-s="([^"]*)"/g));
check(卡.includes('<li class="unit">工单</li>') && 卡.includes('等你试或定<b class="num">3</b>') && !/>等你<b/.test(卡), '图例写明数的是工单，橙的那项不和「在等你」一个叫法');
// 示例数据没有「事」这一层：一张单当一件事，照样画得出来
const 示例卡 = 路线图({ 项目: '相册' }, { 段: [{ 名: '示例段', 态: '在做', 件: [单('示例段', '做完'), 单('示例段', '可做')] }], 件: [单('示例段', '做完')] }, '');
check(示例卡.includes('<li data-s="在做"') && 示例卡.includes('<small>正在做</small>'), '没给按事的数（示例数据）也画得出来', 示例卡.match(/<small>[^<]*<\/small>/)?.[0]);

const 坏 = res.filter((x) => !x).length;
console.log(坏 ? `\n${坏} 条没通过` : `\n全部 ${res.length} 条通过`);
if (坏 || process.argv.includes('--只规则')) process.exit(坏 ? 1 : 0);

// —— 走查 ——
const 挪 = (x, 到 = Date.now()) => JSON.parse(JSON.stringify(x), (k, v) => (typeof v === 'number' && v > 1e12 ? v + 到 - 现在 : v)); // 样例的时刻挪到此刻
const 今 = (改 = {}, 改日记 = {}) => ({ ...挪(快照), ...改, 日记: { ...挪(日记), 印: String(Math.random()), ...改日记 } });

await 走查('动态', 今(), async ({ w, p, f, 写, 等, 指, 量, 拍, check }) => {
  await 等('.lane');
  check(await f.locator('.fish').count() > 0 && await f.locator('.tile').count() > 0, `${w}：画出来了`, `${await f.locator('.lane').count()} 条河`);
  const 框 = await 量('.lane', '.没有');
  check(框.切 < 1 && 框.横 <= 0, `${w}：内容没被切掉，不横滚`, `${框.切}、${框.横}`);
  const 样 = await f.locator('html').evaluate((d) => {
    const r = (e) => e.getBoundingClientRect(), 中 = (e) => r(e).left + r(e).width / 2;
    const 压 = [...d.querySelectorAll('.lane')].filter((l) => {
      const 们 = [r(l.querySelector('.who')), ...[...l.querySelectorAll('.heap, .flow')].map(r).sort((a, c) => a.left - c.left)];
      return 们.some((x, i) => i && x.left < 们[i - 1].right - 0.5) || 们.at(-1).right > r(l).right + 0.5;
    }).length;
    const 偏 = Math.max(...[...d.querySelectorAll('.route ol > li')].filter((l) => l.querySelector('.pile .tile')).map((l) => {
      const 们 = [...l.querySelectorAll('.pile .tile')].map(r); // 量方块自己，不量外框
      return Math.abs((Math.min(...们.map((x) => x.left)) + Math.max(...们.map((x) => x.right))) / 2 - 中(l.querySelector('.stop')));
    }));
    const 空 = r(d.querySelector('.water')).right - Math.max(...[...d.querySelectorAll('.lane .heap')].map((e) => r(e).right)); // 最右那一摞离河的右头
    return { 空, 压, 偏, 名字断: [...d.querySelectorAll('.who b')].filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent) };
  });
  check(样.空 >= 12 && 样.空 < 16 && !样.压 && !样.名字断.length, `${w}：一打开就照这么宽画，右头正好留 12，名字看得全，互不压`, JSON.stringify(样));
  check(样.偏 < 1, `${w}：路线图的方块正对着下面的圆圈`, `最多偏 ${样.偏}`);
  await 拍('平常');
  // 项目名下的件数按事数：一件事底下再添两张工单，小方块多了，件数不动
  await f.locator('.lane[data-name="相册"] .who').click();
  await 等('.route h3', '相册');
  const 左下 = () => f.locator('.lane[data-name="相册"] .who small').innerText(), 原数 = await 左下();
  const 多单 = 挪(日记);
  多单.进度.相册[0].件.push(...['又一张单', '再一张单'].map((名) => ({ 名, 态: '做完', 完: '2026-12-01' })));
  await 写({ 日记: { ...多单, 印: `多两张单${w}` } });
  await 等('.route .key', '做完5');
  check(原数 === '3 / 7 件' && (await 左下()) === 原数, `${w}：项目名下数的是几件事，不是几张工单`, `${原数} → ${await 左下()}`);
  // 段多、摞大的项目挤在一张卡里：段名和圆圈底下那行都还是一行
  const 挤 = 挪(日记), 一摞 = Array.from({ length: 40 }, (_, k) => ({ 名: `单 ${k}`, 态: '做完', 完: '2026-12-01' }));
  const 按事 = (i) => ({ 态: i % 2 ? '等你' : '一半', 好: 45, 等: 20, 共: 46 });
  挤.进度.相册 = Array.from({ length: 12 }, (_, i) => ({ 名: `第${i + 1}段很长的名`, 态: '在做', 按事: 按事(i), 件: 一摞 }));
  await 写({ 日记: { ...挤, 印: `挤${w}` } });
  await 等('.route .key', '做完480');
  const 高们 = await f.locator('html').evaluate((d) => [...d.querySelectorAll('.route .name :is(b, small)')].map((e) => e.offsetHeight));
  check(高们.length === 24 && 高们.every((h) => h <= 21), `${w}：路线图上的段名和圆圈底下的小字都只有一行`, 高们.join());
  await 写({ 日记: { ...挪(日记), 印: `还原${w}` } });
  await 等('.route .key', '做完3');
  await 指('.fish', '.tip:not([hidden])');
  check((await f.locator('.tip').innerText()).length > 4, `${w}：指着一条，冒出来龙去脉`);
  // 没开进度的「记账本」：先一件都没做成，再来二十件
  const 哪儿 = () => f.locator('html').evaluate((d) => ['.river', '.route'].map((选) => {
    const r = d.querySelector(选).getBoundingClientRect();
    return `${(r.top + d.scrollTop).toFixed(1)}+${r.height.toFixed(1)}`;
  }).join(' '));
  const 点前 = await 哪儿();
  await f.locator('.lane[data-name="记账本"] .who').click();
  await 等('.route h3', '记账本');
  const 点后 = await 哪儿(), 那句 = (await f.locator('.route').innerText()).replace(/\s+/g, ' ');
  check(点后 === 点前, `${w}：点一个没开进度的，底下的卡片还是那么高，上面的河不跟着跳`, `${点前} → ${点后}`);
  check(那句.includes('没开进度') && !那句.includes('做成'), `${w}：一件都没做成的，就只有那句话`, 那句);
  const 长话 = '这一件写得特别长，一行放不下：'.repeat(12), 此刻 = Date.now();
  const 二十件 = Array.from({ length: 20 }, (_, i) => {
    const 完 = 此刻 - i * 7 * 时 - 9 * 分, 底 = 挪(日记).件[0];
    return { ...底, 号: `记${i}`, 项目: '记账本', 问于: 完 - 20 * 分, 答于: 完 - 9 * 分, 做完于: 完, 答: '选了甲', 话: i === 1 ? 长话 : `第 ${i + 1} 件做好了` };
  });
  写(今({}, { 件: [...二十件, ...挪(日记).件] }));
  await 等('.did li');
  const 列 = await f.locator('.route').evaluate((卡) => {
    const r = (e) => e.getBoundingClientRect(), 框 = r(卡.querySelector('.did ul')), 行 = [...卡.querySelectorAll('.did li')];
    const 露 = 行.filter((x) => r(x).bottom <= 框.bottom + 0.5), 字 = 行[1].querySelector('p');
    return {
      露: 露.length, 半行: 行.filter((x) => !露.includes(x) && r(x).top < 框.bottom - 0.5).length, 行高: r(行[0]).height,
      剩: r(卡).bottom - parseFloat(getComputedStyle(卡).paddingBottom) - 框.bottom,
      齐: ['.tile', 'small', 'p'].every((选) => new Set(露.map((x) => r(x.querySelector(选)).left.toFixed(1))).size === 1),
      收: 字.scrollWidth > 字.clientWidth, 出格: r(字).right > r(卡).right - 8, 头: 行[0].querySelector('p').textContent, 话: 卡.querySelector('h3').innerText,
    };
  });
  check(列.露 >= 3 && !列.半行 && 列.剩 >= -0.5 && 列.剩 < 列.行高, `${w}：做成一大堆，放得下几行列几行，不露半行`, JSON.stringify(列));
  check(列.头 === '第 1 件做好了' && 列.话.includes('20 件'), `${w}：新的在上，说了一共几件`, `${列.头} · ${列.话}`);
  check(列.齐 && 列.收 && !列.出格, `${w}：方块、日子、字各对齐成一列，长的收成省略号`);
  await 拍('没开进度的');
  await f.locator('.did li').nth(1).hover({ position: { x: 200, y: 14 }, force: true });
  await 等('.tip:not([hidden])', '这一件写得特别长');
  check((await f.locator('.tip .one').innerText()) === 长话, `${w}：指着那一行，小牌里看得到全文`);
  await f.locator('#prev').click();
  写(今({}, { 件: [{ ...挪(日记).件[0], 号: '新来的', 问: '刚冒出来的一件', 答: null, 话: null, 问于: Date.now() - 分, 答于: null, 做完于: null }, ...挪(日记).件] }));
  await f.locator('#next').click();
  await 等('.fish[data-id="新来的"]');
  check(true, `${w}：看板有新的事，不用刷新就出现`);
  写(今({ 连上: false }, { 连上: false }));
  await 等('.off:not([hidden])', '连不上问答台');
  check(await f.locator('.fish[data-st="wait"]').count() === 0, `${w}：连不上问答台时照实说，不画旧的在等你`);
  写(今({ 组: [], 楼层表: {} }, { 件: [], 进度: {} }));
  await 等('.off:not([hidden])', '最近两周还没有动静');
  check(!(await f.locator('.river').isVisible()), `${w}：什么都没有时只说一句`);

  const 夜 = 零点(Date.now()) + 日 + 5 * 分, 昨晚 = { ...挪(日记).件[0], 号: '昨晚', 问于: 夜 - 60 * 分, 答于: 夜 - 50 * 分, 做完于: 夜 - 30 * 分 }; // 拨到下一个零点后 5 分钟
  await p.clock.setFixedTime(夜);
  写({ ...挪(快照, 夜), 日记: { ...挪(日记, 夜), 印: '夜里', 件: [昨晚] } });
  await 等('.fish[data-id="昨晚"]');
  const 线 = await f.locator('html').evaluate((d) => {
    const r = (选) => d.querySelector(选).getBoundingClientRect(), 中 = (x) => x.left + x.width / 2, 字 = r('.hours .midnight'), 细 = r('.river > .midnight');
    const 碰 = [...d.querySelectorAll('.axis button, .axis .next, .hours > b:not(.midnight), .hours span, .now > *')].filter((e) => {
      const x = e.getBoundingClientRect();
      return x.left < 字.right + 4 && 字.left < x.right + 4 && x.top < 字.bottom && 字.top < x.bottom;
    }).map((e) => e.textContent.trim());
    return { 偏: Math.abs(中(字) - 中(细)), 碰, 空话: d.querySelectorAll('.calm').length, 在河里: 细.left >= r('.flow').left && 细.right <= r('.flow').right + 1 };
  });
  check(线.偏 <= 1 && !线.碰.length && !线.空话 && 线.在河里, `${w}：一过零点河里不清空，「今天」骑在零点那道细线正中，不碰别的字`, JSON.stringify(线));
  await 拍('刚过零点');
});

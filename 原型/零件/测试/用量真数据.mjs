// 「AI 用量」接真数据（工单 26）：在「我的办公室」里翻到这一块看一遍：每家用自己的图标、方块数对得上、几种少见情形照实说、
// 四种窗口大小互不压不出格（要先装浏览器控制工具，见 README）。怎么算、怎么说在 用量规则.mjs，不用开浏览器。
// 用法：node 原型/零件/测试/用量真数据.mjs [--拍 <放图的文件夹>]
import { 走查 } from './走查底子.mjs';

const 分 = 6e4, 时 = 36e5, 日 = 864e5;
const 圆 = (色) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="5" fill="${色}"/></svg>`;
const 图 = (色) => `data:image/svg+xml,${encodeURIComponent(圆(色))}`;
const 家 = (编号, 用, 还有, 改) => ({ 编号, 名: 编号[0].toUpperCase() + 编号.slice(1), 图标: 图('red'), 单色: false,
  用, 止: Date.now() + 还有, 天数: 7, 更新: Date.now() - 分, 五时: null, ...改 });
const 平常 = () => [家('claude', 76, 25.5 * 时, { 五时: { 用: 31, 止: Date.now() + 时 } }), 家('antigravity', 18, 20.5 * 时), 家('grok', 58, 101 * 时, { 单色: true }),
  家('codex', 22, 12.4 * 日, { 天数: 30, 图标: null })];
const 要量 = 'h2, h3, .top p, .key li, .off, .big, .small, .five, .logo, .grid', 排法 = { 1951: '2、10', 1440: '2、20', 960: '2、20', 390: '1、20' }; // 一排几家、一行几个方块

await 走查('用量', { 额度: 平常() }, async ({ w, f, 写, 等, 量, 拍, check }) => {
  const 一开始 = 平常(), 没变 = 一开始.slice(1);
  写({ 额度: 一开始 });
  await 等('.four > li:nth-child(4)');
  const 看 = async () => ({ ...await 量(要量, '.four > li', 19), ...await f.locator('html').evaluate((d) => {
    const r = (e) => e.getBoundingClientRect(), 家们 = [...d.querySelectorAll('.four > li')], 块 = [...家们[0]?.querySelectorAll('.grid i') ?? []].map(r);
    return {
      排: `${家们.filter((li) => Math.abs(r(li).top - r(家们[0]).top) < 1).length}、${块.filter((x) => Math.abs(x.top - 块[0].top) < 1).length}`,
      边: [...new Set(家们.flatMap((li) => [...li.querySelectorAll('.grid i')].flatMap((e) => [r(e).width, r(e).height])))].join(),
      标: [...d.querySelectorAll('.logo')].map((l) => {
        const 图 = l.querySelector('img');
        return 图 ? (图.naturalWidth ? '图' : '裂') : l.querySelector('i') ? '墨' : l.textContent;
      }).join(),
      数: 家们.map((li) => ['used', 'over', 'today', 'later'].map((t) => li.querySelectorAll(`[data-t="${t}"]`).length).join('/')).join(' '),
      态: 家们.map((li) => li.dataset.s).join(), 牌: [...d.querySelectorAll('.five')].map((x) => `${x.textContent}·${x.dataset.s}`).join(),
    };
  }) });
  await f.locator('.four').evaluate(() => new Promise((好) => { setTimeout(好, 1100); }));          // 方块弹完
  let 样 = await 看();
  check(!样.压.length && 样.横 <= 0 && 样.切 < 1, `${w}：互不压、不出格、不横滚，内容没被切掉`, [...样.压, 样.横, 样.切].join('；'));
  check(样.排 === 排法[w], `${w}：一排几家、一行几个方块`, 样.排);
  check(/^\d+$/.test(样.边), `${w}：方块个个一样大，边长是整像素`, 样.边);
  check(样.标 === '图,图,墨,C', `${w}：每家用自己的图标，单色的上墨色，没有图标的写头一个字`, 样.标);
  check(样.数 === '76/0/10/14 18/0/82/0 43/15/0/42 22/0/38/40', `${w}：用掉、用超、今天还能用、留给后面，一个方块 1%`, 样.数);
  check(样.总 === 'Grok 用快了；Antigravity 快清零，先用它' && 样.牌 === '5 小时 31%·ok', `${w}：顶上一句话说清该当心谁、先用谁`, `${样.总} | ${样.牌}`);
  await 拍('平常');

  await f.locator('.four > li').nth(1).evaluate((li) => { li.记号 = true; });
  写({ 额度: [家('claude', 77, 25.5 * 时, { 五时: { 用: 100, 止: Date.now() + 40.5 * 分 } }), ...没变] });
  await 等('.big', '这 5 小时用完了');
  样 = await 看();
  const 恢复 = await f.locator('.small', { hasText: '40 分钟后恢复' }).count();
  check(样.态.startsWith('wait') && 样.牌 === '5 小时 100%·out' && 恢复 === 1, `${w}：5 小时额度用完了说几时恢复，不说今天还能用`, `${样.态} | ${样.牌}`);
  check(await f.locator('.four > li').nth(1).evaluate((li) => li.记号 === true), `${w}：没变的那家不重画，图标不闪`);

  写({ 额度: [家('claude', 100, 50 * 时), 家('antigravity', 40, -分), { 编号: 'grok', 名: 'Grok', 单色: true, 图标: 图('red'), 读不到: 'CodexBar 里没有它的数' },
    家('codex', 22, 12.4 * 日, { 天数: 30, 更新: Date.now() - 130 * 分, 图标: null })] });
  await 等('.big', '读不到');
  样 = await 看();
  const 没数的 = 样.数.split(' ').slice(1, 3).join();
  check(样.态 === 'out,none,none,ok' && 没数的 === '0/0/0/100,0/0/0/100' && !样.压.length, `${w}：用完了、刚重置、读不到，各照各的说，没有数的不画`, `${样.态} | ${样.数} ${样.压}`);
  check(await f.locator('.small', { hasText: '约 2 小时前的数' }).count() === 1, `${w}：数旧了写明是多久前的`);
  await 拍('少见');

  写({ 额度: 平常(), 连上: false });
  await 等('.off:not([hidden])', '连不上问答台，下面是断开前的');
  写({ 额度: [] });
  await 等('.off:not([hidden])', '问答台里没有哪家的额度');
  check(!(await f.locator('.four').isVisible()) && !(await f.locator('.key').isVisible()), `${w}：一家都没有时只说一句`);
  写({ 额度: null });
  await 等('.off:not([hidden])', '还没读到额度');
  check(true, `${w}：连不上、还没读到，都照实说`);
});

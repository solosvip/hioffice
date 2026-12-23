// 「AI 用量」接真数据（工单 26、37）：在「我的办公室」里翻到这一块看一遍：每家用自己的图标、方块数对得上、几种少见情形照实说、
// 方块细、不描边、左右几句对得齐（用户 2026-12-23 嫌原来又大又粗），四种窗口大小互不压不出格（要先装浏览器控制工具，见 README）。怎么算、怎么说在 用量规则.mjs，不用开浏览器。
// 用法：node 原型/零件/测试/用量真数据.mjs [--拍 <放图的文件夹>]
import { 走查, 停稳 } from './走查底子.mjs';

const 分 = 6e4, 时 = 36e5, 日 = 864e5;
const 圆 = (色) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="5" fill="${色}"/></svg>`;
const 图 = (色) => `data:image/svg+xml,${encodeURIComponent(圆(色))}`;
const 家 = (编号, 用, 还有, 改) => ({ 编号, 名: 编号[0].toUpperCase() + 编号.slice(1), 图标: 图('red'), 单色: false,
  用, 止: Date.now() + 还有, 天数: 7, 更新: Date.now() - 分, 五时: null, ...改 });
const 平常 = () => [家('claude', 76, 25.5 * 时, { 五时: { 用: 31, 止: Date.now() + 时 } }), 家('antigravity', 18, 20.5 * 时), 家('grok', 58, 101 * 时, { 单色: true }),
  家('codex', 22, 12.4 * 日, { 天数: 30, 图标: null })];
const 要量 = 'h2, h3, .top p, .key li, .off, .small, .say > *, .left > *, .logo, .grid';

await 走查('用量', { 额度: 平常() }, async ({ w, p, f, 写, 等, 量, 拍, check }) => {
  const 一开始 = 平常(), 没变 = 一开始.slice(1);
  写({ 额度: 一开始 });
  await 等('.four > li:nth-child(4)');
  const 看 = async () => ({ ...await 量(要量, '.four', 19), ...await f.locator('html').evaluate((d) => {
    const r = (e) => e.getBoundingClientRect(), 家们 = [...d.querySelectorAll('.four > li')], 块们 = [...d.querySelectorAll('.grid i')];
    const 头 = [...家们[0]?.querySelectorAll('.grid i') ?? []].map(r), 差 = (xs) => Math.max(...xs) - Math.min(...xs), 中 = (e) => (r(e).top + r(e).bottom) / 2;
    return {
      排: `${头.filter((x) => Math.abs(x.top - 头[0].top) < 1).length}、${new Set(头.map((x) => Math.round(x.top))).size}`,
      描边: 块们.some((e) => { const c = getComputedStyle(e); return c.boxShadow !== 'none' || parseFloat(c.borderWidth) > 0; }),
      高: 家们.map((li) => Math.round(r(li).height)), 右: 家们.map((li) => li.querySelector('.left').innerText.replace(/\s+/g, ' ')),
      上层歪: Math.max(...家们.map((li) => 差(['h3', '.left b'].map((x) => 中(li.querySelector(x)))))),
      下层歪: Math.max(...家们.map((li) => 差(['.who .small', '.left span'].map((x) => r(li.querySelector(x)).bottom)))),
      两头歪: Math.max(...家们.map((li) => { // 方块带两头对着图标的左边、数的右边
        const 头 = r(li.querySelector('.grid i')), 尾 = [...li.querySelectorAll('.grid i')].map((e) => r(e).right);
        return Math.max(Math.abs(头.left - r(li.querySelector('.logo')).left), Math.abs(Math.max(...尾) - r(li.querySelector('.left')).right));
      })),
      边: [...new Set(块们.flatMap((e) => [r(e).width, r(e).height]))].join(),
      标: [...d.querySelectorAll('.logo')].map((l) => {
        const 图 = l.querySelector('img');
        return 图 ? (图.naturalWidth ? '图' : '裂') : l.querySelector('i') ? '墨' : l.textContent;
      }).join(),
      数: 家们.map((li) => ['used', 'over', 'today', 'later'].map((t) => li.querySelectorAll(`[data-t="${t}"]`).length).join('/')).join(' '),
      截: [...d.querySelectorAll('.sum span')].map((e) => r(e).height).join(), 行: r(d.querySelector('.sum')).height / 20,
      态: 家们.map((li) => li.dataset.s).join(), 牌: [...d.querySelectorAll('.five')].map((x) => `${x.textContent}·${x.dataset.s}`).join(),
    };
  }) });
  await 停稳(p);                       // 方块弹完
  let 样 = await 看();
  check(!样.压.length && 样.横 <= 0 && 样.切 < 1, `${w}：互不压、不出格、不横滚，内容没被切掉`, [...样.压, 样.横, 样.切].join('；'));
  check(样.排 === '50、2', `${w}：一家一条，两行、一行五十个`, 样.排);
  check(/^\d+$/.test(样.边) && 样.边 >= 4 && 样.边 <= 10 && !样.描边, `${w}：方块个个一样大，4～10 像素、边长是整数，不描边`, `${样.边} ${样.描边 ? '描了边' : ''}`);
  check(new Set(样.高).size === 1 || Math.max(...样.高) - Math.min(...样.高) <= 1, `${w}：四家一样高`, 样.高.join());
  check(样.上层歪 <= 0.5 && 样.下层歪 <= 0.1, `${w}：名字和右边的数对着一条中线，底下两句踩一条线`, `${样.上层歪} ${样.下层歪}`);
  check(样.两头歪 <= 0.5, `${w}：方块带两头正好对着图标的左边、数的右边`, 样.两头歪);
  check(样.右.join('；') === '10% 今天还能用；82% 今天还能用；15% 今天用超了；38% 今天还能用', `${w}：右边的数：今天还能用多少，超了说超了多少`, 样.右.join('；'));
  check(样.标 === '图,图,墨,C', `${w}：每家用自己的图标，单色的上墨色，没有图标的写头一个字`, 样.标);
  check(样.数 === '76/0/10/14 18/0/82/0 43/15/0/42 22/0/38/40', `${w}：用掉、用超、今天还能用、留给后面，一个方块 1%`, 样.数);
  check(样.总 === 'Grok 用快了 15%；Antigravity 快清零，先用它' && 样.牌 === '5 小时 31%·ok', `${w}：顶上一句话说清该当心谁、先用谁`, `${样.总} | ${样.牌}`);
  await 拍('平常');

  await f.locator('.four > li').nth(1).evaluate((li) => { li.记号 = true; });
  写({ 额度: [家('claude', 77, 25.5 * 时, { 五时: { 用: 100, 止: Date.now() + 40.5 * 分 } }), ...没变] });
  await 等('.left', '这 5 小时用完了');
  样 = await 看();
  const 恢复 = await f.locator('.say', { hasText: '40 分钟后恢复' }).count();
  check(样.态.startsWith('wait') && 样.牌 === '5 小时 100%·out' && 恢复 === 1, `${w}：5 小时额度用完了说几时恢复，不说今天还能用`, `${样.态} | ${样.牌}`);
  check(样.截 === '20,20,20', `${w}：顶上那句放不下就折行，只在「；」后面折`, `${样.行} 行，每截高 ${样.截}`);
  check(await f.locator('.four > li').nth(1).evaluate((li) => li.记号 === true), `${w}：没变的那家不重画，图标不闪`);

  写({ 额度: [家('claude', 100, 50 * 时), 家('antigravity', 40, -分), { 编号: 'grok', 名: 'Grok', 单色: true, 图标: 图('red'), 读不到: 'CodexBar 里没有它的数' },
    家('codex', 22, 12.4 * 日, { 天数: 30, 更新: Date.now() - 130 * 分, 图标: null })] });
  await 等('.say', '读不到');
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

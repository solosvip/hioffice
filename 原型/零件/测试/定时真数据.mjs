// 「定时任务」接真数据（工单 28）：开浏览器把「我的办公室」这一块看一遍：前几天的格子、今天的点落在钟点上、最早的一班在最上面、
// 名字再长任务再多也不压不出格、每分钟换字不再翻牌、少见情形照实说。怎么说在 定时规则.mjs，成没成在 看板/测试/test_班表.py。
// 用法：node 原型/零件/测试/定时真数据.mjs [--拍 <放图的文件夹>]
import { 零点 } from '../共用/写法.js';
import { 走查 } from './走查底子.mjs';

const 分 = 6e4, 时 = 36e5, 日 = 864e5, 今天 = 零点(Date.now()), 天 = [6, 5, 4, 3, 2, 1].map((i) => 今天 - i * 日), 六 = (态) => Array(6).fill(态);
const 要量 = 'h2, h3, .sum span, .sum b, .kind, .face, .past i, .run, .next span, .flap, .next b, .head em, .head span, .today, .bus .past';
const 底 = { 干: '', 态: '好', 话: '', 在跑: false, 前几天: 六('好') };
const 定 = (名, 几点, 改) => { // 每天这个钟点跑一次；到了点的算跑成了
  const t = 今天 + 几点 * 时, 过 = t <= Date.now();
  return { ...底, 号: 名, 名, 类: '定点', 说法: '每天', 点: [{ 时: t, 态: 过 ? '好' : '等' }], 下: 过 ? t + 日 : t, ...改 };
};
const 散 = (名, 说法, 改) => ({ ...底, 号: 名, 名, 类: '常跑', 说法, 今天: '好', ...改 });
const 补刊 = 定('每周补刊', 0, { 说法: '周日 9:00', 态: '没跑成', 话: '缺 2 期', 前几天: ['歇', '歇', '坏', '歇', '歇', '歇'], 点: [], 下: 今天 + 4 * 日 + 9 * 时 });
const 平常 = [定('备份照片', 0.5, { 干: '手机相册抄一份到硬盘' }), 定('写日报', 23.9, { 前几天: [...六('没记').slice(2), '好', '好'] }), 补刊,
  散('收推文', '每 5 分钟'), 散('传话', '一直开着', { 类: '一直', 在跑: true })];
const 长名 = '首屏方案的三个原型文件夹每天晚上收拾一遍再抄一份到备份盘';
const 很多 = [定(长名, 1, { 干: 长名.repeat(2) }),
  定('com-some-very-long-task-name-without-breaks', 2, { 点: [0, 5, 10, 15, 20, 23].map((h) => ({ 时: 今天 + h * 时, 态: '没记' })) }),
  定('正在跑的', 3, { 点: [{ 时: 今天, 态: '在跑' }], 在跑: true }), ...Array.from({ length: 9 }, (_, i) => 定(`第 ${i} 个`, i * 2.5)), 补刊,
  散('com-some-very-long-task-name-without-breaks', '每 15 秒', { 态: '没跑成', 今天: '坏' }), ...Array.from({ length: 12 }, (_, i) => 散(`小 ${i}`, '文件夹一变就跑'))];
const 班 = (们) => ({ 定时: { 天, 们, 跑过: {} } });

await 走查('定时', 班(平常), async ({ w, p, f, 写, 等, 量, 拍, check }) => {
  await 等('.river ol li:nth-child(3)');
  await p.waitForTimeout(900);            // 牌翻完
  let 样 = await 量(要量, '.card');
  check(!样.压.length && 样.横 <= 0 && 样.切 < 1, `${w}：互不压、不出格，内容没被切掉`, [...样.压, 样.横, 样.切].join('；'));
  const 看 = () => f.locator('.river').evaluate((河, 今天) => {
    const r = (e) => e.getBoundingClientRect(), 行们 = [...河.querySelectorAll('ol > li')];
    return {
      名: 行们.map((li) => li.querySelector('h3').textContent).join(), 牌: 行们.map((li) => li.querySelector('.flap').textContent).join(),
      格: 行们.map((li) => [...li.querySelectorAll('.past i')].map((i) => i.dataset.s).join('')).join(),
      点偏: 行们.flatMap((li) => [...li.querySelectorAll('.run')].map((e) => { // 圆点的正中该落在它那个钟点上；这一天从左到右是 0～24 点
        const 道 = r(li.querySelector('.day')); return (r(e).left + r(e).width / 2 - 道.left) / 道.width * 24;
      })).map((x) => x.toFixed(1)).join(),
      骑边: 行们.flatMap((li) => [...li.querySelectorAll('.run, .run small')].filter((e) => { // 半夜的点和它的钟点也得在格子里
        const 道 = r(li.querySelector('.day')), 多 = -parseFloat(getComputedStyle(li.querySelector('.day'), '::before').left);
        return r(e).width && (r(e).left < 道.left - 多 - 0.5 || r(e).right > 道.right + 多 + 0.5);
      })).length,
      线偏: Math.abs((parseFloat(getComputedStyle(河.querySelector('ol')).getPropertyValue('--now')) / 100) * 864e5 - (Date.now() - 今天)) / 6e4,
      牌左: Math.max(...行们.map((li) => r(li.querySelector('.next')).left)) - Math.min(...行们.map((li) => r(li.querySelector('.next')).left)),
    };
  }, 今天);
  let 河 = await 看();
  const 先 = Date.now() < 今天 + 0.5 * 时 ? '备份照片,写日报,每周补刊' : '写日报,备份照片,每周补刊';
  check(河.名 === 先 && 河.牌.includes('23:54') && 河.牌.includes('00:30') && 河.牌.endsWith('09:00') && 河.牌左 < 0.5, `${w}：最早的一班在最上面，牌上写着下一班几点`, `${河.名} ${河.牌}`);
  check(河.格.includes('歇歇坏歇歇歇') && 河.格.includes('没记没记没记没记好好'), `${w}：前几天一天一格，没成的、不用跑的、没记录的分得开`);
  check(河.点偏.split(',').sort().join() === '0.5,23.9' && 河.线偏 < 2 && !河.骑边, `${w}：今天的点落在它的钟点上，半夜的也不骑边，「现在」那条线对得上`, `${河.点偏} 差 ${河.线偏.toFixed(1)} 分钟，骑边 ${河.骑边}`);
  check(await f.locator('.bus li').count() === 2 && 样.总.includes('今天有 2 班') && 样.总.includes('每周补刊 上回没成'), `${w}：不看钟点的收成小卡，顶上说清几班、谁没成`, 样.总);
  check(await f.locator('.past i[data-s="坏"]').first().getAttribute('title').then((x) => x.endsWith('没跑成：缺 2 期')), `${w}：红格指上去写着日志最后一句`);
  await 拍('平常');

  写(班([定('备份照片', 0.5, { 干: '换了一句' }), ...平常.slice(1)]));
  await 等('.kind', '换了一句');
  check(await f.locator('.flap i').first().evaluate((e) => getComputedStyle(e).animationName) === 'none', `${w}：换字的时候不再翻一遍牌`);

  写(班(很多));
  await 等('.river ol li:nth-child(13)');
  await p.waitForTimeout(400);            // 框跟着内容长高要等下一帧
  样 = await 量(要量, '.card');
  check(!样.压.length && 样.横 <= 0 && 样.切 < 1, `${w}：任务多、名字长、一天跑好几次，也不压不出格`, [...样.压, 样.横, 样.切].slice(0, 8).join('；'));
  const 头卡 = await f.locator('.bus li').first().evaluate((li) => `${li.dataset.bad !== undefined}${li.querySelector('.kind').textContent}`);
  check(头卡 === 'true没跑成', `${w}：没成的小卡提到最前，写明没跑成`);
  await 拍('很多');

  const 压的 = [];
  for (const 点 of [0.3, 2.5, 6, 11.4, 17, 18.5, 23.8]) {
    await p.clock.setFixedTime(今天 + 点 * 时);
    写(班([定('备份照片', 0.5, { 干: `现在 ${点} 点` })]));
    await 等('.kind', `现在 ${点} 点`);
    压的.push(...(await 量(要量, '.card')).压.map((x) => `${点} 点 ${x}`));
  }
  check(!压的.length, `${w}：一天里「现在」走到哪，都不压钟点、不压「今天」`, 压的.join('；'));

  写(班([散('收推文', '每 5 分钟')]));
  await 等('.sum', '今天没有到点要跑的');
  check(!(await f.locator('.river').count()) && await f.locator('.bus li').count() === 1, `${w}：没有定点的就不摆发车牌`);
  写(班([]));
  await 等('.sum', '没有你自己的定时任务');
  写({ 定时: null });
  await 等('.sum', '问不到系统');
  check(!(await f.locator('.card').count()), `${w}：一个都没有、问不到系统，各照实说`);

  if (w !== 1440) return; // 排得开的那种样子只在零件库自己那一页：「现在」那条线从胶囊底下正中一路接到最后一行，中间不断
  写(班(平常));
  await p.goto(new URL('/零件/定时/D/index.html?nopolish', p.url()).href);
  await p.locator('.river ol li:nth-child(3)').waitFor();
  const 线 = await p.evaluate(() => {
    const r = (e) => e.getBoundingClientRect(), 数 = (e, 样) => parseFloat(getComputedStyle(e, '::after')[样]);
    const 胶囊 = r(document.querySelector('.head .day em')), 天们 = [...document.querySelectorAll('.river ol .day')];
    const 段们 = [[胶囊.top, 胶囊.bottom + 数(document.querySelector('.head .day em'), 'height')],
      ...天们.map((e) => [r(e).top + 数(e, 'top'), r(e).bottom - 数(e, 'bottom')])];
    return { 断: Math.max(...段们.slice(1).map(([上], i) => 上 - 段们[i][1])), 偏: 胶囊.left + 胶囊.width / 2 - r(天们[0]).left - 数(天们[0], 'left') };
  });
  check(线.断 < 0.5 && Math.abs(线.偏) < 0.6, '排得开时：「现在」那条线从胶囊底下正中接下来，中间不断', `最大一处断开 ${线.断.toFixed(1)}，偏 ${线.偏.toFixed(1)}`);
});

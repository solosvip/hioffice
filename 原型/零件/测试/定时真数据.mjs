// 「定时」接真数据（工单 28、43）：开浏览器把「我的办公室」这一块看一遍。「脚本」那边：前几天的格子、今天的点落在钟点上、最早的一班在最上面、
// 名字再长条数再多也不压不出格、每分钟换字不再翻牌、少见情形照实说。「任务」那边一件都没有时摆三行样例。
// 怎么说在 定时规则.mjs，成没成在 看板/测试/test_班表.py，换边和点样例在 定时两边.mjs。
// 「点开」那一段看总控定的活（工单 31）：点一下抽出一张票，写着你怎么说的、最近几回、活单在哪；重画时还开着，再点收回去。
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
const 自家 = { 说过: '以后每天晚上，把今天各个项目做完的事理成一页给我，哪个项目没动静也写一句', 说于: 今天 - 5 * 日 + 21 * 时, 后来: { 话: '改成十一点五十四吧', 时: 今天 - 日 }, 夹: '/资料夹/总控/到点的活/写日报', 单错: '',
  回们: [[1, true, '写了 3 个项目的日报，相册那边今天没有新提交'], [2, true, '写了 2 个项目的日报'], [3, false, '额度用完了，21:00 恢复'], [4, true, '写了 4 个项目的日报']]
    .map(([几天前, 成, 话]) => ({ 始: 今天 - 几天前 * 日 + 23.9 * 时, 成, 话, 文件: '' })) };
const 日报 = 定('写日报', 23.9, { 前几天: [...六('没记').slice(2), '好', '好'], 干: '把今天做完的事理成一页', 话: 自家.回们[0].话, 自家 });
const 平常 = [定('备份照片', 0.5, { 干: '手机相册抄一份到硬盘' }), 日报, 补刊,
  散('收推文', '每 5 分钟'), 散('传话', '一直开着', { 类: '一直', 在跑: true })];
const 长名 = '首屏方案的三个原型文件夹每天晚上收拾一遍再抄一份到备份盘';
const 很多 = [定(长名, 1, { 干: 长名.repeat(2) }), 定(`总控定的${长名}`, 1.5, { 话: 长名.repeat(2), 自家 }),
  定('com-some-very-long-task-name-without-breaks', 2, { 点: [0, 5, 10, 15, 20, 23].map((h) => ({ 时: 今天 + h * 时, 态: '没记' })) }),
  定('正在跑的', 3, { 点: [{ 时: 今天, 态: '在跑' }], 在跑: true }), ...Array.from({ length: 9 }, (_, i) => 定(`第 ${i} 个`, i * 2.5)), 补刊,
  散('com-some-very-long-task-name-without-breaks', '每 15 秒', { 态: '没跑成', 今天: '坏' }), ...Array.from({ length: 12 }, (_, i) => 散(`小 ${i}`, '文件夹一变就跑'))];
const 班 = (们) => ({ 定时: { 天, 们, 跑过: {} } });
const 脚本班 = (们) => 班(们.map(({ 自家: _, ...x }) => x)); // 都当电脑上本来就有的：在「脚本」那边
// 拨到那一边，等旧的那一层淡完拿掉
const 拨到 = async (f, 边) => { await f.locator(`.sw [data-v="${边}"]`).click(); await f.locator('.ghost').waitFor({ state: 'detached' }); };

// 「现在」那条线是 .day::after 画的：一天里它从这一排的最左走到最右，往上下冒出几像素看它的 top、bottom。
// 还回它走着走着会戳进哪几行样例字（清早走在左边才碰得到，下午看不出来），所以不挑钟点，整排都算
const 线碰字 = (河) => {
  const 字 = [...河.querySelectorAll('.eg h3, .eg .kind')].flatMap((e) => { // 一行字一个框
    const 围 = document.createRange();
    围.selectNodeContents(e);
    return [...围.getClientRects()];
  });
  return [...河.querySelectorAll('ol .day')].flatMap((天, i) => {
    const d = 天.getBoundingClientRect(), 样 = getComputedStyle(天, '::after'), 顶 = d.top + parseFloat(样.top), 底 = d.bottom - parseFloat(样.bottom);
    return 字.filter((z) => z.left < d.right + 1 && z.right > d.left - 1 && z.top < 底 && z.bottom > 顶)
      .map((z) => `线 ${i + 1} 叠 ${(Math.min(z.bottom, 底) - Math.max(z.top, 顶)).toFixed(1)}`);
  });
};

const 看一遍 = async ({ w, p, f, 写, 等, 量, 拍, check }) => {
  写(脚本班(平常));
  await 拨到(f, '脚本');
  await 等('.river ol li:nth-child(3)');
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

  写(脚本班([定('备份照片', 0.5, { 干: '换了一句' }), ...平常.slice(1)]));
  await 等('.kind', '换了一句');
  check(await f.locator('.flap i').first().evaluate((e) => getComputedStyle(e).animationName) === 'none', `${w}：换字的时候不再翻一遍牌`);

  写(脚本班(很多));
  await 等('.river ol li:nth-child(14)');
  样 = await 量(要量, '.card');
  check(!样.压.length && 样.横 <= 0 && 样.切 < 1, `${w}：任务多、名字长、一天跑好几次，也不压不出格`, [...样.压, 样.横, 样.切].slice(0, 8).join('；'));
  const 头卡 = await f.locator('.bus li').first().evaluate((li) => `${li.dataset.bad !== undefined}${li.querySelector('.kind').textContent}`);
  check(头卡 === 'true没跑成', `${w}：没成的小卡提到最前，写明没跑成`);
  await 拍('很多');

  const 压的 = [];
  for (const 点 of [0.3, 2.5, 6, 11.4, 17, 18.5, 23.8]) {
    await p.clock.setFixedTime(今天 + 点 * 时);
    写(脚本班([定('备份照片', 0.5, { 干: `现在 ${点} 点` })]));
    await 等('.kind', `现在 ${点} 点`);
    压的.push(...(await 量(要量, '.card')).压.map((x) => `${点} 点 ${x}`));
  }
  check(!压的.length, `${w}：一天里「现在」走到哪，都不压钟点、不压「今天」`, 压的.join('；'));

  写(脚本班([散('收推文', '每 5 分钟')]));
  await 等('.sum', '今天没有到点要跑的');
  check(!(await f.locator('.river').count()) && await f.locator('.bus li').count() === 1, `${w}：没有定点的就不摆发车牌`);
  写(班([]));
  await 等('.sum', '没有你自己的定时脚本');
  写({ 定时: null });
  await 等('.sum', '问不到系统');
  check(!(await f.locator('.card').count()), `${w}：一个都没有、问不到系统，各照实说`);
  await 拨到(f, '任务');
  check(!(await f.locator('.eg').count()) && (await f.locator('.sum').textContent()).includes('问不到系统'), `${w}：问不着系统时「任务」也不摆样例`);

  写(脚本班(平常)); // 一件任务都没有：这是他现在头一眼看到的样子
  await 等('.eg');
  const 空 = await 量('h2, .sum span, .eg h3, .eg .kind, .eg .run, .eg .flap, .eg .next span, .head em, .head span, .today, .hint, .sw button', '.card');
  check(!空.压.length && 空.横 <= 0 && 空.切 < 1 && await f.locator('.eg').count() === 3 && 空.总 === '还没有交代过到点要做的事',
    `${w}：一件任务都没有时三行样例，互不压、不出格`, [...空.压, 空.横, 空.切, 空.总].join('；'));
  const 左们 = await f.locator('.top h2, .sum, .card, .hint').evaluateAll((们) => 们.map((e) => e.getBoundingClientRect().left));
  check(左们.length === 4 && 左们.every((x) => Math.abs(x - 左们[0]) < 0.6), `${w}：名字、那句话、白卡、底下的提示，左边对成一条线`, 左们.join());
  const 数 = await f.locator('.sw button').evaluateAll((们) => 们.map((b) => b.textContent).join('｜'));
  check(数 === '任务｜脚本1', `${w}：脚本那一格带红数字，任务那一格什么都不带`, 数);
  await 拍('任务空');

  const 戳 = await f.locator('.river').evaluate(线碰字);
  check(!戳.length, `${w}：一天里哪个钟点，「现在」那条线都不碰样例的字`, 戳.slice(0, 6).join('；'));

  if (w !== 1440) return; // 排得开的那种样子只在零件库自己那一页：「现在」那条线从胶囊底下正中一路接到最后一行，中间不断
  写(脚本班(平常));
  await p.clock.setFixedTime(今天 + 11.4 * 时);
  await p.goto(new URL('/原型/零件/定时/D/index.html?nopolish', p.url()).href);
  await 拨到(p, '脚本');
  await p.locator('.river ol li:nth-child(3)').waitFor();
  const 线 = await p.evaluate(() => {
    const r = (e) => e.getBoundingClientRect(), 数 = (e, 样) => parseFloat(getComputedStyle(e, '::after')[样]);
    const 胶囊 = r(document.querySelector('.head .day em')), 天们 = [...document.querySelectorAll('.river ol .day')];
    const 段们 = [[胶囊.top, 胶囊.bottom + 数(document.querySelector('.head .day em'), 'height')],
      ...天们.map((e) => [r(e).top + 数(e, 'top'), r(e).bottom - 数(e, 'bottom')])];
    return { 断: Math.max(...段们.slice(1).map(([上], i) => 上 - 段们[i][1])), 偏: 胶囊.left + 胶囊.width / 2 - r(天们[0]).left - 数(天们[0], 'left') };
  });
  check(线.断 < 0.5 && Math.abs(线.偏) < 0.6, '排得开时：「现在」那条线从胶囊底下正中接下来，中间不断', `最大一处断开 ${线.断.toFixed(1)}，偏 ${线.偏.toFixed(1)}`);
};

const 点开 = async ({ w, p, f, 写, 等, 量, 拍, check }) => {
  await 等('.more');
  const 钮 = f.locator('.more'), 票 = f.locator('.ticket'), 开着 = () => 钮.getAttribute('aria-expanded');
  const 边 = () => f.locator('.river').evaluate((河) => { // 票的四边离白卡片边都是 8；票里的字左边在一条线上
    const r = (e) => e.getBoundingClientRect(), 卡 = r(河), 纸 = r(河.querySelector('.paper'));
    const 左们 = [...河.querySelectorAll('.paper h4, .paper p')].map((e) => r(e).left);
    return { 左: 纸.left - 卡.left, 右: 卡.right - 纸.right, 下: 卡.bottom - 纸.bottom, 歪: Math.max(...左们) - Math.min(...左们) };
  });
  check(await 钮.count() === 1 && await f.locator('.row[data-号] h3').textContent() === '写日报', `${w}：只有总控定的活能点开`);
  check(await f.locator('.row[data-号] .kind').textContent() === 自家.回们[0].话, `${w}：成了也写一句做成了什么`);
  await f.locator('.row[data-号] h3').click(); // 点这一行哪儿都行，不用对准小箭头
  await 等('.ticket');
  const 样 = await 量(`${要量}, .more, .paper h4, .paper p, .runs i, .runs time, .runs span, .copy`, '.card'), 缝 = await 边(), 字 = await 票.innerText();
  check(!样.压.length && 样.横 <= 0 && 样.切 < 1, `${w}：抽出来的票互不压、不出格，外面跟着长高`, [...样.压, 样.横, 样.切].join('；'));
  check(Math.abs(缝.左 - 8) < 0.5 && Math.abs(缝.右 - 8) < 0.5 && 缝.歪 < 0.5, `${w}：票两边离卡片边各 8，里面的字左边一条线`, JSON.stringify(缝));
  check(字.includes(自家.说过) && /你 \d+ 月 \d+ 日说的/.test(字), `${w}：写着你哪天怎么说的`, 字);
  check(/你昨天又改了\s+「改成十一点五十四吧」/.test(字), `${w}：后来怎么改的写在下面，原来那句还在`, 字);
  check(字.includes('昨天 23:54') && 字.includes('没成：额度用完了') && 字.indexOf('3 个项目') < 字.indexOf('2 个项目'), `${w}：最近几回哪回没成，新的在前`, 字);
  await 拍('点开');

  await 钮.focus();
  写(班([平常[0], { ...日报, 话: '过了一分钟' }, ...平常.slice(2)]));
  await 等('.kind', '过了一分钟');
  check(await 票.count() === 1 && await 开着() === 'true' && await 钮.evaluate((e) => e === document.activeElement), `${w}：每分钟重画一次，票还开着，键盘还停在原来那颗上`);
  await f.locator('.copy').click();
  await 等('.copy', '已复制');
  check(await p.evaluate(() => navigator.clipboard.readText()) === 自家.夹, `${w}：「复制位置」真的复制到了，点它不会把票收回去`);
  await 钮.press('Enter');
  await 票.waitFor({ state: 'detached' });
  check(await 开着() === 'false', `${w}：按回车收回去，收完就没了`);

  写(班([{ ...日报, 自家: { ...自家, 回们: [], 单错: '「能动哪几处」写的 ~/没有这个 找不到。要写新的文件夹，先建好' } }]));
  await 等('.kind', '活单写得不对');
  await 钮.click();
  await 等('.ticket', '找不到');
  const 坏样 = await 量('h3, .kind, .flap, .more, .paper h4, .paper p, .copy', '.card'), 坏缝 = await 边();
  check(!坏样.压.length && 坏样.切 < 1 && Math.abs(坏缝.下 - 8) < 0.5 && (await 票.innerText()).includes('还没跑过'),
    `${w}：活单改坏了、一回都没跑过，照实说；在最底下时离卡片底边也是 8`, [...坏样.压, 坏缝.下].join('；'));
  await 拍('活单坏了');
};

await 走查('定时', 班(平常), { '': 看一遍, '点开 ': 点开 }, { 间: { permissions: ['clipboard-read', 'clipboard-write'] } });

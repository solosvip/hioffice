// 「出问题了」接真数据（工单 27）：在「我的办公室」里翻到这一块看一遍：条从坏的那天拖到现在、叉在没成的那几天、复制给 AI 真的复制到了、
// 多了收起来、少见情形照实说、四种窗口大小互不压不出格（要先装浏览器控制工具，见 README）。
// 怎么说在 出问题规则.mjs，哪几样算在 看板/测试/test_出问题.py，都不用开浏览器。用法：node 原型/零件/测试/出问题真数据.mjs [--拍 <放图的文件夹>]
import { 走查 } from './走查底子.mjs';
import { 零点 } from '../共用/写法.js';

const 分 = 6e4, 时 = 36e5, 日 = 864e5;
// 钟由测试自己拨，停在图上一格（两周的千分之一，约 20 分钟）的开头：不然走到哪一刻全凭运气，线正好挪一格时会误报
const 格 = (14 * 日) / 1000, 这格 = Math.floor(Date.now() / 格) * 格, 换天 = 零点(这格) !== 零点(这格 + 15 * 分);
const 现在 = 换天 ? 这格 - 格 : 这格, 前 = (几天) => 现在 - 几天 * 日; // 后面要往后拨一刻钟看行不重画：拨过零点就换了日子，本来就该重画
const 圆 = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="5" fill="red"/></svg>';
const 图 = `data:image/svg+xml,${encodeURIComponent(圆)}`;
const 任务 = (名, 几次, 改) => ({ 号: `任务:${名}`, 类: '定时任务', 种: '没跑成', 名, 急: true, 从: 几次[0], 全名: `com.me.${名}`, 定点: true, 码: 1,
  话: '没有完成：找不到今天的接口', 几次, ...改 });
const 没人接 = (名, 几天, 改) => ({ 号: `事:${名}`, 类: '你答了的事', 种: '没人接', 名, 急: false, 从: 前(几天), 事号: '20261219-210000-hhhh', 项目: '读书笔记',
  窗口: '读书笔记-k1', 答: '选了「网页」', ...改 });
const 用完 = { 号: '用完了:grok:1', 类: 'AI 额度', 种: '用完了', 名: 'Grok', 急: false, 从: 前(0.2), 编号: 'grok', 图标: 图, 单色: false, 止: 现在 + 5.5 * 时 };
const 看着 = { 定时任务: 11, 你答了的事: 6, 'AI 额度': 4, 看板自己: 2 };
const 平常 = [任务('每周补刊', [前(9), 前(2)]), 没人接('划线导出成什么格式', 4), 用完];
const 长名 = '首屏方案的三个原型文件夹什么时候删，要不要先留一份压缩包放到备份盘里再说';
const 很多 = [任务('很早就坏了的那个任务', [前(23), 前(16), 前(9), 前(2)], { 话: '没有完成：'.repeat(20) }), 任务('com-some-very-long-task-name-without-breaks', [前(0.02)], { 话: '' }),
  没人接(长名, 13, { 答: `选了「${长名}」` }), ...[8, 7, 6, 5, 3].map((n) => 没人接(`第 ${n} 件`, n))];
const 要量 = 'h2, h3, .sum, .off, .kind, .face, .logo, .what, .bar, .age, .ask, .more, .axis span, .axis em', 约 = (a, c) => Math.abs(a - c) < 0.12;
const 有 = (毛病, 改 = {}) => ({ 出问题: { 看着, 毛病, 起时: {}, ...改 } });

await 走查('出问题', 有(平常), async ({ w, p, f, 写, 等, 量, 拍, check }) => {
  await 等('.rows > li:nth-child(3)');
  const 看 = async () => ({ ...await 量(要量, '.card', 19), ...await f.locator('html').evaluate((d) => {
    const r = (e) => e.getBoundingClientRect();
    return {
      题: d.querySelector('h2').textContent, 按钮: Math.min(...[...d.querySelectorAll('.ask')].map((e) => r(e).height)),
      行: [...d.querySelectorAll('.rows > li')].map((li) => {
        const 道 = r(li.querySelector('.track')), 宽 = 道.width - 2, 杠 = li.querySelector('.bar'), 条 = r(杠), 话 = li.querySelector('.what');
        const 叉们 = [...li.querySelectorAll('.miss')].map(r), 到天 = (px) => (px / 宽) * 14;
        return { 天: 到天(条.width), 最短: 到天(14), 贴右: Math.abs(条.right - (道.right - 2)), 早: 杠.hasAttribute('data-early'), 态: li.dataset.s,
          字断: 话.scrollWidth > 话.clientWidth, 叉: 叉们.map((e) => 14 - 到天(e.left - 道.left)), 叉出格: 叉们.some((e) => e.right > 道.right - 1),
          图: li.querySelector('.who img')?.naturalWidth > 0, 多久: li.querySelector('.age').textContent };
      }),
    };
  }) });
  await p.waitForTimeout(900);          // 条拖完
  let 样 = await 看();
  check(!样.压.length && 样.横 <= 0 && 样.切 < 1, `${w}：互不压、不出格、不横滚，内容没被切掉`, [...样.压, 样.横, 样.切].join('；'));
  check(样.总 === '3 样要管，另外 20 样好着：定时任务 10、你答了的事 5、AI 额度 3、看板自己 2', `${w}：顶上写明几样要管、别的都查过`, 样.总);
  check([9, 4, 0.2].every((n, i) => 约(样.行[i].天, Math.max(n, 样.行[i].最短)) && 样.行[i].贴右 < 1), `${w}：条从坏的那天拖到「现在」，长短就是几天`, 样.行.map((x) => x.天.toFixed(2)).join());
  check(样.行[0].叉.length === 2 && 约(样.行[0].叉[0], 9) && 约(样.行[0].叉[1], 2), `${w}：叉落在没成的那两回`, 样.行[0].叉.map((x) => x.toFixed(2)).join());
  check(样.行.map((x) => `${x.态} ${x.多久}`).join() === 'bad 9 天,warn 4 天,warn 4 小时' && 样.行.every((x) => x.图),
    `${w}：急的红、别的橙，写明多久，小人和图标都在`);
  check(样.按钮 >= 36, `${w}：按钮够大`, 样.按钮);
  await 拍('平常');
  await f.locator('.rows > li').nth(1).evaluate((li) => { li.记号 = true; });
  await f.locator('.ask').first().click();
  await 等('.ask', '已复制');
  const 贴 = await p.evaluate(() => navigator.clipboard.readText()).catch((e) => e.message);
  check(贴.includes('com.me.每周补刊') && 贴.includes('连着 2 回没跑成'), `${w}：点「复制给 AI」真的复制到了`, 贴);
  await p.clock.setFixedTime(现在 + 15 * 分);
  写(有([任务('每周补刊', [前(9), 前(2)], { 话: '换了一句' }), ...平常.slice(1)]));
  await 等('.what', '换了一句');
  check(await f.locator('.rows > li').nth(1).evaluate((li) => li.记号 === true), `${w}：过了一刻钟，没变的那行也不重画`);

  写(有(很多));
  await 等('.more', '还有 2 样');
  样 = await 看();
  check(样.行.length === 6 && !样.压.length && 样.横 <= 0, `${w}：多了先看六样；名字、报错再长也不压不出格`, 样.压.join('；'));
  check(样.行[0].早 && 约(样.行[0].天, 14) && 样.行[0].叉.length === 2 && 样.行[0].多久 === '23 天', `${w}：比两周还早坏的，条顶到最左，多久照实写`);
  check(!样.行[1].叉出格 && 约(样.行[1].天, 样.行[1].最短), `${w}：刚刚才没成的，叉不越过「现在」，条从叉的正中开始`);
  check(样.行.slice(3).every((x) => !x.字断), `${w}：说明写得下就写全，不管条从哪开始`);
  await 拍('很多');
  await f.locator('.more').click();
  await 等('.rows > li:nth-child(8)');
  // 等框真的跟上了再量，不定死等多久。头一回点开要跟两次：内容高了，外面把整块缩小一点；一缩里面变宽，边距跟着变大，又高一截。
  // 所以要框和台子一样宽（缩小那一步落定了）、又装得下里面，才算跟上；一直没跟上，下面那条照样报红，写明差几像素
  await p.waitForFunction(() => {
    const 框 = document.querySelector('#page-出问题 iframe'), 页 = 框.contentDocument.documentElement;
    return 框.offsetWidth === 框.parentElement.clientWidth && 页.scrollHeight <= 框.offsetHeight;
  }, null, { timeout: 5000 }).catch(() => {});
  样 = await 看();
  check(!样.压.length && 样.切 < 1 && await f.locator('.more').textContent() === '收起', `${w}：点开全看，框跟着长高`, [...样.压, 样.切].join('；'));

  写(有([]));
  await 等('.calm', '没有要你管的');
  样 = await 看();
  check(样.题 === '都好着' && 样.总.startsWith('一分钟看一遍：定时任务 11') && !(await f.locator('.time').isVisible()) && !样.压.length, `${w}：没事时说都好着，写明一直看着哪些`, 样.总);
  await 拍('没事');
  写(有([], { 看着: { 看板自己: 2 } }));
  await 等('.off:not([hidden])', '定时任务好没好不知道');
  写({ 出问题: undefined });
  await 等('.off:not([hidden])', '还没查完');
  check(await f.locator('h2').textContent() === '有没有出问题' && !(await f.locator('.calm').isVisible()), `${w}：问不到系统、还没查完，照实说，不装作都好着`);
}, async (b, viewport) => {
  const 场 = await b.newContext({ viewport, permissions: ['clipboard-read', 'clipboard-write'] });
  await 场.clock.setFixedTime(现在);
  return 场.newPage();
});

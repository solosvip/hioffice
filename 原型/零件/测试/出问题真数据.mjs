// 「出问题了」接真数据（工单 27、37）：在「我的办公室」里翻到这一块看一遍：条从坏的那天拖到现在、叉在没成的那几天、「现在」骑在线的正中、
// 复制给 AI 真的复制到了、多了收起来、少见情形照实说、四种窗口大小互不压不出格（要先装浏览器控制工具，见 README）。
// 怎么说在 出问题规则.mjs，哪几样算在 看板/测试/test_出问题.py，都不用开浏览器。用法：node 原型/零件/测试/出问题真数据.mjs [--拍 <放图的文件夹>]
import { 走查 } from './走查底子.mjs';
import { 零点 } from '../共用/写法.js';

const 分 = 6e4, 时 = 36e5, 日 = 864e5;
// 钟由测试自己拨，停在图上一格（两周的千分之一，约 20 分钟）的开头：不然走到哪一刻全凭运气，线正好挪一格时会误报
const 格 = (14 * 日) / 1000, 这格 = Math.floor(Date.now() / 格) * 格, 换天 = 零点(这格) !== 零点(这格 + 15 * 分);
const 现在 = 换天 ? 这格 - 格 : 这格, 前 = (几天) => 现在 - 几天 * 日; // 后面要往后拨一刻钟看行不重画：拨过零点就换了日子，本来就该重画
const 圆 = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="5" fill="red"/></svg>';
const 图 = `data:image/svg+xml,${encodeURIComponent(圆)}`;
const 任务 = (名, 几次, 改) => ({ 号: `任务:${名}`, 类: '定时脚本', 种: '没跑成', 名, 急: true, 从: 几次[0], 全名: `com.me.${名}`, 定点: true, 码: 1,
  话: '没有完成：找不到今天的接口', 几次, ...改 });
const 没人接 = (名, 几天, 改) => ({ 号: `事:${名}`, 类: '你答了的事', 种: '没人接', 名, 急: false, 从: 前(几天), 事号: '20261219-210000-hhhh', 项目: '读书笔记',
  窗口: '读书笔记-k1', 答: '选了「网页」', ...改 });
const 用完 = { 号: '用完了:grok:1', 类: 'AI 额度', 种: '用完了', 名: 'Grok', 急: false, 从: 前(0.2), 编号: 'grok', 图标: 图, 单色: false, 止: 现在 + 5.5 * 时 };
const 看着 = { 定时任务: 0, 定时脚本: 11, 你答了的事: 6, 'AI 额度': 4, 看板自己: 2 };
const 平常 = [任务('每周补刊', [前(9), 前(2)]), 没人接('划线导出成什么格式', 4), 用完];
const 长名 = '首屏方案的三个原型文件夹什么时候删，要不要先留一份压缩包放到备份盘里再说';
const 很多 = [任务('很早就坏了的那个任务', [前(23), 前(16), 前(9), 前(2)], { 话: '没有完成：'.repeat(20) }), 任务('com-some-very-long-task-name-without-breaks', [前(0.02)], { 话: '' }),
  没人接(长名, 13, { 答: `选了「${长名}」` }), ...[8, 7, 6, 5, 3].map((n) => 没人接(`第 ${n} 件`, n))];
const 要量 = 'h2, h3, .sum, .off, .kind, .face, .logo, .what, .bar, .age, .ask, .more, .axis span, .axis em', 约 = (a, c) => Math.abs(a - c) < 0.12;
const 有 = (毛病, 改 = {}) => ({ 出问题: { 看着, 毛病, 起时: {}, ...改 } });

await 走查('出问题', 有(平常), async ({ w, p, f, 写, 等, 量, 拍, check }) => {
  await 等('.rows > li:nth-child(3)');
  const 看 = async () => ({ ...await 量(要量, '.card', 19), ...await f.locator('html').evaluate((d) => {
    const r = (e) => e.getBoundingClientRect(), 露着 = (e) => !!e && r(e).width > 0;
    const 线们 = [...d.querySelectorAll('.row')].map((x) => { // 「现在」那根线，每一行画自己那一截
      const s = getComputedStyle(x, '::after'), 盒 = r(x);
      return { 中: 盒.right - parseFloat(s.right) - parseFloat(s.width) / 2, 上: 盒.top + parseFloat(s.top), 下: 盒.bottom - parseFloat(s.bottom) };
    });
    const 囊 = r(d.querySelector('.axis em')), 此刻 = 线们[0]?.中;
    const 挨着线 = [...d.querySelectorAll('.who h3, .kind, .age, .ask, .what')].filter((e) => {
      const 白 = e.matches('.what') ? parseFloat(getComputedStyle(e).paddingRight) : 0; // 说明两头各空一截，没有底色，不算字
      return 露着(e) && r(e).left < 此刻 + 1 && r(e).right - 白 > 此刻 - 1;
    });
    return {
      题: d.querySelector('h2').textContent, 按钮: Math.min(...[...d.querySelectorAll('.ask')].map((e) => r(e).height)),
      线: { 不正: Math.max(...线们.map((x) => Math.abs(x.中 - 此刻)), Math.abs((囊.left + 囊.right) / 2 - 此刻)), 断开: 线们.some((x, i) => i && x.上 > 线们[i - 1].下 + 0.5),
        离囊: 线们[0]?.上 - 囊.bottom, 压着: 挨着线.map((e) => e.className || e.textContent) },
      勾: 露着(d.querySelector('.calm svg')), 小人: [...d.querySelectorAll('.face')].some(露着),
      行: [...d.querySelectorAll('.rows > li')].map((li) => {
        const 道 = r(li.querySelector('.track .span')), 杠 = li.querySelector('.bar'), 条 = r(杠), 话 = li.querySelector('.what'), 标 = li.querySelector('.who img');
        const 叉们 = [...li.querySelectorAll('.miss')].map(r), 到天 = (px) => (px / 道.width) * 14;
        return { 天: 到天(条.width), 最短: 到天(14), 贴右: Math.abs(条.right - 此刻), 早: 杠.hasAttribute('data-early'), 态: li.dataset.s,
          字断: [话, ...话.children].some((e) => e.scrollWidth > e.clientWidth || e.scrollHeight > e.clientHeight + 1), 怎样: 话.firstChild.textContent,
          叉: 叉们.map((e) => 14 - 到天(e.left - 道.left)), 叉出格: 叉们.some((e) => e.right > 此刻 - 1),
          图: 露着(标) ? (标.naturalWidth ? '图' : '裂') : '', 多久: li.querySelector('.age').textContent };
      }),
    };
  }) });
  let 样 = await 看();
  check(!样.压.length && 样.横 <= 0 && 样.切 < 1, `${w}：互不压、不出格、不横滚，内容没被切掉`, [...样.压, 样.横, 样.切].join('；'));
  check(样.总 === '3 样要管，另外 20 样好着：定时脚本 10、你答了的事 5、AI 额度 3、看板自己 2', `${w}：顶上写明几样要管、别的都查过`, 样.总);
  check([9, 4, 0.2].every((n, i) => 约(样.行[i].天, Math.max(n, 样.行[i].最短)) && 样.行[i].贴右 < 1), `${w}：条从坏的那天拖到「现在」，长短就是几天`, 样.行.map((x) => x.天.toFixed(2)).join());
  check(样.行[0].叉.length === 2 && 约(样.行[0].叉[0], 9) && 约(样.行[0].叉[1], 2), `${w}：叉落在没成的那两回`, 样.行[0].叉.map((x) => x.toFixed(2)).join());
  check(样.行.map((x) => `${x.态} ${x.多久}`).join() === 'bad 9 天,warn 4 天,warn 4 小时', `${w}：急的红、别的橙，写明多久`);
  check(样.行.map((x) => x.图).join() === ',,图' && !样.小人, `${w}：额度那行用自己的图标，不画小人头像`, 样.行.map((x) => x.图).join());
  check(样.线.不正 <= 0.6 && !样.线.断开 && 样.线.离囊 <= 0 && !样.线.压着.length, `${w}：「现在」骑在线的正中，线从它底下一直垂到最后一行，不断、不压字和按钮`, JSON.stringify(样.线));
  check(样.按钮 >= 36, `${w}：按钮够大`, 样.按钮);
  await 拍('平常');
  await f.locator('.rows > li').nth(1).evaluate((li) => { li.记号 = true; });
  // 「已复制」只亮 1.6 秒，机器忙的时候等的人一眨眼就错过：先挂上记录再点，它头一句说的是什么都留着
  const 钮 = f.locator('.ask').first();
  await 钮.evaluate((e) => {
    e.说了 = new Promise((好) => { new MutationObserver(() => 好(e.textContent)).observe(e, { childList: true }); setTimeout(好, 30000, '点了没反应'); });
  });
  await 钮.click();
  const 说 = await 钮.evaluate((e) => e.说了), 贴 = await p.evaluate(() => navigator.clipboard.readText()).catch((e) => e.message);
  check(说 === '已复制' && 贴.includes('com.me.每周补刊') && 贴.includes('连着 2 回没跑成'), `${w}：点「复制给 AI」真的复制到了`, `${说}：${贴}`);
  await p.clock.setFixedTime(现在 + 15 * 分);
  写(有([任务('每周补刊', [前(9), 前(2)], { 话: '换了一句' }), ...平常.slice(1)]));
  await 等('.what', '换了一句');
  check(await f.locator('.rows > li').nth(1).evaluate((li) => li.记号 === true), `${w}：过了一刻钟，没变的那行也不重画`);

  写(有(很多));
  await 等('.more', '还有 2 样');
  样 = await 看();
  check(样.行.length === 6 && !样.压.length && 样.横 <= 0 && !样.线.压着.length, `${w}：多了先看六样；名字、报错再长也不压不出格，不从「现在」那根线底下钻过去`,
    [...样.压, ...样.线.压着].join('；'));
  check(样.行[0].早 && 约(样.行[0].天, 14) && 样.行[0].叉.length === 2 && 样.行[0].多久 === '23 天', `${w}：比两周还早坏的，条顶到最左，多久照实写`);
  check(样.行[0].怎样 === '连着 4 回没跑成，2 回在两周以前' && 样.行[1].怎样 === '上回没跑成', `${w}：说 4 回、图上只有两个叉的，写明另外 2 回在两周以前`, 样.行[0].怎样);
  check(!样.行[1].叉出格 && 约(样.行[1].天, 样.行[1].最短), `${w}：刚刚才没成的，叉不越过「现在」，条从叉的正中开始`);
  check(样.行.slice(3).every((x) => !x.字断), `${w}：说明写得下就写全，不管条从哪开始`);
  await 拍('很多');
  await f.locator('.more').click();
  await 等('.rows > li:nth-child(8)');
  样 = await 看();
  check(!样.压.length && 样.切 < 1 && await f.locator('.more').textContent() === '收起', `${w}：点开全看，框跟着长高`, [...样.压, 样.切].join('；'));

  写(有([]));
  await 等('.calm', '没有要你管的');
  样 = await 看();
  check(样.题 === '都好着' && 样.总.startsWith('一分钟看一遍：定时脚本 11') && !(await f.locator('.time').isVisible()) && !样.压.length, `${w}：没事时说都好着，写明一直看着哪些`, 样.总);
  check(样.勾 && !样.小人, `${w}：没事时一个安静的勾，也不画小人`);
  await 拍('没事');
  写(有([], { 看着: { 看板自己: 2 } }));
  await 等('.off:not([hidden])', '定时任务和脚本好没好不知道');
  写({ 出问题: undefined });
  await 等('.off:not([hidden])', '还没查完');
  check(await f.locator('h2').textContent() === '有没有出问题' && !(await f.locator('.calm').isVisible()), `${w}：问不到系统、还没查完，照实说，不装作都好着`);
}, { 间: { permissions: ['clipboard-read', 'clipboard-write'] }, 先: (p) => p.clock.setFixedTime(现在) });

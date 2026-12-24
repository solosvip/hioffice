// 早会右边那栏、顶上那一叠分得清谁在忙、谁闲着，能「切过去」（工单 41、42）：在画面里真点一遍的几段。由 真数据早会.mjs 走。
// 「切过去」的请求由走查拦下来自己回，不真叫。老样例（看不出谁在忙）的画面要和原来一个样
import { 样例, 忙闲样例 } from './早会底子.mjs';

const 拷 = (改) => { const s = 忙闲样例(); 改(s); return s; };
const 组 = (s, 名) => s.组.find((g) => g.名 === 名);
const 只摆 = { 只要会场: true, 只摆: true }; // 只看字和按钮，小人不画

const 点开 = (f, 名) => f.click(`.side .card[data-id="${名}"] .c-open`);
const 回全部 = (f) => f.click('.side .back');
const 第二个数 = (f) => f.evaluate(() => document.querySelectorAll('.side .b-kpis .k')[1].innerText.replace(/\s+/g, ''));
const 小牌 = (f) => f.evaluate(() => { const s = document.querySelector('.side .pb-head .st'); return [s.textContent, s.dataset.state]; });
const 行 = (f) => f.evaluate(() => [...document.querySelectorAll('.side .pb-pp')].map((li) => (
  [li.dataset.key, ...['.pb-r', '.pp-why', '[data-go]'].map((q) => li.querySelector(q)?.textContent ?? '')])));
const 等你行 = (f) => f.evaluate(() => [...document.querySelectorAll('.side .pb-need')].map((r) => (
  [[...r.querySelector('small').children].map((e) => e.textContent).join(' · '), r.querySelector('.go')?.textContent ?? ''])));
// 时间放不下、折到了下一行的那几行：中间那个点画在时间左边，要落在框外面、被裁掉，不能吊在上一行的末尾
const 折行的 = (f) => f.evaluate(() => [...document.querySelectorAll('.side .pb-need small')].flatMap((s) => {
  const [谁, 时] = [...s.children].map((e) => e.getBoundingClientRect()), 框 = s.getBoundingClientRect();
  if (时.top < 谁.bottom - 1) return [];
  return [Math.abs(时.left - 框.left) < 0.5 && getComputedStyle(s).overflowX === 'hidden' && !s.textContent.includes('·')];
}));
// 顶上四个数（和底下那几个字）各离自己右边那道竖线多远
const 离竖线 = (f) => f.evaluate(() => [...document.querySelectorAll('.side .b-kpis .k')].map((k) => {
  const 字右 = ['.v', '.l'].map((q) => { const r = new Range(); r.selectNodeContents(k.querySelector(q)); return r.getBoundingClientRect().right; });
  return Math.round((k.getBoundingClientRect().right - Math.max(...字右)) * 10) / 10;
}));
const 新添的 = (f) => f.evaluate(() => ['.c-dots', '[data-go]', '[data-live]', '[data-hollow]', '.pp-why', '.pp-miss']
  .map((q) => document.querySelectorAll(q).length));

// 拦下「切过去」：叫了谁记下来，等走查说回什么才回（空的是切成了）
async function 拦下(page) {
  const 叫过 = [], 挂着 = [];
  await page.route('**/api/people/show', (r) => { 叫过.push(r.request().postDataJSON().名); 挂着.push(r); });
  return {
    叫过,
    async 等叫到(几次) { for (let i = 0; i < 100 && 叫过.length < 几次; i++) await new Promise((好) => setTimeout(好, 30)); },
    回: (错) => 挂着.shift().fulfill({ json: 错 ? { 错 } : {} }),
  };
}

async function 右边怎么写({ f, eq, check, 推, 停稳, 换大小, 拍 }) {
  await 推(忙闲样例());
  eq(await 第二个数(f), '2/10AI在忙', '看得出忙闲：第二个数写几个在忙、一共几个；问着你的只算「等你」，不重复算进在忙');
  const 点 = () => f.evaluate(() => Object.fromEntries([...document.querySelectorAll('.side .card')].map((c) => (
    [c.dataset.id, [...c.querySelectorAll('.c-dots .dot')].map((d) => d.dataset.status).join(' ')]))));
  eq(await 点(), {
    音乐盒: 'waiting working', 相册: 'waiting working waiting waiting', 读书笔记: 'waiting', 记账本: 'error', 小工具: 'idle', 天气调研: 'done',
  }, '卡片上项目名旁边一人一个点，照状态上色');
  const 栏们 = await f.evaluate(() => [...document.querySelectorAll('.side .cols .col')].map((c) => (
    [c.querySelector('h3 b').textContent, [...c.querySelectorAll('.card')].map((x) => x.dataset.id).sort().join()])));
  eq(栏们.map((x) => x[0]), ['在等你', '停住了', '在岗'], '停住了的组单提一栏，在「在等你」和「在岗」之间');
  eq([栏们[1][1], 栏们[2][1].includes('记账本')], ['记账本', false], '停住了那栏就是停住的那一组，「在岗」里不再有它');
  await 拍('忙闲-全部');
  const 头 = () => f.evaluate(() => document.querySelector('.side .pb-head small').textContent);
  await 点开(f, '小工具');
  await 停稳();
  check(/^\d+F · [^·]+有动静$/.test(await 头()), '没分过类的项目，卡头只写几楼和多久前有动静，不写「没分类」', await 头());
  await 回全部(f);

  await 点开(f, '记账本');
  await 停稳();
  eq(await 小牌(f), ['停住了', 'stuck'], '项目名旁的小牌照这组的样子上色：停住了是红的');
  eq(await 行(f), [['记账本-e5', '停住了 · 26 分钟', '5 小时的额度用完了，16:40 清零', '切过去']], '停住的：停了多久、为什么，切得过去');

  await 回全部(f);
  await 点开(f, '相册');
  await 停稳();
  eq(await 行(f), [
    ['相册-a1', '等你 · 21 分钟', '', '切过去'], ['相册-b2', '在忙 · 13 分钟', '', '切过去'], ['相册-c3', '等你 · 9 分钟', '', '切过去'],
    ['相册-d4', '等你点头 · 4 分钟', '想做一件事，等你准不准', '切过去'],
  ], '谁在做：每行写怎样了多久，等点头的写为什么，切得过去的有按钮');
  eq(await 等你行(f), [['高危相册-a1 在等你 · 21 分钟前', '查看'], ['相册-c3 在等你 · 9 分钟前', '查看'], ['相册-d4 等你点头 · 4 分钟前', '切过去']],
    '停在终端里等点头的那件：按钮是「切过去」，别的照旧「查看」');
  const 宽 = await f.evaluate(() => [...document.querySelectorAll('.side .pb-need .go')].map((b) => b.offsetWidth));
  eq(宽, [80, 80, 80], '这几个按钮一样宽');
  await 拍('忙闲-相册');
  eq(await 折行的(f), [], '平常的窗口：谁在等、等了多久写在一行里');
  await 换大小([960, 640]);
  const 折 = await 折行的(f);
  check(折.length > 0 && 折.every(Boolean), '窄窗里时间折到下一行，行尾不剩一个孤零零的点', 折);
  await 换大小([1440, 900]);

  // 超过六个人、里面有看不出忙闲的
  await 回全部(f);
  await 推(拷((s) => {
    const g = 组(s, '相册'), 底 = g.人[1];
    for (const i of [5, 6, 7, 8]) g.人.push({ ...底, 名: `相册-x${i}`, 状态: i === 5 ? '在岗' : '在忙', 忙: i === 5 ? null : true, 组长: false });
  }));
  const 多 = await f.evaluate(() => {
    const c = document.querySelector('.side .card[data-id="相册"]'), 点们 = [...c.querySelectorAll('.c-dots .dot')];
    return [点们.map((d) => (getComputedStyle(d).backgroundColor === 'rgba(0, 0, 0, 0)' ? '空' : '实')).join(''), c.querySelector('.c-dots em')?.textContent];
  });
  eq(多, ['实实实实空实', '+2'], '最多画六个，再多写 +N；看不出忙闲的那个画空心的');

  // 人都在忙、数都到两位：最窄的窗口里也不压到旁边的竖线
  await 换大小([960, 640], 拷((s) => {
    for (const g of s.组) for (const p of [...g.人]) { Object.assign(p, { 状态: '在忙', 忙: true }); if (g.名 === '相册') g.人.push({ ...p, 名: `${p.名}-又`, 组长: false }); }
    s.今天 = { 定了: 28, 做完: 28 };
  }));
  eq(await 第二个数(f), '10/14AI在忙', '全报在忙的时候，问着你的那四个还是只算「等你」');
  const 离 = await 离竖线(f);
  check(离.length === 4 && 离.every((n, i) => n >= (i < 3 ? 7.5 : -0.5)), `窄窗里「${await 第二个数(f)}」和旁边几个数都不压到竖线`, 离);
  await 换大小([1440, 900]);
}

async function 老样例照旧({ page, f, eq, check, 推, 停稳 }) {
  await 推(样例());
  eq([await 第二个数(f), await 新添的(f)], ['10个AI在岗', [0, 0, 0, 0, 0, 0]], '看不出谁在忙：还写几个在岗，不多圆点和按钮');
  eq(await f.evaluate(() => document.querySelectorAll('.side .col[data-col="stuck"]').length), 0, '没有停住的，这一栏整个不出现');
  await 点开(f, '相册');
  await 停稳();
  const 写的 = (await 行(f)).map((r) => r[1]);
  check(写的.length === 4 && 写的.every((t) => t === '等你' || t === '在岗'), '项目看板每行还是那两个字，不写多久', 写的.join('、'));
  eq(await 新添的(f), [0, 0, 0, 0, 0, 0], '项目看板里也一样都不多');
  // 看得出忙闲的那份，和看板一断开就不拿旧的冒充：按钮全收掉
  await 推(忙闲样例());
  await page.evaluate(() => window.__断());
  await 停稳();
  eq([(await 新添的(f)).slice(0, 2), (await 行(f)).map((r) => r[1])], [[0, 0], ['在岗', '在岗', '在岗', '在岗']], '和看板断开：都写在岗，不给切');
}

// 右边那栏点「切过去」用的几样：打开相册那组（只看右边，不等会场里的小人走完）
async function 开相册看按钮({ page, f, 推, 推到 }) {
  const 切 = await 拦下(page);
  const 钮 = (选) => f.evaluate((选) => {
    const b = document.querySelector(选);
    return [b.textContent, b.getAttribute('aria-busy'), b.getAttribute('aria-disabled')];
  }, 选);
  const 话 = () => f.evaluate(() => [...document.querySelectorAll('.side .pp-miss')].map((m) => (
    [m.closest('.pb-need') ? '在等你' : m.closest('.pb-pp').dataset.key, m.getAttribute('role'), m.textContent])));
  const 切完 = (选) => 推到((选) => !document.querySelector(选).hasAttribute('aria-busy'), 选);
  await 推(忙闲样例());
  await 点开(f, '相册');
  return { 切, 钮, 话, 切完 };
}

async function 右边切过去(场) {
  const { f, eq, 走 } = 场;
  const { 切, 钮, 话, 切完 } = await 开相册看按钮(场), 行钮 = '.side .pb-pp[data-key="相册-b2"] .pp-go';
  await f.click(行钮);
  await 切.等叫到(1);
  eq([切.叫过, await 钮(行钮)], [['相册-b2'], ['正在切', 'true', 'true']], '点「切过去」：叫对了名字，按钮写正在切');
  await f.click(行钮, { force: true });
  await 走(0.3);
  eq(切.叫过.length, 1, '正在切的时候再点不算');
  await 切.回('那个窗口刚关了');
  await 切完(行钮);
  eq([await 话(), await 钮(行钮)], [[['相册-b2', 'alert', '那个窗口刚关了']], ['切过去', null, null]], '没切成：那句话写在点的那一行底下');
}

async function 在等你那行切过去(场) {
  const { f, eq } = 场;
  const { 切, 话, 切完 } = await 开相册看按钮(场), 事钮 = '.side .pb-need .go[data-go]';
  const 切一回 = async (几次, 错) => { await f.click(事钮); await 切.等叫到(几次); await 切.回(错); await 切完(事钮); };
  await 切一回(1, '系统在问许不许');
  eq([切.叫过, await 话()], [['相册-d4'], [['在等你', 'alert', '系统在问许不许']]], '从「在等你」那行切的，话写在那一行，不在他自己那行再写一遍');
  await 切一回(2);
  eq(await 话(), [], '再切成了：那一句收掉');
  await 切一回(3, '系统在问许不许');
  await 回全部(f);
  await 点开(f, '相册');
  eq(await 话(), [], '换一组再回来，上回没切成的话不留着');
}

async function 一叠分忙闲({ page, f, eq, 推, 推到, 拍 }) {
  const 切 = await 拦下(page);
  const 点头最久 = (s) => { for (const g of s.组) for (const w of g.在等你) { w.急 = false; w.高危 = false; if (w.去) w.从 -= 864e5; } };
  const 前 = () => f.evaluate(() => {
    const c = document.querySelector('.w-card[data-front]');
    return [c.querySelector('.w-tx b').textContent.replace(/ · .*/, ''), [...c.querySelectorAll('button')].filter((b) => !b.hidden).map((b) => b.textContent),
      c.querySelector('.w-n').hidden ? '' : c.querySelector('.w-n').textContent];
  });
  const 开过 = () => f.evaluate(() => window.__ans.log.map((x) => x[0].slice(-4)));
  await 推(拷(点头最久));
  eq(await 前(), ['相册-d4 等你点头', ['切过去', '下一个'], '共 5 件'], '等点头的排在最前：写切过去，自己带「下一个」');
  await 拍('忙闲-一叠');
  await f.click('.w-card[data-front] .go');
  await 切.等叫到(1);
  eq([切.叫过, (await 前())[1], await 开过()], [['相册-d4'], ['正在切', '下一个'], []], '点它：去切，不开答题面板');
  await 切.回();
  await 推到(() => !document.querySelector('.w-card [aria-busy]'));

  await f.click('.w-card[data-front] [data-next]');
  eq([await 前(), await 开过()], [['读书笔记-j0 在等你', ['查看'], '共 5 件'], []], '从它翻过去：露出后一张，不替你打开');
  await f.click('.w-card[data-front] [data-open]');
  const 翻到 = [];
  for (let i = 0; i < 4; i++) {
    await f.click('.w-card[data-front] [data-next]');
    翻到.push((await 前())[0]);
  }
  eq([翻到, (await 开过()).length], [['音乐盒-f6 在等你', '相册-a1 在等你', '相册-c3 在等你', '读书笔记-j0 在等你'], 5],
    '「下一个」只在能在这里答的之间转，不翻到要去点头的那件');

  // 只剩一件要去点头的、又切不过去：不露按钮
  await f.evaluate(() => window.__ans.close());
  await 推(拷((s) => {
    for (const g of s.组) g.在等你 = g.在等你.filter((w) => w.去);
    组(s, '相册').人.find((p) => p.名 === '相册-d4').能去 = false;
  }));
  await 推到(() => document.querySelectorAll('.w-card').length === 1);
  eq([await 前(), await f.evaluate(() => document.querySelector('.w-card[data-front]').hasAttribute('data-stuck'))],
    [['相册-d4 等你点头', [], ''], true], '切不过去的：只说在等你点头，没有按钮');
}

export const 忙闲右边的段 = {
  右边怎么写: [只摆, 右边怎么写], 老样例照旧: [只摆, 老样例照旧], 右边切过去: [只摆, 右边切过去], 在等你那行切过去: [只摆, 在等你那行切过去],
  一叠分忙闲: [只摆, 一叠分忙闲],
};

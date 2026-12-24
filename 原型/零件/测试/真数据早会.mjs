// 早会接真数据（工单 20）的走查：自己起小服务发 原型/，用假的推送替掉看板服务和答题面板，在「我的办公室」里点一遍（要装好的浏览器控制工具）。
// 拆成互不相干的几段同时走（分段.mjs），会场的钟由测试推，不等小人真的从门里走完一趟（早会底子.mjs）。没过的当场拍一张。
// 在仓库根目录运行：node 原型/零件/测试/真数据早会.mjs（只跑规则：--只规则；只走「会场画得多勤」：--画几帧；只走几段：--段=<段名,段名>；
// 分给几台机器：--第=1/2；每种画面都存图：--截图=<目录>）
import { 分段走 } from '../../办公楼/测试/分段.mjs';
import { 成段, 样例, 大小们 } from './早会底子.mjs';
import { 规则 } from './早会规则.mjs';
import { 忙闲规则, 忙闲的段 } from './早会忙闲.js';
import { 名字牌的段 } from './名字牌压人.js';
import { 会场换人的段 } from './会场换人.js';
import { 画几帧的段 } from './会场画几帧.js';
import { 忙闲右边的段 } from './早会忙闲右边.js';

const 字 = (f) => f.evaluate(() => document.body.innerText);
const 栏头 = (f) => f.evaluate(() => [...document.querySelectorAll('.side .col h3')].map((h) => h.textContent.trim()));
const 现在 = (f) => f.evaluate(() => {
  const { meeting, waits, side } = window.__m;
  return {
    seats: meeting.seats.length, badge: Object.fromEntries(meeting.seats.map((s) => [s.g.id, s.boss.badge.visible])),
    speaker: meeting.speaker, order: waits.order.map((id) => id.slice(-4)), shown: side.current,
  };
});
const 点开 = (f, 组) => f.click(`.side .card[data-id="${组}"] .c-open`);
const 点开的那件 = (f) => f.evaluate(() => [window.__ans.log.at(-1)?.[0].slice(-4), window.__m.answer.current?.slice(-4), window.__m.meeting.speaker]);

async function 进来({ page, f, check, eq, 推, 停稳, 拍 }) {
  check((await 字(f)).includes('正在接上看板'), '快照还没到：写明在接');
  eq(await 栏头(f), ['在等你还没接上', '在岗还没接上', '刚刚还没接上'], '快照还没到：三栏都不写 0、不说「没有人」');
  eq(await f.evaluate(() => [window.__m.model.groups.length, ...['.seat', '.demo, .polish'].map((q) => document.querySelectorAll(q).length)]),
    [0, 0, 0], '没有示例数据，没有演示按钮和「调一调」');
  const 整页 = await page.evaluate(() => {
    const 会 = document.querySelector('#scene iframe').getBoundingClientRect();
    const 签 = [...document.querySelectorAll('.tab b')].filter((e) => getComputedStyle(e).opacity === '1').map((e) => e.textContent).join();
    return [签, document.querySelectorAll('a').length,
      会.width === innerWidth && 会.height === innerHeight, document.documentElement.scrollHeight <= innerHeight];
  });
  eq(整页, ['进行中,动态,用量,出问题,定时', 0, true, true], '我的办公室：早会铺满整窗，边上五张标签，不用往下滚，没有开发用的链接');

  await 推(样例());
  const s = await 现在(f);
  eq([s.seats, s.order], [6, ['aaaa', 'bbbb', 'dddd', 'cccc']], '六个项目都站着；顶上那一叠按急的在前');
  eq(['音乐盒', '相册', '记账本', '小工具'].map((id) => s.badge[id]), [true, true, false, false], '在等你的头顶挂「!」，在岗的不挂牌子');
  const cols = await f.evaluate(() => [...document.querySelectorAll('.side .col')].map((c) => [
    c.querySelector('h3 b').textContent, c.querySelectorAll('.card').length,
  ]));
  eq(cols, [['在等你', 3], ['在岗', 3], ['刚刚', 0]], '侧栏两栏：在等你、在岗');
  eq(await f.evaluate(() => [...document.querySelectorAll('.side .cols h3 .n')].map((n) => n.textContent)), ['3 组', '3 组'],
    '两栏标题数的是组，写明单位：和上面的「几件」「几个 AI」分得清');
  eq(await f.evaluate(() => [...document.querySelectorAll('.side .b-kpis .k')].map((k) => k.innerText.replace(/\s+/g, ''))),
    ['4件在等你', '10个AI在岗', '2件今天定了', '1件今天交回'], '今天四个数');
  const [shownClock, beijingClock] = await f.evaluate(async () => {
    const { beijing } = await import('../../../办公楼/office/feed.js');
    return [document.querySelector('.side .t-clock').textContent, beijing(Date.now()).时分];
  });
  eq(shownClock, beijingClock, '时间按北京时间');
  const banned = ['停了', '停住', '好久没动', '在干活', '空闲', '等组长', '工作时长', '总工时', '快进一步', '切过去', 'papyrus'];
  const body = await 字(f);
  eq(banned.filter((w) => body.includes(w)), [], '画面上没有猜出来的状态、工时和示例内容');
  await 拍('1-进来');
  const 环 = await f.evaluate(() => {
    const i = document.body.appendChild(document.createElement('i'));
    i.style.color = 'var(--st-waiting)';
    const 橙色 = getComputedStyle(i).color, 段 = document.querySelector('.side .card[data-id="相册"] .ring circle[data-s="you"]');
    i.remove();
    return 段 ? getComputedStyle(段).stroke === 橙色 : '卡片的环上没有等你那一段';
  });
  eq(环, true, '卡片上的环：等你的那一段是橙的');

  // 环里的字不挤到环上：换一个十二段做完十段的项目（上下都是两位数），和一位数的几个一起量
  const 长计划 = 样例(), 长组 = 长计划.组.find((g) => g.名 === '相册'), 头段 = 长组.总计划[0];
  长组.总计划 = Array.from({ length: 12 }, (_, i) => ({ ...头段, 名: `第 ${i + 1} 段`, 态: i < 10 ? '做完' : '没做', 问答态: null, 等你: 0 }));
  await 推(长计划);
  await 停稳();
  const 环们 = await f.evaluate(() => [...document.querySelectorAll('.side .card .c-ring')].map((c) => {
    const s = c.querySelector('svg'), o = s.querySelector('circle'), 字 = c.querySelector('.ring-n');
    const 内 = (2 * o.r.baseVal.value - parseFloat(getComputedStyle(o).strokeWidth)) * (s.getBoundingClientRect().width / s.viewBox.baseVal.width);
    return [字.textContent, Math.round((内 - 字.getBoundingClientRect().width) * 5) / 10, getComputedStyle(o).strokeLinecap];
  }));
  check(环们.some(([字]) => 字 === '10/12') && 环们.every(([, 边, 头]) => 边 >= 3 && 头 === 'butt'),
    '环里的字离环两边都至少 3 像素（两位数也不挤），段和段之间的缝不被圆头盖住', JSON.stringify(环们));
  await 推(样例());
  await 停稳();

  await 点开(f, '相册'); // 点一组看项目看板
  await 停稳();
  const rows = await f.evaluate(() => [...document.querySelectorAll('.side .pb-it')].map((r) => (
    `${r.querySelector('b').textContent} ${r.querySelector('.pb-r').textContent}`)));
  eq(rows, ['能存照片 2/2 件', '找得到 等你 1 件', '分享出去 0/2 件'], '总计划一段一行，写做完几件/一共几件；问答台上在等你的那段写「等你 N 件」');
  const 橙 = await f.evaluate(() => {
    const c = (e) => getComputedStyle(e), 行 = document.querySelector('.side .pb-it[data-s="you"]');
    const 色 = (令牌) => {
      const i = document.body.appendChild(document.createElement('i'));
      i.style.color = `var(${令牌})`;
      const v = c(i).color;
      i.remove();
      return v;
    };
    return [c(行.querySelector('.pb-r')).color === 色('--ink-heed'), document.querySelector('.side .track i[data-s="you"]') !== null];
  });
  eq(橙, [true, true], '等你的那段是橙的：行尾的字、分段进度条');
  const 快满 = 样例();
  Object.assign(快满.组.find((g) => g.名 === '相册').总计划[1], { 问答态: '在做', 等你: 0, 做完: 38, 一共: 39 });
  await 推(快满);
  await 停稳();
  // 照画出来的像素数：最右边那一截和最左边（做完的颜色）不一样的有几个像素
  const 图 = (await f.locator('.side .track i').nth(1).screenshot()).toString('base64');
  const 浅 = await page.evaluate(async (图) => {
    const img = new Image();
    img.src = `data:image/png;base64,${图}`;
    await img.decode();
    const 布 = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }).getContext('2d');
    布.drawImage(img, 0, 0);
    const 行 = 布.getImageData(0, Math.floor(img.height / 2), img.width, 1).data, 点 = (x) => [...行.slice(x * 4, x * 4 + 3)];
    const 满 = 点(8), 差 = (x) => 点(x).reduce((n, v, i) => n + Math.abs(v - 满[i]), 0);
    let n = 0;
    for (let x = img.width - 1; x > 8 && 差(x) > 24; x -= 1) n += 1; // 从右头往左数和做完那一截颜色不一样的
    return n / devicePixelRatio;
  }, 图);
  check(浅 >= 4.5, '快做完的那一格也留得出一截浅色（至少 6 像素）', `${浅}`);
  await 推(样例());
  await 停稳();
  const board = await f.evaluate(() => {
    const count = (q) => document.querySelectorAll(`.side ${q}`).length, go = document.querySelector('.side .pb-go');
    return {
      waits: count('.pb-need'), risk: count('.pb-need[data-risk]'), people: count('.pb-pp'), decided: count('.pb-dec li'), recent: count('.pb-news'),
      go: go.textContent.trim(), href: decodeURIComponent(go.getAttribute('href')), target: go.target,
    };
  });
  const 长话 = 样例();
  长话.组.find((g) => g.名 === '相册').定过的事[0].话 = `${'导出照片时要不要顺手带上拍摄地点和时间：'.repeat(4)}选了「都带上」`;
  await 推(长话);
  await 停稳();
  const 定 = await f.evaluate(() => [...document.querySelectorAll('.side .pb-dec li span')].map((s) => [s.offsetHeight, s.title === s.textContent])[0]);
  check(定[0] <= 42 && 定[1], '「最近定过的事」一条最多两行，停上去看全', `${定}`);
  await 推(样例());
  await 停稳();
  eq(board, { waits: 2, risk: 1, people: 4, decided: 1, recent: 3, go: '去 3F 看看 →', href: '../../../办公楼/office.html#相册', target: '_top' },
    '项目看板：两件在等你（一件高危）、四个人、定过的事、最近做好的、去那一层楼在最外层打开');
  eq((await 现在(f)).speaker, '相册', '点哪组哪组上台');
  eq(await f.evaluate(() => ['decided', 'recent'].map((k) => document.querySelector(`.side [data-sec="${k}"] h3`).textContent)),
    ['最近定过的事', '最近做好的'], '这两栏只给最近几条，标题上不写数（写了像是一共这么多件）');
  await 拍('2-项目看板');
}

async function 开着看板来新快照({ f, check, eq, 推, 停稳, 走 }) {
  await 推(样例());
  await 点开(f, '相册');
  await 停稳();
  const long = 样例();
  const one = '做地图上的缩略图：先把照片按拍摄地点分组，每个地点挑一张最清楚的当封面，放大以后再一张张铺开；缩放的时候封面要跟着换，不能闪，也不能把原图整张读进来。';
  long.组.find((g) => g.名 === '相册').人[1].在做 = one.repeat(2); // 两百字上下，三行放不下
  await 推(long);
  const second = () => f.evaluate(() => {
    const li = [...document.querySelectorAll('.pb-pp')][1], tx = li.querySelector('.pp-do');
    return { over: li.classList.contains('over'), more: li.querySelector('.pp-more').textContent, height: tx.clientHeight };
  });
  const clamp = await second();
  await f.click('.pb-pp:nth-child(2) .pp-more');
  const full = await second();
  check(clamp.over && clamp.height <= 62 && full.more === '收起' && full.height > clamp.height, '「在做」太长收成三行，点开看全', `${clamp.height} → ${full.height}`);

  // 不掉台、不回顶、展开的不收起、没人挪地方
  await 停稳();
  await f.evaluate(() => { document.querySelector('.side').scrollTop = 160; });
  const places = () => f.evaluate(() => window.__m.meeting.seats.map((x) => {
    const p = x.boss.root.position;
    return [x.g.id, +p.x.toFixed(2), +p.z.toFixed(2)];
  }));
  const before = await places();
  const book = long.组.find((g) => g.名 === '记账本');
  book.现在做 = book.人[0].在做 = '导出表格的金额对齐好了';
  await f.evaluate((s) => window.top.__推(s), long);
  await 走(0.8);
  const kept = await f.evaluate(() => [
    document.querySelector('.side').scrollTop, window.__m.side.current, window.__m.meeting.speaker,
    document.querySelectorAll('.pp-do[data-open]').length,
  ]);
  eq(kept, [160, '相册', '相册', 1], '新快照来了：侧栏不滚回顶、还是这组、台上的人不下台、展开的不收起');
  eq(await places(), before, '组和人没变：一个人都不挪');
  await f.click('.side .pb-go', { trial: true });
  await f.click('[data-back]');
  await 点开(f, '小工具');
  check((await 字(f)).includes('这个项目还没有总计划'), '没开进度的项目写明还没有总计划');
  await f.click('[data-back]');

  // 一组走了、来了一组
  const moved = 样例();
  moved.组 = [...moved.组.filter((g) => g.名 !== '天气调研'), { ...moved.组.find((g) => g.名 === '小工具'), 名: '植物日记', 楼: 8 }];
  await f.evaluate(() => window.__m.open('天气调研'));
  await 推(moved);
  eq(await f.evaluate(() => [window.__m.meeting.seats.map((x) => x.g.id).sort().join(), window.__m.side.current, window.__m.meeting.speaker]),
    [['小工具', '植物日记', '相册', '记账本', '读书笔记', '音乐盒'].sort().join(), null, null], '组走了、来了：座位跟着换，正看着的那组走了就回到全部');
}

// 查看、交一件接着下一件、都交完就关
async function 答题({ f, check, eq, 推, 停稳, 走, 推到, 换大小, 拍 }) {
  await 推(样例());
  await f.click('.w-card[data-front] [data-open]');
  await 停稳();
  eq(await 点开的那件(f), ['aaaa', 'aaaa', '音乐盒'], '点最前那张「查看」：开答题面板，这组上台');
  eq(await f.evaluate(() => window.__ans.log.at(-1)[1]), { 项目: '音乐盒', 楼: 6, 窗口: '音乐盒-f6' }, '面板拿到项目、楼、窗口');
  const fit = await f.evaluate(() => {
    const B = window.__ans.bounds(), w = document.querySelector('.waits').getBoundingClientRect();
    return B.top >= w.bottom && B.bottom > B.top + 200 && B.right > B.left + 300;
  });
  check(fit, '面板的位置在那一叠下面、会场那块里');
  const revised = 样例(); // 正开着的那件、排在中间的一件被 AI 改了版：还是那个事号
  for (const g of revised.组) for (const w of g.在等你) if (/aaaa|dddd/.test(w.号)) w.版本 += 1;
  await 推(revised);
  eq([await 点开的那件(f), (await 现在(f)).order], [['aaaa', 'aaaa', '音乐盒'], ['aaaa', 'bbbb', 'dddd', 'cccc']], '改了版：留在原来的位置，开着的还是最前那张');
  await 推(样例());
  await 拍('3-查看');
  await 换大小([900, 900]); // 窄一点版式从左右变上下
  const inside = await f.evaluate(() => {
    const B = window.__ans.bounds(), p = document.querySelector('#answer-stub').getBoundingClientRect();
    return [B.bottom - B.top > 200, p.left >= B.left, p.right <= B.right, p.top >= B.top - 1, p.bottom <= B.bottom + 1];
  });
  eq(inside, [true, true, true, true, true], '窗口变了、版式跟着换：会场没被挤扁，面板也挪到新的那块里');
  await 换大小(大小们[0]);
  await f.evaluate(() => window.__ans.send());
  await 走(0.7);
  eq([await 点开的那件(f), (await 现在(f)).order], [['bbbb', 'bbbb', '相册'], ['bbbb', 'dddd', 'cccc']], '交了一件：从叠里拿掉，接着开下一件');
  await 推(样例()); // 快照还没跟上，这件还在里面
  eq((await 现在(f)).order, ['bbbb', 'dddd', 'cccc'], '快照还没跟上时，刚答掉的不再冒出来');
  for (let i = 0; i < 3; i++) { await f.evaluate(() => window.__ans.send()); await 走(0.2); }
  await 推到(() => document.querySelector('.waits').hidden);
  eq(await f.evaluate(() => [window.__m.answer.current, window.__m.waits.order.length]), [null, 0], '都交完了：面板关掉，那一叠收起');
}

// 交得慢（带大图要几秒）：没交完就点开了另一件，或者关了面板——交成时眼前的不能被换掉
async function 交得慢({ f, eq, 推 }) {
  await 推(样例());
  await f.click('.w-card[data-front] [data-open]');
  const current = () => f.evaluate(() => window.__m.answer.current);
  const 甲 = await current();
  await f.evaluate(() => window.__m.look(window.__m.waits.order[1]));
  const 乙 = await current();
  const opens = () => f.evaluate(() => window.__ans.log.length);
  const count = await opens();
  await f.evaluate((no) => window.__ans.sent(no), 甲);
  eq([await current() === 乙, await opens() - count, (await 现在(f)).order], [true, 0, ['bbbb', 'dddd', 'cccc']],
    '换到了另一件时前一件才交成：从叠里拿掉，眼前这件不换');
  await f.evaluate(() => window.__ans.close());
  await f.evaluate((no) => window.__ans.sent(no), 乙);
  eq([await current(), await opens() - count, (await 现在(f)).order], [null, 0, ['dddd', 'cccc']],
    '面板关了以后才交成：从叠里拿掉，面板不自己弹出来');
}

async function 从通知点进来({ page, f, eq, 推, 走, 推到 }) {
  await 走(0.3);
  eq(await f.evaluate(() => window.__ans.log.length), 0, '快照还没到：先记着，不乱开');
  await 推(样例());
  const landed = () => f.evaluate(() => [
    window.__ans.log.map(([n]) => n.slice(-4)), window.__m.meeting.speaker, window.top.location.hash,
  ]);
  eq(await landed(), [['cccc'], '相册', ''], '快照到了打开那一件，# 清掉');
  await page.evaluate(() => { location.hash = '查看=20261222-101000-aaaa'; });
  await 推到(() => window.__ans.log.length === 2);
  eq(await f.evaluate(() => [window.__ans.log.at(-1)[0].slice(-4), window.top.location.hash]), ['aaaa', ''], '网页已经开着：只改 # 也打得开');
  await page.evaluate(() => { location.hash = '查看=已经没了的事号'; });
  await 推到(() => window.top.location.hash === '');
  await 走(0.6);
  eq(await f.evaluate(() => [window.__ans.log.length, window.top.location.hash]), [2, ''], '事号已经没了：什么都不开，# 也清掉');
}

async function 特殊画面({ f, check, eq, 推, 走, 拍 }) {
  const screen = () => f.evaluate(() => [
    document.querySelector('.link-banner span').textContent, document.querySelector('.waits').hidden,
  ]);
  const 边 = (选) => f.evaluate((选) => { const s = getComputedStyle(document.querySelector(选)); return `${s.border} ${s.boxShadow}`; }, 选);
  await 推(样例());
  await 推({ ...样例(), 组: [], 动态: [], 今天: { 定了: 0, 做完: 0 } });
  check(await f.evaluate(() => !document.querySelector('.empty-card').hidden && !document.querySelectorAll('.seat').length),
    '一组都没有：写明现在没有人在岗');
  eq(await 边('.empty-card'), await 边('.side'), '没人在岗那张卡片，亮边和阴影跟侧栏那块玻璃一样');
  await 拍('4-没人在岗');
  const down = 样例();
  down.连上 = false;
  for (const g of down.组) { g.在等你 = []; for (const p of g.人) p.状态 = '在岗'; }
  await 推(down);
  eq([...await screen(), await f.evaluate(() => document.querySelector('.b-kpis .k .v').textContent)],
    ['连不上问答台', true, '—'], '连不上问答台：写明，不摆在等你，不写 0 冒充');
  eq(await 边('.link-banner'), await 边('.side'), '顶上那条，亮边和阴影跟侧栏那块玻璃一样');
  eq((await 栏头(f))[0], '在等你看不到', '连不上问答台：「在等你」那栏标题也不写 0');
  await 拍('5-连不上问答台');
  await 推(样例());
  await f.evaluate(() => window.top.__断());
  await 走(0.7);
  eq([...await screen(), await f.evaluate(() => document.querySelector('#board').dataset.link)],
    ['和看板断开了，正在重连', true, 'lost'], '和看板断开：写明，旧的在等你不摆，会场褪色');
  const side = await f.evaluate(() => document.querySelector('.side').innerText);
  eq([side.includes('现在看不到谁在等你'), side.includes('断开前')], [true, false], '断开后旧的「在等你」不摆了：说看不到谁在等，不说「断开前的样子」');
  await 拍('6-和看板断开');

  // 外壳左上角 78×28 是系统按钮：这一块不能有能点的东西
  const hit = await f.evaluate(() => [6, 30, 54, 76].flatMap((x) => [6, 16, 26].map((y) => (
    document.elementFromPoint(x, y)?.closest('button, a, [role="button"]')?.className))).filter(Boolean));
  eq(hit, [], '左上角红黄绿按钮那一块没有能点的东西');
}

const 有 = (参) => process.argv.includes(参);
const 一起 = { 同时: 8 }; // 开一页有一多半时间在等文件，只照几个核开几页的话，核都闲着
if (有('--只规则')) await 分段走({ 规则, 忙闲规则 });
else if (有('--画几帧')) await 分段走(成段(画几帧的段), 一起);
else {
  await 分段走({ // 久的写在前面
    ...成段(名字牌的段),
    ...成段(忙闲的段),
    ...成段(会场换人的段),
    ...成段({
      开着看板来新快照: [{}, 开着看板来新快照],
      答题: [{}, 答题],
      特殊画面: [{}, 特殊画面],
      进来: [{}, 进来],
      从通知点进来: [{ 后缀: `#${encodeURIComponent('查看')}=20261222-111000-cccc` }, 从通知点进来],
      交得慢: [{}, 交得慢],
    }),
    ...成段(忙闲右边的段),
    规则,
    忙闲规则,
  }, 一起);
}

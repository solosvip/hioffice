// 会场里换人的走查，真数据早会.mjs 的几段：点了谁，谁从脚下的门沉下去、从台上的门冒出来，不走路（用户 2026-12-24）；换了类的整组传到新的地上；
// 脚下的环、分类圆牌说得准不准。盯着、各在哪、圈们 整个函数交给页面去跑，里面不能引用外面的东西。
import { 样例, 忙闲样例 } from './早会底子.mjs';
import { crowded } from './名字牌压人.js';

// 一拍一拍看这么多秒：看得见的人只许在自己座位上、在台上，或者还在他原来站的地方（换了类，从旧座位沉下去），不许在半路。回 { 半路: 谁, 多久 几秒以后就都停下了 }
async function 盯着(几秒) {
  const { meeting } = window.__m, 半路 = new Set(), 人们 = () => meeting.seats.flatMap((s) => [s.boss, ...s.members]);
  const 原来 = new Map(人们().map((f) => [f, { x: f.root.position.x, z: f.root.position.z }]));
  let 多久 = 0;
  for (let 拍 = 1; 拍 <= 几秒 * 60; 拍++) {
    await window.__走拍(1);
    if (meeting.忙) 多久 = 拍 / 60;
    for (const f of 人们()) {
      const { x, z } = f.root.position, 在 = (地) => 地 && Math.hypot(地.x - x, 地.z - z) < 1e-6;
      if (f.root.visible && !在(meeting.小人地.get(f)) && !(f.lead && 在(meeting.台地)) && !在(原来.get(f))) 半路.add(f.person.name);
    }
  }
  return { 半路: [...半路], 多久 };
}
// 每组的组长在哪、站没站稳；加起来有没有谁不见了
function 各在哪() {
  const { seats, 小人地, 台地, stage } = window.__m.meeting;
  const 哪 = ({ root }, 家) => {
    const 在 = (地) => Math.hypot(地.x - root.position.x, 地.z - root.position.z, root.position.y) < 1e-6;
    return !root.visible ? '不见了' : 在(台地) ? '台上' : 在(家) ? '座位' : '别处';
  };
  const 们 = seats.flatMap((s) => [s.boss, ...s.members]).map((f) => [f.person.name, 哪(f, 小人地.get(f))]);
  const 在 = (哪儿) => 们.filter(([, x]) => x === 哪儿).map(([名]) => 名);
  return { 台上: 在('台上'), 不对: [...在('不见了'), ...在('别处')], 多余: stage.figures.length - 们.length };
}
const 都好 = (谁) => ({ 台上: 谁, 不对: [], 多余: 0 });

async function 传到台上({ page, f, check, eq, 推, 走, 拍 }) {
  await 推(样例());
  const 请 = (组) => f.evaluate((组) => window.__m.meeting.setSpeaker(组), 组);
  eq(await f.evaluate(各在哪), 都好([]), '一开始：人都在自己座位上，台上空着');
  await 请('相册');
  const 去 = await f.evaluate(盯着, 3);
  check(!去.半路.length && 去.多久 > 0.6 && 去.多久 < 2.2, '点了相册：组长沉下去、从台上冒出来，路上谁也看不见他，两秒里就停当', JSON.stringify(去));
  eq(await f.evaluate(各在哪), 都好(['相册-a1']), '他站在台上，别人都没动');
  await 拍('12-台上');

  // 连着点了好几个：半路改主意的不乱飞，最后点的那个在台上，别人都回了自己座位
  for (const [组, 秒] of [['记账本', 0.12], ['天气调研', 0.3], ['读书笔记', 0.55], ['记账本', 0.2], ['音乐盒', 0]]) { await 请(组); await 走(秒); }
  const 连 = await f.evaluate(盯着, 4);
  eq([连.半路, await f.evaluate(各在哪)], [[], 都好(['音乐盒-f6'])], '连着点五下：只有最后点的在台上，别人都回了座位，没有谁走在半路');
  await 请(null);
  await f.evaluate(盯着, 3);
  eq(await f.evaluate(各在哪), 都好([]), '请他下来：台上空了，人都在座位上');

  // 电脑设了「减弱动态效果」：不演门，马上就在台上
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await 请('相册');
  await 走(0.05);
  eq([await f.evaluate(各在哪), await f.evaluate(() => window.__m.meeting.忙)], [都好(['相册-a1']), false], '减弱动态效果：马上换好，不演门');
}

async function 换了类({ f, eq, 推, 拍 }) {
  const 换 = (名, 分类) => { const s = 忙闲样例(); s.组.find((g) => g.名 === 名).分类 = 分类; return s; };
  // 哪一组的名字牌在哪块地里（地照从上到下、从左到右数），地上写着哪一类
  const 归哪 = (名) => f.evaluate((名) => {
    const 块 = window.__m.meeting.位.块.find((b) => b.座.some((s) => s.id === 名)), 框 = (选) => document.querySelector(选).getBoundingClientRect();
    const 牌 = 框(`.seat[data-id="${名}"]`), 场 = 框('#people'), x = 牌.left + 牌.width / 2 - 场.left, y = 牌.top - 场.top;
    return [块.类, x > 块.x && x < 块.x + 块.宽 && y > 块.y && y < 块.y + 块.高];
  }, 名);
  await 推(忙闲样例());
  eq(await 归哪('相册'), ['项目开发', true], '相册在「项目开发」那块地里');
  await f.evaluate((s) => window.top.__推(s), 换('相册', '探索研究'));
  const { 半路 } = await f.evaluate(盯着, 3);
  eq([半路, await 归哪('相册'), await f.evaluate(各在哪)], [[], ['探索研究', true], 都好([])], '分类改了：相册一组人从门里传到「探索研究」那块地，不从地上走过去');
  // 人在台上时改分类：人不下台，下来时回的是新座位
  await 推(忙闲样例());
  await f.evaluate(() => window.__m.meeting.setSpeaker('相册'));
  await f.evaluate(盯着, 3);
  await 推(换('相册', '知识库'));
  eq([await f.evaluate(各在哪), await 归哪('相册')], [都好(['相册-a1']), ['知识库', true]], '他在台上时分类改了：人还在台上，座位换到了新的那块地');
  await f.evaluate(() => window.__m.meeting.setSpeaker(null));
  await f.evaluate(盯着, 3);
  eq(await f.evaluate(各在哪), 都好([]), '下台：回的是新座位');
  await 拍('12-换了类');

  // 分了类的都走光、只剩「没分类」：圆牌收掉；分了类的回来，圆牌回到自己那块地左边
  const 只剩 = 忙闲样例();
  for (const g of 只剩.组) g.分类 = '没分类';
  const 圆牌们 = () => f.evaluate(() => [...document.querySelectorAll('.medal b')].map((b) => b.textContent).sort());
  await 推(只剩);
  eq([await 圆牌们(), (await f.evaluate(crowded)).out], [[], []], '只剩「没分类」：圆牌收掉，不留在角上');
  await 推(忙闲样例());
  eq([(await 圆牌们()).length, (await f.evaluate(crowded)).out], [4, []], '分了类的回来：圆牌又都在自己那块地左边');
}

// 脚下的环亮到几成、圆牌那一圈的深绿和淡绿各到几成，照画出来的量；该是几成照这组的总计划算
async function 圈们() {
  const { counts, progress, current } = await import('./model.js'), { meeting, model } = window.__m, 差 = (a, b) => Math.abs(a - b) < 0.012;
  const 坏 = [];
  for (const { g, 环, el } of meeting.seats) {
    const { done, total } = counts(g), 亮 = 环.亮.geometry.parameters.thetaLength / (Math.PI * 2), 写 = el.querySelector('i')?.textContent ?? '';
    if (!差(亮, progress(g))) 坏.push(`${g.id} 脚下的环亮到 ${亮.toFixed(2)}，该是 ${progress(g).toFixed(2)}`);
    if (写 !== (total ? `${done}/${total}` : '')) 坏.push(`${g.id} 写着「${写}」`);
  }
  for (const 牌 of document.querySelectorAll('.medal')) {
    const 名 = 牌.querySelector('b').textContent, 组们 = model.groups.filter((g) => g.line === 名), 加 = (算) => 组们.reduce((n, g) => n + 算(g), 0);
    const 一共 = 加((g) => counts(g).total), 做完 = 加((g) => counts(g).done), 在做 = 加((g) => (current(g) ? 1 : 0));
    const 到 = (选) => { const c = 牌.querySelector(选); return +c.style.opacity ? parseFloat(c.style.strokeDasharray) / (2 * Math.PI * c.r.baseVal.value) : 0; };
    const 该 = 一共 ? [做完 / 一共, (做完 + 在做) / 一共] : [0, 0], 得 = [到('.m-2'), 到('.m-1')];
    if (!差(得[0], 该[0]) || !差(得[1], 该[1])) 坏.push(`圆牌「${名}」画到 ${得.map((x) => x.toFixed(2))}，该是 ${该.map((x) => x.toFixed(2))}`);
    if (!牌.getAttribute('aria-label').includes(`做完 ${做完}/${一共} 项`)) 坏.push(`圆牌「${名}」念的是「${牌.getAttribute('aria-label')}」`);
  }
  return 坏;
}
async function 环和圆牌({ f, check, eq, 推, 走 }) {
  await 推(样例());
  await 走(4); // 环是慢慢长到位的
  eq(await f.evaluate(圈们), [], '脚下的环、名字牌上的几分之几、分类圆牌那一圈，都和总计划对得上');
  const 多 = 样例();
  Object.assign(多.组.find((g) => g.名 === '相册').总计划[1], { 态: '做完', 问答态: null, 等你: 0 });
  await 推(多);
  await 走(4);
  eq(await f.evaluate(圈们), [], '又做完一段：三处一起跟上');
  // 台上空着的时候，光圈一圈圈往外扩
  const 晕 = () => f.evaluate(() => window.__m.meeting.stage.scene.children.find((o) => o.geometry?.parameters?.innerRadius === 0.77).scale.x);
  const 大小 = [];
  for (let i = 0; i < 8; i++) { 大小.push(await 晕()); await 走(0.2); }
  check(Math.max(...大小) - Math.min(...大小) > 0.15, '台上空着：光圈还在一圈圈往外扩', 大小.map((x) => x.toFixed(2)).join('、'));
}

const 只会场 = { 只要会场: true, 只摆: true };
export const 会场换人的段 = { 传到台上: [只会场, 传到台上], 换了类: [只会场, 换了类], 环和圆牌: [只会场, 环和圆牌] };

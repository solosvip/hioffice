// 看板快照翻成面板认的数据的规则（office/real-board.js），不用开预览：node 原型/办公楼/测试/快照翻看板.mjs
import { readFileSync } from 'node:fs';
import { toBoard, askKey, seatPlan, newAsks, stateOf, pickFloor, keepFloor } from '../office/real-board.js';
import { Board, ago, needsYou, statusText } from '../office/board.js';

let bad = 0;
const check = (ok, what, extra = '') => { if (!ok) bad++; console.log(ok ? '通过' : '不对', what, extra); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const SNAP = JSON.parse(readFileSync(new URL('../../../看板/测试/样例快照.json', import.meta.url), 'utf8'));
const copy = () => structuredClone(SNAP);
const floor = (d, id) => d.floors.find((f) => f.id === id);
const who = (d, id, name) => floor(d, id).members.find((m) => m.name === name);

// 1. 楼层：高的在前，楼号写成 3F，名字就是项目名
{
  const d = toBoard(SNAP);
  check(same(d.floors.map((f) => f.id), ['小工具', '音乐盒', '记账本', '天气调研', '相册', '读书笔记']), '楼层按高到低排', d.floors.map((f) => f.id).join(' '));
  check(floor(d, '相册').label === '3F' && floor(d, '相册').name === '相册', '楼号写成 3F');
  check(same(floor(d, '相册').members.map((m) => m.name), ['相册-a1', '相册-b2', '相册-c3', '相册-d4']), '组长排第一，其余按名字');
}
// 2. 人：只有「等你」和「在岗」两种；组长、工具照快照
{
  const d = toBoard(SNAP);
  check(who(d, '相册', '相册-a1').status === 'waiting' && who(d, '相册', '相册-b2').status === 'duty', '等你 → waiting，在岗 → duty');
  check(who(d, '相册', '相册-a1').lead === true && who(d, '相册', '相册-b2').lead === false, '组长标记照快照');
  check(who(d, '相册', '相册-b2').tool === 'Claude Code', '工具照快照');
  check(statusText(who(d, '相册', '相册-b2')) === '在岗' && statusText(who(d, '相册', '相册-a1')) === '等你', '状态字只有在岗和等你');
}
// 3. 在问的那件：急的在前；在做写成问的话，从什么时候起照快照
{
  const d = toBoard(SNAP);
  const a1 = who(d, '相册', '相册-a1');
  check(a1.ask?.号 === '20261222-110000-bbbb' && a1.ask.raw === '要不要把旧照片的缩略图删掉重做' && a1.ask.高危 === true, '问的事带上号、话、高危');
  check(a1.doing === a1.ask.raw && a1.since === 1797918000000, '在等的人，在做写成问的话');
  check(who(d, '相册', '相册-b2').doing === '做地图上的缩略图' && who(d, '相册', '相册-b2').ask === null, '在岗的人照旧写在做什么');
  // 同一个人两件：急的排第一，另一件排队
  const s = copy();
  const g = s.组.find((x) => x.名 === '相册');
  g.在等你.push({ 号: 'z9', 问: '第二件', 谁: '相册-c3', 从: 1797918900000, 急: false, 高危: false, 版本: 1 });
  const c3 = who(toBoard(s), '相册', '相册-c3');
  check(c3.ask.号 === '20261222-111000-cccc' && same(c3.queue.map((a) => a.号), ['z9']), '一个人的几件：先问第一件，其余排队');
}
// 4. 等你的不论是不是组长，都算「只有你能处理」
{
  const d = toBoard(SNAP);
  const b = new Board({ ...d, current: '相册' });
  check(needsYou(who(d, '相册', '相册-c3')), '组员在等你也算');
  check(!needsYou(who(d, '相册', '相册-b2')), '在岗的不算');
  check(b.attention.length === 4 && d.waitingItems === 4, '在等你 4 人 4 件', `${b.attention.length} 人 ${d.waitingItems} 件`);
}
// 5. 总计划：问答台的几段，写做完几件 / 一共几件；没开进度的没有总计划
{
  const d = toBoard(SNAP);
  const p = floor(d, '相册').plan;
  const counts = p.items.map((i) => [i.title, i.status, i.count]);
  check(same(counts, [['能存照片', 'done', [2, 2]], ['找得到', 'doing', [1, 3]], ['分享出去', 'todo', [0, 2]]]),
    '每一项做完几件 / 一共几件', JSON.stringify(counts));
  check(p.items[1].note === '按地点、时间、内容找回来' && p.items[1].who.length === 0 && p.items[1].decisions.length === 0, '说明带上，谁在做没有来源就空着');
  check(floor(d, '天气调研').plan === null && floor(d, '天气调研').note === '', '没开进度：没有总计划');
  check(p.decided.length === 1 && p.decided[0].text && p.decided[0].time === '10:40', '定过的事挂在整张计划上，时间写北京时间', JSON.stringify(p.decided));
}
// 6. 已完成、动态、占用白板用真的
{
  const d = toBoard(SNAP);
  check(same(d.finished.map((x) => [x.floor, x.name]), [['相册', '相册-a1'], ['音乐盒', '音乐盒-g7']]) && d.finished[0].what === '换成系统自带的地图，打开快了一倍', '已完成照快照');
  // 列表只带最近 12 件，件数得用快照另给的「今天做完」
  check(d.doneToday === 1 && toBoard({ ...SNAP, 今天: { 定了: 0, 做完: 30 } }).doneToday === 30, '今天做完几件照快照，不数列表');
  check(d.activity[0].status === 'waiting' && d.activity[0].text === '问你：搜索结果按时间排还是按相似度排', '动态：问的事写「问你：」');
  const done = d.activity.find((a) => a.status === 'done');
  check(done?.text.startsWith('做完：'), '动态：做完的写「做完：」', done?.text);
  const lock = d.locks[0];
  check(lock.res === '相册 全量检查' && lock.holder === '相册-d4' && lock.until === '14:25' && same(lock.queue, ['相册-b2']), '占用白板：到几点用北京时间', lock.until);
}
// 7. 问答台连不上、和看板断开：都不把旧的「在等你」当真的
{
  const s = copy(); s.连上 = false;
  for (const g of s.组) { g.在等你 = []; for (const p of g.人) p.状态 = '在岗'; }
  const d = toBoard(s);
  check(d.blind === 'desk' && d.waitingItems === 0, '问答台连不上：标上看不到');
  check(d.doneToday === null, '问答台连不上：今天做完几件不写数');
  const l = toBoard({ ...SNAP, 断了: true });
  check(l.blind === 'lost' && l.waitingItems === 0 && l.floors.every((f) => f.members.every((m) => m.status === 'duty' && !m.ask)), '和看板断开：旧的在等你一件都不显示');
  check(toBoard(SNAP).blind === '', '连得上时不标');
}
// 8. 交过的那件不再显示（问答台已经收下，快照还没跟上），版本换了算新的
{
  const sent = new Set([askKey({ 号: '20261222-110000-bbbb', 版本: 1 })]);
  const d = toBoard(SNAP, { sent });
  check(who(d, '相册', '相册-a1').status === 'duty' && who(d, '相册', '相册-a1').ask === null && d.waitingItems === 3, '交过的事，这个人马上回到在岗');
  const s = copy(); s.组.find((x) => x.名 === '相册').在等你[0].版本 = 2;
  check(who(toBoard(s, { sent }), '相册', '相册-a1').ask?.版本 === 2, '同一号改了版本又算新的');
}
// 9. 3D 里坐谁：组长坐组长桌，其余最多 6 个，等你的优先，已经坐着的不换
{
  const m = (name, status = 'duty', lead = false) => ({ name, status, lead });
  const all = [m('长', 'duty', true), ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => m(`员${n}`, n === 8 ? 'waiting' : 'duty'))];
  const p = seatPlan(all);
  check(p.lead.name === '长' && p.members.length === 6 && p.rest.length === 2, '工位 6 个，坐不下的只在名单里', `${p.members.length} 坐 ${p.rest.length} 不坐`);
  check(p.members[0].name === '员8' && same(p.rest.map((x) => x.name), ['员6', '员7']), '等你的排最前坐下，其余按名字', p.members.map((x) => x.name).join(' '));
  const kept = seatPlan(all, new Set(['员6', '员7', '员1', '员2', '员3', '员4']));
  check(same(kept.members.map((x) => x.name).sort(), ['员1', '员2', '员3', '员4', '员6', '员8']), '已经坐着的不换，只给等你的腾一个', kept.members.map((x) => x.name).join(' '));
  check(seatPlan(all.slice(0, 7)).rest.length === 0, '正好坐得下时没有剩下的');
  check(seatPlan([]).lead === null && seatPlan([]).members.length === 0, '一个人都没有');
}
// 10. 新来的在等你：第一次看到的不提醒，之后多出来的提醒
{
  const known = new Set();
  check(newAsks(known, toBoard(SNAP), { first: true }).length === 0 && known.size === 4, '第一次打开不提醒，但记住有哪些');
  const s = copy();
  s.组.find((x) => x.名 === '记账本').在等你.push({ 号: 'n1', 问: '新的一件', 谁: '记账本-e5', 从: 1797919100000, 急: false, 高危: false, 版本: 1 });
  s.组.find((x) => x.名 === '记账本').人[0].状态 = '等你';
  const fresh = newAsks(known, toBoard(s));
  check(same(fresh, [{ floor: '记账本', name: '记账本-e5' }]), '多出来的那件才提醒', JSON.stringify(fresh));
  check(newAsks(known, toBoard(s)).length === 0, '提醒过的不再提醒');
  newAsks(known, toBoard({ ...s, 断了: true }));
  check(newAsks(known, toBoard(s)).length === 0, '断开又连上，不重新提醒一遍');
}
// 11. 看哪一层、画面上写什么
{
  const d = toBoard(SNAP);
  check(pickFloor(d.floors, '相册') === '相册' && pickFloor(d.floors, '没有这个') === '小工具' && pickFloor(d.floors, '') === '小工具', '# 后面的项目不在就看楼层最高的');
  check(pickFloor([], '相册') === '', '一个项目都没有');
  const gone = keepFloor(toBoard({ ...SNAP, 组: SNAP.组.filter((g) => g.名 !== '相册') }), floor(d, '相册'));
  check(floor(gone, '相册').members.length === 0 && same(gone.floors.map((f) => f.id), ['小工具', '音乐盒', '记账本', '天气调研', '相册', '读书笔记']), '正看着的项目没人了：留一个空层，原来的位置');
  check(same(floor(gone, '相册').plan, floor(d, '相册').plan), '人走空了，这个项目的总计划还在');
  const off = toBoard({ ...SNAP, 连上: false, 组: SNAP.组.map((g) => ({ ...g, 总计划: [] })) });
  check(off.floors.every((f) => f.planNote === '连不上问答台，总计划暂时看不到'), '连不上问答台时不说「还没有总计划」');
  check(same(stateOf(null, ''), { banner: null, card: 'loading' }), '还没拿到快照');
  check(same(stateOf(toBoard({ ...SNAP, 组: [] }), ''), { banner: null, card: 'none' }), '一个项目都没有');
  check(same(stateOf(gone, '相册'), { banner: null, card: 'empty' }), '这一层没人');
  check(same(stateOf(d, '相册'), { banner: null, card: null }), '正常时什么都不盖');
  check(same(stateOf(toBoard({ ...SNAP, 断了: true }), '相册'), { banner: 'lost', card: null }), '断开时顶上一条');
}

// —— 过了多久：和问答台一个写法（舍掉零头，不到 1 分钟是「刚刚」），同一件事两边不许差 1 分钟 ——
{
  const now = 1e12, was = (s) => ago(now - s * 1000, now);
  const got = [0, 59, 60, 3 * 60 + 50, 59 * 60 + 59, 3600, 2.5 * 3600, 23.9 * 3600, 2.7 * 86400].map(was);
  check(same(got, ['刚刚', '刚刚', '1 分钟', '3 分钟', '59 分钟', '1 小时', '2 小时', '23 小时', '2 天']), '过了多久舍掉零头', got.join(' '));
}
process.exit(bad ? 1 : 0);

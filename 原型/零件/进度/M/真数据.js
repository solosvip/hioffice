// 看板快照翻成早会认的样子（对照 data.js、model.js）：会场、「在等你」一叠照旧只认 model，真数据跟示例数据的不同全收在这里。
// 快照长什么样见 看板/快照.py 开头。和示例数据的几处不同：
//   一组只有 need 在等你、moving 在岗、done 总计划全做完 三种（g.state，不按多久没动猜「停了」）；写出来的字（stateText）还看里面的人在忙、停住、闲着
//   每个人有自己的状态（st、text，见 office/moods.js）：小人照它站（mood）、牌子照它挂（badge）；看不出忙闲的安静坐着、不挂牌子
//   总计划一项就是问答台「进度」的一段，做到哪按它里面做完几件算；没开进度的项目没有总计划
//   在等你的事一组可能有好几件，全场按「急的在前，同样急的等得久的在前」排一叠
//   停在终端里等你点头的也算一件，这里答不了（far），只能切过去（to：去找谁；空的是切不过去）
//   问答台连不上、和看板断开时，旧的「在等你」和靠问答台的几个数一律不摆出来，不拿旧的冒充；终端里等点头的不靠问答台，断开了才不摆
// 对外：translate(快照, { hidden }) → { link, lines, groups, waits, today, news }（纯函数；快照是 null 表示还没到）
//   createLiveModel() → createModel() 那样的 { groups, byId, lines }，另有 waits、today、news、link，
//     load(快照) → { roster 座位要重排吗, raised 冒出新事的组, cheered 刚做完一项的组 }，sent(key) 这件刚答掉、别再摆
import { colorOf, looksOf } from '../../../办公楼/office/feed.js';
import { busyOf, calmed, moodOf } from '../../../办公楼/office/moods.js';

const 没分类 = '没分类';
const PLAN_ST = { 做完: 'done', 没做: 'todo' }; // 其余（在做、等你、一半）都算在做
const NEWS_KIND = { 问: 'need', 答: 'step', 做完: 'finish' };

// 工作分类的先后照快照的 分类们（设置页里排的）；快照里没有这一项的老样子，按这一类里最低的楼层排。「没分类」总排最后。
// 一个都还没分过类时（全是「没分类」），地上不画分区和圆牌：只有一类，画出来什么也没说
function linesOf(groups, table, order) {
  const low = (name) => Math.min(
    ...Object.values(table).filter((v) => (v.分类 || 没分类) === name).map((v) => v.楼),
    ...groups.filter((g) => g.line === name).map((g) => g.楼),
  );
  const rank = order ? (name) => (order.indexOf(name) + 1 || order.length + 1) : low; // 名单里没有的排在名单后面
  const names = [...new Set(groups.map((g) => g.line))].sort((a, b) => (a === 没分类) - (b === 没分类) || rank(a) - rank(b));
  return names.map((name) => (name === 没分类 && names.length === 1 ? { id: name, name, quiet: true } : { id: name, name }));
}

// live：和看板没断开。断开了，场上的人留着断开前的样子（整片褪了色），写出来的字一律退成在岗：在忙多久、停没停住都说不准了
function personOf(p, waits, look, live) {
  const own = waits.filter((w) => w.谁 === p.名), ask = own.find((w) => !w.去), nod = p.状态 === '等准' && own.some((w) => w.去);
  const state = nod ? '等准' : ask ? '等你' : /^等/.test(p.状态) ? calmed(p) : p.状态, pose = moodOf({ 状态: state }).st;
  const { st, text } = moodOf(live ? { 状态: state } : {});
  return {
    name: p.名, tool: p.工具, lead: p.组长, look, doing: p.在做, canGo: live && !!p.能去, st, text, 忙: p.忙 ?? null,
    why: nod || (live && state === p.状态) ? p.话 : '',
    since: ask && !nod ? ask.从 : state === p.状态 ? p.从 : null, // 退回去的那种，不知道从什么时候起
    mood: pose === 'duty' ? 'done' : pose, badge: pose !== 'duty' && pose !== 'working', // 在忙的组员低着头敲字，看得出来，不再挂牌子
  };
}

// 一组写哪几个字、小牌什么颜色（侧栏.css 的 data-state）：有事等你的最要紧，再看有没有人忙、有没有停住的；
// 都没有，总计划全做完了就是做完了；再往下是刚忙完、闲着，一个都看不出来的写在岗
const TONE = { working: 'move', error: 'stuck', done: 'done', idle: 'stall', duty: 'move' };
function wordOf(state, people) {
  if (state === 'need') return ['在等你', 'you'];
  const one = ['working', 'error', state === 'done' ? null : 'done', 'idle', 'duty'].map((st) => people.find((p) => p.st === st)).find(Boolean);
  return state === 'done' && !['working', 'error'].includes(one?.st) ? ['做完了', 'done'] : [one.text, TONE[one.st]];
}

function groupOf(g, shown, hidden, live) {
  const waits = g.在等你.filter((w) => shown(w) && !hidden.has(`${w.号}:${w.版本}`));
  const looks = looksOf(g);
  const plan = g.总计划.map((s) => ({ // you：问答台上这一段是「等你」的，几件事在等你；0 是没在等（st 照旧，会场那边只认做完没做完）
    t: s.名, note: s.说, st: PLAN_ST[s.态] ?? 'doing', you: s.问答态 === '等你' ? s.等你 : 0, at: s.完, n: s.做完, total: s.一共, step: s.做完, steps: s.一共 || 1, who: [],
  }));
  const state = waits.length ? 'need' : plan.length && plan.every((p) => p.st === 'done') ? 'done' : 'moving';
  const people = g.人.map((p) => personOf(p, waits, looks.get(p.名), live)), boss = people.find((p) => p.lead);
  const [stateText, tone] = wordOf(state, people);
  return {
    id: g.名, name: g.名, floor: `${g.楼}F`, 楼: g.楼, line: g.分类 || 没分类, title: '', color: colorOf(g.楼),
    // 组长头顶：这组有事等你就替全组举着「!」；没有就是他自己；看不出他忙闲的，总计划全做完了才挂个勾
    state, stateText, tone, mood: state === 'need' ? 'waiting' : boss.mood, badge: state !== 'moving' || boss.badge || boss.mood === 'working',
    people, plan, now: g.现在做, lastMove: g.最后动, waits, need: waits.length ? { since: waits[0].从, q: waits[0].问 } : null,
    decided: g.定过的事, recent: g.最近.map((r) => ({ t: r.话, at: r.时间 })), wantTry: g.待试,
  };
}

export function translate(快照, { hidden = new Set() } = {}) {
  if (!快照) return { link: 'wait', lines: [], groups: [], waits: [], today: { need: null, duty: null, busy: 0, known: 0, decided: null, done: null }, news: [] };
  const link = 快照.断了 ? 'lost' : 快照.连上 === false ? 'down' : 'ok', fresh = link === 'ok';
  // 楼层从低到高：新来的项目往后添，原来坐着的人少挪地方
  const shown = (w) => fresh || (link === 'down' && w.去);
  const groups = [...快照.组].sort((a, b) => a.楼 - b.楼).map((g) => groupOf(g, shown, hidden, link !== 'lost'));
  const waits = groups.flatMap((g) => g.waits.map((w) => ({
    key: `${w.号}:${w.版本}`, id: w.号, group: g.id, floor: g.floor, 楼: g.楼, name: g.name, who: w.谁, q: w.问, since: w.从, urgent: !!w.急, risk: !!w.高危,
    far: !!w.去, to: (w.去 && g.people.find((p) => p.name === w.去)?.canGo && w.去) || null,
  }))).sort((a, b) => b.urgent - a.urgent || a.since - b.since);
  const duty = groups.reduce((n, g) => n + g.people.length, 0);
  const { busy, known } = busyOf(link === 'lost' ? [] : groups.flatMap((g) => g.people));
  const today = { need: fresh ? waits.length : null, duty, busy, known, decided: fresh ? 快照.今天.定了 : null, done: fresh ? 快照.今天.做完 : null };
  const table = 快照.楼层表 ?? {};
  const news = (快照.动态 ?? []).map((n) => ({ // 来多少给多少，写几条侧栏定
    at: n.时间, id: n.项目, name: n.项目, floor: table[n.项目] ? `${table[n.项目].楼}F` : '', kind: NEWS_KIND[n.种] ?? 'step', text: n.话,
  }));
  return { link, lines: linesOf(groups, table, 快照.分类们), groups, waits, today, news };
}

// 座位要不要重排：组、分类、人（名字、谁是组长、样子）、颜色有一样变了才重排，别的变化只改牌子和侧栏
const rosterKey = (d) => JSON.stringify([
  d.lines.map((l) => l.id),
  d.groups.map((g) => [g.id, g.line, g.color, g.people.map((p) => [p.name, p.lead, p.look])]),
]);

export function createLiveModel() {
  let snap = null, data = translate(null), roster = rosterKey(data);
  const objs = new Map(), hidden = new Set(); // objs：同一组一直是同一个对象（会场的座位拿着它）；hidden：刚答掉、快照还没跟上的
  function rebuild() {
    const seen = (g) => ({
      waits: new Set(g.waits.map((w) => w.号)), plan: g.plan.length, done: g.plan.filter((p) => p.st === 'done').length, last: g.recent[0]?.t,
    });
    const before = new Map(data.groups.map((g) => [g.id, seen(g)]));
    const next = translate(snap, { hidden });
    next.groups = next.groups.map((g) => { const o = Object.assign(objs.get(g.id) ?? {}, g); objs.set(g.id, o); return o; });
    for (const id of objs.keys()) if (!next.groups.some((g) => g.id === id)) objs.delete(id);
    const raised = [], cheered = [];
    const linked = data.link === 'ok' && next.link === 'ok'; // 断线时这些数是空的，一恢复全冒出来，不算新的
    for (const g of next.groups) {
      const was = before.get(g.id);
      if (!was || !linked) continue;
      if (g.waits.some((w) => !was.waits.has(w.号))) raised.push(g.id);
      if (!was.plan) continue; // 看板刚起来时，各项目的进度晚几秒才读到：头一次有，不是刚做完
      if (g.plan.filter((p) => p.st === 'done').length > was.done || (g.recent[0] && g.recent[0].t !== was.last)) cheered.push(g.id);
    }
    const key = rosterKey(next), changed = key !== roster;
    data = next; roster = key;
    return { roster: changed, raised, cheered };
  }
  return {
    get groups() { return data.groups; },
    get lines() { return data.lines; },
    get waits() { return data.waits; },
    get today() { return data.today; },
    get news() { return data.news; },
    get link() { return data.link; },
    byId: (id) => data.groups.find((g) => g.id === id),
    load(next) {
      snap = next;
      // 快照里已经没有的，不用再记着藏它
      if (!next.断了 && next.连上 !== false) for (const k of hidden) if (!next.组.some((g) => g.在等你.some((w) => `${w.号}:${w.版本}` === k))) hidden.delete(k);
      return rebuild();
    },
    sent(key) { hidden.add(key); return rebuild(); },
  };
}

// 看板快照翻成早会认的样子（对照 data.js、model.js）：会场、「在等你」一叠照旧只认 model，真数据跟示例数据的不同全收在这里。
// 快照长什么样见 看板/快照.py 开头。和示例数据的几处不同：
//   一组只有 need 在等你、moving 在岗、done 总计划全做完 三种（g.state，不按多久没动猜「停了」）；在岗的头顶不挂牌子
//   总计划一项就是问答台「进度」的一段，做到哪按它里面做完几件算；没开进度的项目没有总计划
//   在等你的事一组可能有好几件，全场按「急的在前，同样急的等得久的在前」排一叠
//   问答台连不上、和看板断开时，旧的「在等你」和靠问答台的几个数一律不摆出来，不拿旧的冒充
// 对外：translate(快照, { hidden }) → { link, lines, groups, waits, today, news }（纯函数；快照是 null 表示还没到）
//   createLiveModel() → createModel() 那样的 { groups, byId, lines }，另有 waits、today、news、link，
//     load(快照) → { roster 座位要重排吗, raised 冒出新事的组, cheered 刚做完一项的组 }，sent(key) 这件刚答掉、别再摆
import { colorOf, looksOf } from '../../../办公楼/office/feed.js';

const 没分类 = '没分类';
const STATE_TEXT = { need: '在等你', done: '做完了', moving: '在岗' };
const PLAN_ST = { 做完: 'done', 没做: 'todo' }; // 其余（在做、等你、一半）都算在做
const NEWS_KIND = { 问: 'need', 答: 'step', 做完: 'finish' };

// 工作分类按这一类里最低的楼层排（楼层排定了就不动，顺序也就稳）；「没分类」排最后。
// 一个都还没分过类时（全是「没分类」），地上不画分区和圆牌：只有一类，画出来什么也没说
function linesOf(groups, table) {
  const low = (name) => Math.min(
    ...Object.values(table).filter((v) => (v.分类 || 没分类) === name).map((v) => v.楼),
    ...groups.filter((g) => g.line === name).map((g) => g.楼),
  );
  const names = [...new Set(groups.map((g) => g.line))].sort((a, b) => (a === 没分类) - (b === 没分类) || low(a) - low(b));
  return names.map((name) => (name === 没分类 && names.length === 1 ? { id: name, name, quiet: true } : { id: name, name }));
}

function groupOf(g, fresh, hidden) {
  const waits = (fresh ? g.在等你 : []).filter((w) => !hidden.has(`${w.号}:${w.版本}`));
  const looks = looksOf(g);
  const plan = g.总计划.map((s) => ({ t: s.名, note: s.说, st: PLAN_ST[s.态] ?? 'doing', at: s.完, n: s.做完, total: s.一共, step: s.做完, steps: s.一共 || 1, who: [] }));
  const state = waits.length ? 'need' : plan.length && plan.every((p) => p.st === 'done') ? 'done' : 'moving';
  const people = g.人.map((p) => {
    const waiting = waits.some((w) => w.谁 === p.名);
    return { name: p.名, tool: p.工具, lead: p.组长, look: looks.get(p.名), waiting, mood: waiting ? 'waiting' : 'done', doing: p.在做, since: p.从 };
  });
  return {
    id: g.名, name: g.名, floor: `${g.楼}F`, 楼: g.楼, line: g.分类 || 没分类, title: '', color: colorOf(g.楼),
    state, stateText: STATE_TEXT[state], mood: state === 'need' ? 'waiting' : 'done', badge: state !== 'moving', // 在岗的不挂牌子
    people, plan, now: g.现在做, lastMove: g.最后动, waits, need: waits.length ? { since: waits[0].从, q: waits[0].问 } : null,
    decided: g.定过的事, recent: g.最近.map((r) => ({ t: r.话, at: r.时间 })), wantTry: g.待试,
  };
}

export function translate(快照, { hidden = new Set() } = {}) {
  if (!快照) return { link: 'wait', lines: [], groups: [], waits: [], today: { need: null, duty: null, decided: null, done: null }, news: [] };
  const link = 快照.断了 ? 'lost' : 快照.连上 === false ? 'down' : 'ok', fresh = link === 'ok';
  // 楼层从低到高：新来的项目往后添，原来坐着的人少挪地方
  const groups = [...快照.组].sort((a, b) => a.楼 - b.楼).map((g) => groupOf(g, fresh, hidden));
  const waits = groups.flatMap((g) => g.waits.map((w) => ({
    key: `${w.号}:${w.版本}`, id: w.号, group: g.id, floor: g.floor, 楼: g.楼, name: g.name, who: w.谁, q: w.问, since: w.从, urgent: !!w.急, risk: !!w.高危,
  }))).sort((a, b) => b.urgent - a.urgent || a.since - b.since);
  const duty = groups.reduce((n, g) => n + g.people.length, 0);
  const today = { need: fresh ? waits.length : null, duty, decided: fresh ? 快照.今天.定了 : null, done: fresh ? 快照.今天.做完 : null };
  const table = 快照.楼层表 ?? {};
  const news = (快照.动态 ?? []).map((n) => ({ // 来多少给多少，写几条侧栏定
    at: n.时间, id: n.项目, name: n.项目, floor: table[n.项目] ? `${table[n.项目].楼}F` : '', kind: NEWS_KIND[n.种] ?? 'step', text: n.话,
  }));
  return { link, lines: linesOf(groups, table), groups, waits, today, news };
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

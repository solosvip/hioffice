// 看板快照（看板/快照.py 给的那份）翻成面板认的数据（Board 的样子）：只翻译，不碰网页和 3D。
// 对外：
//   toBoard(快照, { sent })         → { floors, finished, doneToday, activity, locks, blind, waitingItems }
//                                    blind：看不到谁在等你的原因（'' | 'desk' 连不上问答台 | 'lost' 和看板断开了）
//   askKey(问的事)                   同一件事改了版本算新的
//   seatPlan(人, 已经坐着的名字)      3D 里坐谁：组长坐组长桌，其余最多 6 个
//   newAsks(记过的, 数据, { first })  这次新冒出来的在等你（第一次打开不算）
//   pickFloor / keepFloor / stateOf  该看哪一层；正看着的层没人了；画面上要不要盖一句话
import { beijing, looksOf } from './feed.js';
import { moodOf } from './moods.js';

const STEP = { 做完: 'done', 在做: 'doing', 没做: 'todo' };
const KIND = { 问: ['waiting', '问你：'], 答: ['duty', '你答了：'], 做完: ['done', '做完：'] };
const MEMBER_SEATS = 6;

export const askKey = (a) => `${a.号}:${a.版本}`;

// 今天的写几点几分，早几天的写几月几日
const when = (t, now) => {
  const a = beijing(t), b = beijing(now);
  return a.日序 === b.日序 ? a.时分 : `${a.月}-${a.日}`;
};

// 带「去」的是停在终端里等点头的那一下：问答台上没有这件，只能切过去
const toAsk = (x) => ({ 号: x.号, 版本: x.版本, raw: x.问, 高危: x.高危, 急: x.急, since: x.从, 去: x.去 });

// 快照说「等你」、问着的事却已经撤下了（刚交上去快照还没跟上，或者看不到问答台）：退回它本来忙不忙
const calmed = (p) => (p.忙 === true ? '在忙' : p.忙 === false ? '闲着' : '在岗');

// 在等你的人：这个状态从那件事问起，「在做」写成问的那句话。问答台上问的排前面，终端里等点头的排后面（它另有「切过去」）。
// status 是神态（小人、圆点照它），text 是那几个字（office/moods.js）；忙是 true / false / null（看不出来）
function member(p, asks) {
  const [ask = null, ...queue] = [...asks.filter((a) => !a.去), ...asks.filter((a) => a.去)];
  const asked = !!ask && !ask.去;
  const state = p.状态 === '等准' ? '等准' : asked ? '等你' : p.状态 === '等你' ? calmed(p) : p.状态;
  const { st, text } = moodOf({ 状态: state });
  return {
    name: p.名, tool: p.工具, lead: p.组长, live: true,
    status: st, text, 忙: p.忙 ?? null, reason: p.话 ?? '', canGo: !!p.能去,
    since: asked && state !== '等准' ? ask.since : p.从,
    doing: asked ? ask.raw : p.在做,
    ask, queue,
  };
}

function plan(g, now) {
  if (!g.总计划.length) return null;
  return {
    title: g.名,
    items: g.总计划.map((s) => ({ title: s.名, note: s.说, status: STEP[s.态], count: [s.做完, s.一共], who: [], decisions: [] })),
    decided: g.定过的事.map((d) => ({ at: d.时间, text: d.话, time: when(d.时间, now) })),
  };
}

function floor(g, { sent, blind, now }) {
  // 看不到问答台时，它那边的事不写；终端里等点头的和问答台无关，照样列。和看板断开了就什么都不算数
  const asks = blind === 'lost' ? [] : g.在等你.filter((x) => (!blind || x.去) && !sent.has(askKey(x)));
  return {
    id: g.名, name: g.名, 楼: g.楼, label: `${g.楼}F`, note: '', plan: plan(g, now), looks: looksOf(g),
    planNote: blind === 'desk' ? '连不上问答台，总计划暂时看不到' : '这个项目还没有总计划',
    members: g.人.map((p) => member(p, asks.filter((x) => x.谁 === p.名).map(toAsk))),
  };
}

export function toBoard(snap, { sent = new Set() } = {}) {
  const blind = snap.断了 ? 'lost' : snap.连上 === false ? 'desk' : '';
  const now = snap.时间;
  const floors = snap.组.map((g) => floor(g, { sent, blind, now }));
  return {
    blind,
    floors,
    waitingItems: floors.reduce((n, f) => n + f.members.reduce((k, m) => k + (m.ask ? 1 + m.queue.length : 0), 0), 0),
    finished: snap.已完成.map((x) => ({ name: x.名, floor: x.项目, what: x.话, at: x.时间 })),
    doneToday: blind ? null : snap.今天?.做完 ?? null, // 列表只带最近 12 件，件数另给；看不到问答台时不写
    activity: snap.动态.map((x) => {
      const [status, head] = KIND[x.种];
      return { at: x.时间, time: when(x.时间, now), name: x.名, floor: x.项目, status, text: head + x.话 };
    }),
    locks: snap.白板.map((l) => ({ res: l.资源, holder: l.谁, until: l.到 ? beijing(l.到).时分 : '', note: l.说明, queue: l.排队 })),
  };
}

export function seatPlan(members, seated = new Set(), max = MEMBER_SEATS) {
  const lead = members.find((m) => m.lead) ?? null;
  const others = members.filter((m) => m !== lead);
  // 等你的优先；其次是已经坐着的（不换人）；再按名单原来的顺序
  const rank = (m) => (m.status === 'waiting' ? 0 : seated.has(m.name) ? 1 : 2);
  const chosen = others.map((m, i) => [m, i]).sort(([a, i], [b, j]) => rank(a) - rank(b) || i - j).slice(0, max).map(([m]) => m);
  return { lead, members: chosen, rest: others.filter((m) => !chosen.includes(m)) };
}

export function newAsks(known, data, { first = false } = {}) {
  const fresh = [];
  for (const f of data.floors) {
    for (const m of f.members) {
      for (const a of m.ask ? [m.ask, ...m.queue] : []) {
        const k = askKey(a);
        if (known.has(k)) continue;
        known.add(k);
        if (!first) fresh.push({ floor: f.id, name: m.name });
      }
    }
  }
  return fresh;
}

// floors 已经按楼层高低排好，没有要看的那个就看最高的
export const pickFloor = (floors, want) => (floors.some((f) => f.id === want) ? want : floors[0]?.id ?? '');

// 正看着的项目从快照里没了（人都走了）：原位留一个空层，不把用户突然换到别处
export function keepFloor(data, prev) {
  if (!prev || data.floors.some((f) => f.id === prev.id)) return data;
  const empty = { ...prev, members: [], note: '' }; // 没人了不等于总计划没了
  return { ...data, floors: [...data.floors, empty].sort((a, b) => b.楼 - a.楼) };
}

export function stateOf(data, floorId) {
  if (!data) return { banner: null, card: 'loading' };
  const f = data.floors.find((x) => x.id === floorId);
  const card = !data.floors.length ? 'none' : f && !f.members.length ? 'empty' : null;
  return { banner: data.blind || null, card };
}

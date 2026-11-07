// 侧栏用的数据：D 的侧栏认 D 自己的数据格式，这里把 M 的组（G 那套数据）翻成 D 的样子，再加上 D 侧栏要用的几个小工具（原样从 D/data.js 拷来）。
// 对外：viewOf(g) → D 格式的一组；refresh(views, groups) 把 views 这个数组就地换成最新的；以及 D 侧栏 import 的那些名字
import { current, stateOf, lead as leadOf } from './model.js';
export { LINES } from './model.js';

const M = 60e3;
export const PERSON_STATE = { working: '在干活', you: '等你', lead: '等组长', idle: '空闲', error: '出错' };
export const STALL_MIN = 60;
export const STATE_NAME = { you: '等你', stall: '好久没动', move: '在推进', done: '全做完' };

// —— M 的一组 → D 的一组 ——
export function viewOf(g) {
  const st = stateOf(g), c = current(g), L = leadOf(g);
  // 每个人在干嘛：M 的数据只记了「这一项谁在做」和「眼下在做什么」，按这两样推出来
  const person = (p) => {
    const onIt = !!c?.who.includes(p.name);
    let status = 'idle', doing = '这一项没轮到他';
    // 在等你时：组长等你回复（问的是什么写在看板最上面，这里不重复），这一项的组员也停下来等你定
    if (p.lead && st === 'need') { status = 'you'; doing = '等你回复'; }
    else if (st === 'need') { status = onIt ? 'you' : 'idle'; doing = onIt ? '等你定了再接着做' : '这一项没轮到他'; }
    else if (st === 'done') doing = '总计划都做完了';
    else if (st === 'stuck') doing = p.lead || onIt ? g.now : '这一项没轮到他';
    else if (onIt) { status = 'working'; doing = g.now; }
    else if (p.lead) { status = 'working'; doing = `带着组员做「${c.t}」`; }
    return { name: p.name, tool: p.tool, lead: !!p.lead, status, doing };
  };
  // 正在做的那项从什么时候开始：上一项做完的时候
  const prevDone = (i) => g.plan.slice(0, i).reverse().find((x) => x.st === 'done')?.at ?? g.lastMove;
  return {
    id: g.id, floor: g.floor, name: g.name, line: g.line, goal: g.title, last: g.lastMove,
    need: st === 'need' ? { who: L.name, what: g.need.q, since: g.need.since, page: g.need.page } : null,
    people: g.people.map(person),
    plan: g.plan.map((it, i) => ({ t: it.t, s: it.st, at: it.at, since: it.st === 'doing' ? prevDone(i) : undefined, who: it.who ?? [], why: it.why, before: it.decided ?? [] })),
    recent: g.recent.map((r) => ({ at: r.at, t: r.t })),
  };
}
export function refresh(views, groups) { views.splice(0, views.length, ...groups.map(viewOf)); return views; }

// —— 下面原样从 D/data.js 拷来 ——
export const doing = (g) => g.plan.find((it) => it.s === 'doing') ?? null;
export const doneCount = (g) => g.plan.filter((it) => it.s === 'done').length;
export const lead = (g) => g.people.find((x) => x.lead);
export const members = (g) => g.people.filter((x) => !x.lead);
export const stalled = (g, now = Date.now()) => !!doing(g) && now - g.last > STALL_MIN * M;
// 一组现在属于哪一类：you 等你 / stall 好久没动 / done 全做完 / move 在推进
export function state(g, now = Date.now()) {
  if (g.need) return 'you';
  if (!doing(g)) return 'done';
  if (stalled(g, now)) return 'stall';
  return 'move';
}
export function ago(t, now = Date.now()) {
  const m = Math.max(0, Math.round((now - t) / M));
  if (m < 1) return '刚刚';
  if (m < 60) return `${m} 分钟前`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} 小时${m % 60 >= 30 ? '半' : ''}前`;
  return `${Math.floor(h / 24)} 天前`;
}
export function dur(t, now = Date.now()) {
  const m = Math.max(1, Math.round((now - t) / M));
  if (m < 60) return `${m} 分钟`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h} 小时${m % 60 >= 30 ? '半' : ''}` : `${Math.floor(h / 24)} 天`;
}
export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// 去那一层楼：楼层页还不能直接跳到某一层，先带上楼层号打开
// 等你的事的查看页（楼层页那几页手工做好的）
export const askUrl = (need) => (need?.page ? `../../../办公楼/asks/${encodeURIComponent(need.page)}.html` : null);
export const floorUrl = (g) => `../../../办公楼/office.html#${encodeURIComponent(g.floor)}`;

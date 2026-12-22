// 进度的数据和规则：每组现在是什么状态、做到百分之几；演示时一条一条往前走。
// 对外：createModel() → { groups（在工作的组）, all（所有组）, byId(id), next(), answer(id, text), setWorking(n), on(fn) }；以及 stateOf / current / counts / progress / ago / lineStats
// 在工作的组（用户 11-06）：今天有动静的组（在动、等你、停了）才进会场；演示时用「调一调」挑几组在工作，其余的算今天没开工
import { sample, SCRIPT, LINES } from './data.js';

const MIN = 60 * 1000;
export const STUCK_MIN = 60; // 这么久没进展就算「停了」
export { LINES };

export const current = (g) => g.plan.find((p) => p.st === 'doing') ?? null;
export const indexOfCurrent = (g) => g.plan.findIndex((p) => p.st === 'doing');
export function counts(g) {
  const done = g.plan.filter((p) => p.st === 'done').length;
  return { done, total: g.plan.length };
}
// 0～1：做完的项算 1，正在做的项按做到几分之几（真数据里可能同时几项在做）；没有总计划是 0
export function progress(g) {
  return g.plan.length ? g.plan.reduce((s, p) => s + (p.st === 'done' ? 1 : p.st === 'doing' ? p.step / p.steps : 0), 0) / g.plan.length : 0;
}
// need 在等你、stuck 停了、moving 在动、done 全做完
export function stateOf(g, now = Date.now()) {
  if (g.state) return g.state; // 真数据直接给（见 真数据.js：没有来源的状态不猜）
  if (!current(g)) return 'done';
  if (g.need) return 'need';
  if (now - g.lastMove > STUCK_MIN * MIN) return 'stuck';
  return 'moving';
}
export const STATE_TEXT = { need: '在等你', stuck: '停了', moving: '在动', done: '做完了' };
// 先看在等你的、再看停了的
export const ATTENTION = { need: 0, stuck: 1, moving: 2, done: 3 };

export function ago(t, now = Date.now()) {
  const m = Math.floor((now - t) / MIN); // 舍掉零头，和问答台一样（答题面板里两边的时间并排摆着）
  if (m < 1) return '刚刚';
  if (m < 60) return `${m} 分钟前`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} 小时前`;
  return `${Math.floor(h / 24)} 天前`;
}
export const lead = (g) => g.people.find((p) => p.lead);

// 一条线上所有组合起来做到哪了
export function lineStats(groups, lineId) {
  const gs = groups.filter((g) => g.line === lineId);
  const done = gs.reduce((s, g) => s + counts(g).done, 0), total = gs.reduce((s, g) => s + counts(g).total, 0);
  const p = total ? gs.reduce((s, g) => s + progress(g) * g.plan.length, 0) / total : 0;
  const need = gs.filter((g) => stateOf(g) === 'need').length, stuck = gs.filter((g) => stateOf(g) === 'stuck').length;
  return { groups: gs, done, total, p, need, stuck };
}

export function createModel() {
  const all = sample();
  let groups = all.slice();
  const subs = [];
  let i = 0;
  const byId = (id) => all.find((g) => g.id === id);
  const emit = (out) => subs.forEach((fn) => fn(out));

  function apply(ev) {
    const g = byId(ev.id), c = current(g), now = Date.now();
    if (!c || !groups.includes(g)) return null; // 演示：今天没开工的组不往前走（不然它一动就进会场，组数自己变）
    const out = { id: g.id, kind: ev.do, item: c.t };
    if (ev.do === 'step') c.step = Math.min(c.step + 1, c.steps - 1);
    if (ev.do === 'finish') {
      c.st = 'done'; c.at = now; c.step = c.steps;
      g.recent.unshift({ t: c.t, at: now });
      const nx = g.plan.find((p) => p.st === 'todo');
      if (nx) Object.assign(nx, { st: 'doing', steps: 3 + (g.plan.indexOf(nx) % 3), step: 0, who: c.who, why: nextWhy(nx), decided: [] });
      out.next = nx?.t ?? null;
    }
    // 冒出一件在等你的事；这组已经有一件在等你了，就排在它后面，回复完那件再冒出来（一组同时只问你一件）
    if (ev.do === 'need') { if (g.need) (g.later ??= []).push(ev.ask); else g.need = { ...ev.ask, since: now }; }
    if (ev.do === 'answer') {
      c.decided.unshift({ at: now, text: ev.text });
      g.need = g.later?.length ? { ...g.later.shift(), since: now } : null;
      c.step = Math.min(c.step + 1, c.steps - 1);
      out.text = ev.text;
    }
    if (ev.now) g.now = ev.now;
    g.lastMove = now;
    return out;
  }

  // 演示：按 SCRIPT 走完一遍以后，随便挑一组在动的往前走一步
  function next() {
    let ev = SCRIPT[i++];
    if (!ev) {
      const moving = groups.filter((g) => stateOf(g) === 'moving');
      const g = moving[Math.floor(Math.random() * moving.length)];
      if (!g) return null;
      const c = current(g);
      ev = c.step + 1 >= c.steps ? { id: g.id, do: 'finish', now: `开始做「${g.plan.find((p) => p.st === 'todo')?.t ?? '收尾'}」` } : { id: g.id, do: 'step' };
    }
    const out = apply(ev);
    if (out) emit(out);
    return out;
  }

  // 演示：前 n 组在工作，其余的今天没开工
  function setWorking(n) {
    groups = all.slice(0, Math.max(1, Math.min(all.length, n)));
    emit({ kind: 'roster' });
  }

  // 你在发言台上定了一件事
  function answer(id, text) {
    const out = apply({ id, do: 'answer', text });
    if (out) emit(out);
    return out;
  }

  return { get groups() { return groups; }, lines: LINES, all, byId, next, answer, setWorking, on: (fn) => subs.push(fn) };
}

const nextWhy = (p) => `上一项做完了，按总计划顺序轮到「${p.t}」。`;

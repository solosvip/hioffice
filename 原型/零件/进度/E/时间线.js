// 方案 E 的一行：左边是哪组、谁在做；中间是最近几小时的时间线（右边缘就是现在）；右边是总计划做到第几项。
// 时间线上：小点＝做完一小步，带勾的大点＝做完总计划的一项，一根条＝正在做的这项从哪会儿做到现在，
// 斜纹的一段＝从最后一次推进到现在一直没动。
import { doing, doneCount, lead, state, ago, dur, esc } from './data.js';

const CHECK = '<svg viewBox="0 0 24 24"><path d="M6.5 12.5l3.6 3.6 7.4-7.6"/></svg>';
const hm = (t) => new Date(t).toTimeString().slice(0, 5);

export function axis(range, now = Date.now()) {
  const step = range <= 2 ? 30 : range <= 6 ? 60 : 240; // 分钟
  const start = now - range * 3600e3, ticks = [];
  let t = Math.ceil(start / (step * 60e3)) * step * 60e3;
  for (; t < now - step * 60e3 * 0.4; t += step * 60e3) ticks.push(t);
  return { start, now, ticks };
}
const pct = (t, ax) => Math.max(0, Math.min(100, ((t - ax.start) / (ax.now - ax.start)) * 100));

// 时间线上的点：总计划做完的项（大点）和做完的小步（小点）
function marks(g, ax) {
  const items = g.plan.filter((it) => it.s === 'done' && it.at >= ax.start).map((it) => ({ at: it.at, t: it.t, big: true, who: lead(g).name }));
  const titles = new Set(items.map((x) => x.t));
  const bits = g.recent.filter((r) => r.at >= ax.start && !titles.has(r.t) && !r.item).map((r) => ({ ...r, big: false }));
  return [...items, ...bits];
}

export function rowHtml(g, ax, { open, fresh }) {
  const s = state(g), cur = doing(g), n = doneCount(g), L = lead(g);
  const sub = s === 'you' ? `<span class="need">等你：${esc(g.need.what)}</span>`
    : `<span>${esc(L.name)}${g.people.length > 1 ? ` 等 ${g.people.length} 人` : ''} · ${esc(L.tool)}</span>`;
  const pill = { you: '等你', stall: '没动', move: '', done: '全做完' }[s];

  let track = ax.ticks.map((t) => `<i class="grid" style="left:${pct(t, ax)}%"></i>`).join('');
  if (cur) {
    const a = pct(cur.since, ax), cut = s === 'stall' ? pct(g.last, ax) : 100;
    const early = cur.since < ax.start;
    track += `<span class="bar${early ? ' early' : ''}" data-state="${s}" style="left:${a}%;width:${Math.max(0.6, cut - a)}%"></span>`;
    if (s === 'stall') track += `<span class="gap" style="left:${cut}%;width:${100 - cut}%"><span>停了 ${dur(g.last)}</span></span>`;
    const right = a > 58;
    track += `<span class="now-t${right ? ' r' : ''}" style="${right ? 'right:0' : `left:${a}%`}"><b>正在</b>${esc(cur.t)}<small>已做 ${dur(cur.since)}</small></span>`;
  } else {
    track += `<span class="now-t r" style="right:0"><b>总计划做完了</b></span>`;
  }
  track += marks(g, ax).map((m) => `<i class="mk${m.big ? ' big' : ''}${fresh && m.at === fresh ? ' new' : ''}" style="left:${pct(m.at, ax)}%"
    title="${esc(`${m.who} 做完：${m.t} · ${ago(m.at)}`)}">${m.big ? CHECK : ''}</i>`).join('');
  if (s === 'you') track += `<i class="ask" title="${esc(g.need.who)} 在等你"></i>`;

  return `<div class="row" data-id="${g.id}" data-state="${s}" data-open="${open}">
    <button class="who" aria-expanded="${open}" aria-controls="more-${g.id}" aria-label="${esc(`${g.floor} ${g.name}，${n}/${g.plan.length} 项${pill ? `，${pill}` : ''}${cur ? `，正在：${cur.t}` : ''}`)}">
      <span class="w1"><b>${g.floor}</b><span class="nm">${esc(g.name)}</span>${pill ? `<span class="pill">${pill}</span>` : ''}</span>
      <span class="w2">${sub}</span>
    </button>
    <div class="track" aria-hidden="true">${track}</div>
    <div class="cnt"><span><b>${n}</b>/${g.plan.length}</span><span class="pips">${g.plan.map((it) => `<i data-s="${it.s}"></i>`).join('')}</span></div>
  </div>`;
}

export function axisHtml(ax) {
  return `${ax.ticks.filter((t) => pct(t, ax) < 80).map((t) => `<span style="left:${pct(t, ax)}%">${hm(t)}</span>`).join('')}<span class="now" style="left:100%">现在 ${hm(ax.now)}</span>`;
}

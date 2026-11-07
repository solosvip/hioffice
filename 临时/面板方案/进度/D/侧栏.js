// 方案 D 的文字栏：没选组时是「全部」——一句话总结、三条线各做到哪、要留意的组、刚刚发生了什么；
// 选了一组就是这组的详情——谁在做、等你什么、总计划（正在做的那项写清为什么、前面定过什么）、最近做完、去那一层楼。
import { LINES, PERSON_STATE, STATE_NAME, doing, doneCount, lead, members, state, ago, dur, esc, floorUrl } from './data.js';

const today0 = () => new Date().setHours(0, 0, 0, 0);
const doneToday = (g) => g.plan.filter((it) => it.s === 'done' && it.at >= today0()).length + g.recent.filter((r) => !r.item && r.at >= today0()).length;
const CHECK = '<svg viewBox="0 0 24 24"><path d="M6.5 12.5l3.6 3.6 7.4-7.6"/></svg>';

export function createSide(el, groups, { onSelect }) {
  let id = null;

  function overview() {
    const st = groups.map((g) => state(g));
    const cnt = (s) => st.filter((x) => x === s).length;
    const items = groups.reduce((a, g) => a + doneToday(g), 0);
    const RANK = { you: 0, stall: 1, move: 2, done: 3 };
    const all = [...groups].sort((a, b) => RANK[state(a)] - RANK[state(b)] || b.last - a.last);
    return `<header class="s-head">
        <small>进度 · ${groups.length} 组</small>
        <h2>${cnt('you') ? `<em class="you">${cnt('you')} 组等你</em>` : '没有组等你'}${cnt('stall') ? `，<em class="stall">${cnt('stall')} 组好久没动</em>` : ''}</h2>
        <p>${cnt('move')} 组在推进 · 今天做完 ${items} 件</p>
      </header>
      <section class="lines">${LINES.map((l) => {
        const gs = groups.filter((g) => g.line === l.id), d = gs.reduce((a, g) => a + doneCount(g), 0), all = gs.reduce((a, g) => a + g.plan.length, 0);
        return `<div class="ln" data-line="${l.id}"><i></i><b>${l.name}</b><span>${gs.length} 组</span>
          <span class="meter" role="img" aria-label="${d}/${all} 项"><span style="--k:${d / all}"></span></span><span class="num">${d}/${all}</span></div>`;
      }).join('')}</section>
      <section><h3>各组（要你留意的在前）</h3><ul class="rows">${all.map((g) => row(g)).join('')}</ul></section>
      <section><h3>刚刚</h3><ul class="feed">${feed.slice(0, 5).map((f) => `<li><time>${ago(f.at)}</time><span>${esc(f.text)}</span></li>`).join('')}</ul></section>
      <p class="hint">点左边的路、小人或名字牌，看这一组的总计划</p>`;
  }
  // 还没发生新鲜事时，「刚刚」先用各组最近做完的
  const seed = () => groups.flatMap((g) => g.recent.map((r) => ({ at: r.at, text: `${g.floor} ${r.who}：${r.t}` }))).sort((a, b) => b.at - a.at);
  const feed = seed();

  function row(g) {
    const s = state(g), cur = doing(g);
    const why = s === 'you' ? g.need.what : s === 'stall' ? `${dur(g.last)}没动 · ${lead(g).doing}` : '';
    const pill = { you: '等你', stall: '没动', move: ago(g.last), done: '全做完' }[s];
    return `<li><button class="row" data-id="${g.id}" data-state="${s}">
      <span class="r1"><b>${g.floor}</b> ${esc(g.name)}<span class="cnt">${doneCount(g)}/${g.plan.length}</span><span class="pill">${pill}</span></span>
      ${why ? `<span class="r2">${esc(why)}</span>` : ''}<span class="r3">正在：${cur ? esc(cur.t) : '—'} · ${esc(lead(g).name)}${members(g).length ? ` 等 ${g.people.length} 人` : ''}</span></button></li>`;
  }

  function person(p) {
    return `<li class="pp" data-st="${p.status}"><i></i><span class="pn">${esc(p.name)}${p.lead ? '<em>组长</em>' : ''}<small>${esc(p.tool)}</small></span>
      <span class="pd"><b>${PERSON_STATE[p.status]}</b> · ${esc(p.doing)}</span></li>`;
  }

  function item(it, i) {
    const mark = it.s === 'done' ? CHECK : it.s === 'doing' ? '<i></i>' : i + 1;
    const right = it.s === 'done' && it.at ? `<time>${ago(it.at)}</time>` : it.s === 'doing' ? `<time>已做 ${dur(it.since)}</time>` : '';
    const more = it.s === 'doing' ? `<div class="why"><p><b>为什么做</b>${esc(it.why)}</p>
      ${it.before?.length ? `<p><b>前面定过</b></p><ul>${it.before.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}</div>` : '';
    return `<li class="it" data-s="${it.s}"><span class="mk">${mark}</span><span class="tt">${esc(it.t)}${right}</span>${more}</li>`;
  }

  function detail(g) {
    const s = state(g), n = doneCount(g);
    return `<header class="s-head">
        <button class="back" data-back>← 全部 ${groups.length} 组</button>
        <small><span class="dot" data-line="${g.line}"></span>${g.floor} · ${LINES.find((l) => l.id === g.line).name}</small>
        <h2>${esc(g.name)} <span class="st" data-state="${s}">${STATE_NAME[s]}</span></h2>
        <p>${esc(g.goal)} · 做完 ${n}/${g.plan.length} 项 · ${ago(g.last)}推进</p>
      </header>
      ${g.need ? `<div class="need"><b>${esc(g.need.who)} 在等你</b><span>${esc(g.need.what)}</span></div>` : ''}
      <section><h3>谁在做</h3><ul class="people">${[lead(g), ...members(g)].map(person).join('')}</ul></section>
      <section><h3>总计划</h3><ol class="plan">${g.plan.map(item).join('')}</ol></section>
      <section><h3>最近做完</h3><ul class="feed">${g.recent.slice(0, 4).map((r) => `<li><time>${ago(r.at)}</time><span>${esc(r.who)}：${esc(r.t)}</span></li>`).join('')}</ul></section>
      <a class="go" href="${floorUrl(g)}" target="_blank" rel="noopener">去 ${g.floor} 看看 →</a>`;
  }

  function render() {
    const keep = el.scrollTop;
    const g = id && groups.find((x) => x.id === id);
    el.innerHTML = g ? detail(g) : overview();
    el.dataset.mode = g ? 'group' : 'all';
    el.scrollTop = keep;
  }
  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-back]')) return onSelect(null);
    const r = e.target.closest('.row');
    if (r) onSelect(r.dataset.id);
  });

  return {
    show(next) { const changed = next !== id; id = next; render(); if (changed) el.scrollTop = 0; },
    push(text) { feed.unshift({ at: Date.now(), text }); feed.length = Math.min(feed.length, 12); },
    render,
  };
}

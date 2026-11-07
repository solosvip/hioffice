// 方案 K 的说明栏：没选组时讲怎么看（离你多远、绕到哪儿），列出哪些组离你最近；
// 选了一组，讲这座岛为什么在这一圈、绕到了哪一项，正在做的那项为什么做、前面定过什么，谁在岛上，去那一层楼。
import { LINES, PERSON_STATE, doing, doneCount, lead, members, state, ago, dur, esc, floorUrl } from './data.js';

const WHERE = { you: '在最里圈：它在等你', stall: '漂到了最外圈：好久没动', move: '在中间一圈：自己在往前走', done: '绕完一整圈：总计划做完了' };
const RANK = { you: 0, stall: 1, move: 2, done: 3 };

export function overviewHtml(groups) {
  const list = [...groups].sort((a, b) => RANK[state(a)] - RANK[state(b)]);
  return `<h2>怎么看</h2>
    <p><b>离你多近，就有多需要你。</b>最里圈的在等你，还拉着一根绳；中间一圈在自己往前走；最外圈的好久没动，漂远了。</p>
    <p><b>绕到哪儿，就做到哪儿。</b>每座岛从正上方出发、顺时针绕，一整圈是它的整份总计划。</p>
    <p class="lines">${LINES.map((l) => `<span data-line="${l.id}"><i class="sw"></i>${l.name}</span>`).join('')}<small>岛面的颜色</small></p>
    <h3>由近到远</h3>
    <ul class="rows">${list.map((g) => `<li><button class="row" data-id="${g.id}" data-state="${state(g)}"><b>${g.floor}</b> ${esc(g.name)}
      <span>${state(g) === 'you' ? '等你' : state(g) === 'stall' ? `停了 ${dur(g.last)}` : `${doneCount(g)}/${g.plan.length}`}</span></button></li>`).join('')}</ul>`;
}

export function detailHtml(g) {
  const s = state(g), cur = doing(g);
  return `<button class="x" data-close aria-label="关上">×</button>
    <small class="kick"><i class="sw" data-line="${g.line}"></i>${g.floor} · ${LINES.find((l) => l.id === g.line).name} · ${esc(g.goal)}</small>
    <h2>${esc(g.name)}</h2>
    <p class="where" data-state="${s}">${WHERE[s]}；绕到第 ${cur ? g.plan.indexOf(cur) + 1 : g.plan.length} / ${g.plan.length} 项</p>
    ${cur ? `<div class="now"><small>正在做 · 已做 ${dur(cur.since)}</small><b>${esc(cur.t)}</b>
      <p><span>为什么做</span>${esc(cur.why)}</p>
      ${cur.before?.length ? `<p><span>前面定过</span>${cur.before.map(esc).join('；')}</p>` : ''}
      ${g.need ? `<p class="ask"><span>${esc(g.need.who)} 在等你</span>${esc(g.need.what)}</p>` : ''}</div>` : ''}
    <h3>这一圈的总计划</h3>
    <ol class="items">${g.plan.map((it) => `<li data-s="${it.s}"><i></i><span>${esc(it.t)}</span><small>${it.s === 'done' ? (it.at ? ago(it.at) : '做完') : it.s === 'doing' ? '岛在这' : ''}</small></li>`).join('')}</ol>
    <h3>岛上的人</h3>
    <ul class="people">${[lead(g), ...members(g)].map((p) => `<li data-st="${p.status}"><i></i><b>${esc(p.name)}</b>${p.lead ? '<em>组长</em>' : ''}<small>${esc(p.tool)}</small><span>${PERSON_STATE[p.status]} · ${esc(p.doing)}</span></li>`).join('')}</ul>
    <h3>最近做完</h3>
    <ul class="recent">${g.recent.slice(0, 4).map((r) => `<li><time>${ago(r.at)}</time><span>${esc(r.who)}：${esc(r.t)}</span></li>`).join('')}</ul>
    <a class="go" href="${floorUrl(g)}" target="_blank" rel="noopener">去 ${g.floor} 看看 →</a>`;
}

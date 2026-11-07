// 方案 F 点开一张卡后，盖住整格的那一页：这组的总计划从上到下排开，正在做的那项展开写清为什么、前面定过什么；
// 旁边是谁在做、最近做完了什么、去那一层楼。左上「← 全部」或 Esc 回去。
import { LINES, PERSON_STATE, STATE_NAME, doing, doneCount, lead, members, state, ago, dur, esc, floorUrl } from './data.js';
import { ring } from './卡片.js';

const CHECK = '<svg viewBox="0 0 24 24"><path d="M6.5 12.5l3.6 3.6 7.4-7.6"/></svg>';

export function sheetHtml(g) {
  const s = state(g), cur = doing(g);
  const plan = g.plan.map((it, i) => {
    const mark = it.s === 'done' ? CHECK : it.s === 'doing' ? '<i></i>' : i + 1;
    const meta = it.s === 'done' && it.at ? `做完 ${ago(it.at)}` : it.s === 'doing' ? `已做 ${dur(it.since)}` : '还没做';
    const open = it.s === 'doing' ? `<div class="p-why">
        <p><span>为什么做</span>${esc(it.why)}</p>
        ${it.before?.length ? `<p><span>前面定过</span></p><ul>${it.before.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}
        ${g.need ? `<p class="p-ask"><span>${esc(g.need.who)} 在等你</span>${esc(g.need.what)}</p>` : ''}
        ${s === 'stall' ? `<p class="p-stall"><span>停住了</span>${dur(g.last)}没有推进 · ${esc(lead(g).doing)}</p>` : ''}
      </div>` : `<p class="p-sub">${esc(it.why)}</p>`;
    return `<li data-s="${it.s}"><span class="pm">${mark}</span><div class="pt"><b>${esc(it.t)}</b><small>${meta}</small>${open}</div></li>`;
  }).join('');
  const people = [lead(g), ...members(g)].map((p) => `<li data-st="${p.status}"><span class="av" data-st="${p.status}">${esc([...p.name][0].toUpperCase())}</span>
      <span><b>${esc(p.name)}</b>${p.lead ? '<em>组长</em>' : ''}<small>${esc(p.tool)}</small><br><span class="pd">${PERSON_STATE[p.status]} · ${esc(p.doing)}</span></span></li>`).join('');
  const recent = g.recent.slice(0, 5).map((r) => `<li><time>${ago(r.at)}</time><span>${esc(r.who)}：${esc(r.t)}</span></li>`).join('');
  return `<div class="sh-in" role="dialog" aria-modal="true" aria-labelledby="sh-ttl">
    <header class="sh-head">
      <button class="back" data-back>← 全部</button>
      <span class="fl big">${g.floor}</span>
      <span class="sh-name"><b id="sh-ttl">${esc(g.name)}</b><small><i class="dot" data-line="${g.line}"></i>${LINES.find((l) => l.id === g.line).name} · ${esc(g.goal)} · <span class="st" data-state="${s}">${STATE_NAME[s]}</span></small></span>
      <span class="c-ring">${ring(g, 64)}</span>
    </header>
    <div class="sh-body">
      <section class="sh-plan"><h3>总计划 · 做完 ${doneCount(g)}/${g.plan.length}${cur ? ` · 正在第 ${g.plan.indexOf(cur) + 1} 项` : ''}</h3><ol class="plan">${plan}</ol></section>
      <aside class="sh-side">
        <section><h3>谁在做</h3><ul class="people">${people}</ul></section>
        <section><h3>最近做完</h3><ul class="recent">${recent}</ul></section>
        <a class="go" href="${floorUrl(g)}" target="_blank" rel="noopener">去 ${g.floor} 看看 →</a>
      </aside>
    </div>
  </div>`;
}

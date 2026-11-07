// 方案 E 点开一行后，在这一行下面展开：总计划排成一串（做完、正在做、没做），正在做的那项写清为什么、前面定过什么；
// 再列出谁在做、最近做完了什么，最后是「去那一层楼」。
import { LINES, PERSON_STATE, doing, lead, members, ago, dur, esc, floorUrl } from './data.js';

const CHECK = '<svg viewBox="0 0 24 24"><path d="M6.5 12.5l3.6 3.6 7.4-7.6"/></svg>';

export function detailHtml(g) {
  const cur = doing(g);
  const steps = g.plan.map((it, i) => `<li data-s="${it.s}" title="${esc(it.why)}">
      <span class="sm">${it.s === 'done' ? CHECK : it.s === 'doing' ? '<i></i>' : i + 1}</span><span class="st">${esc(it.t)}</span>
      ${it.s === 'done' && it.at ? `<time>${ago(it.at)}</time>` : ''}</li>`).join('');
  const why = cur ? `<div class="why">
      <div class="why-t"><small>正在做 · 第 ${g.plan.indexOf(cur) + 1} 项 · 已做 ${dur(cur.since)}</small><b>${esc(cur.t)}</b></div>
      <p><span>为什么做</span>${esc(cur.why)}</p>
      ${cur.before?.length ? `<p><span>前面定过</span>${cur.before.map(esc).join('；')}</p>` : ''}
      ${g.need ? `<p class="ask-l"><span>${esc(g.need.who)} 在等你</span>${esc(g.need.what)}</p>` : ''}
    </div>` : '<div class="why"><b>总计划全部做完了</b></div>';
  const people = [lead(g), ...members(g)].map((p) => `<li data-st="${p.status}"><i></i><b>${esc(p.name)}</b>${p.lead ? '<em>组长</em>' : ''}
      <small>${esc(p.tool)}</small><span>${PERSON_STATE[p.status]} · ${esc(p.doing)}</span></li>`).join('');
  const recent = g.recent.slice(0, 4).map((r) => `<li><time>${ago(r.at)}</time><span>${esc(r.who)}：${esc(r.t)}</span></li>`).join('');
  return `<div class="more-in">
    <div class="m-head"><span class="dot" data-line="${g.line}"></span>${esc(LINES.find((l) => l.id === g.line).name)} · ${esc(g.goal)}
      <a class="go" href="${floorUrl(g)}" target="_blank" rel="noopener">去 ${g.floor} →</a></div>
    <ol class="steps" aria-label="总计划">${steps}</ol>
    ${why}
    <div class="m-cols">
      <section><h4>谁在做</h4><ul class="people">${people}</ul></section>
      <section><h4>最近做完</h4><ul class="recent">${recent}</ul></section>
    </div>
  </div>`;
}

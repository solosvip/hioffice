// 方案 L 的「全文」：点开一篇，整版只讲这一组——现在在做什么、为什么、前面定过什么、在等你什么，
// 整份连载（总计划每一期哪天登的）、组里的人各在干什么、最近见报的几件，最后是去那一层楼。
import { LINES, PERSON_STATE, doing, doneCount, lead, members, state, ago, dur, esc, floorUrl } from './data.js';

const NUM = (i) => (i < 20 ? String.fromCharCode(0x2460 + i) : `(${i + 1})`);

export function fullHtml(g) {
  const s = state(g), cur = doing(g), L = lead(g);
  const plan = g.plan.map((it, i) => `<li data-s="${it.s}"><span class="n">${NUM(i)}</span><span class="t">${esc(it.t)}</span>
    <span class="w">${it.s === 'done' ? `${it.at ? ago(it.at) : ''}登完` : it.s === 'doing' ? `本期 · 已做 ${dur(it.since)}` : '待续'}</span>
    ${it.s !== 'done' && it.why ? `<span class="y">${esc(it.why)}</span>` : ''}</li>`).join('');
  return `<button class="x" data-close aria-label="关上全文">×</button>
    <p class="kicker">全文<span>${g.floor} · ${LINES.find((l) => l.id === g.line).name} · ${esc(g.goal)}</span></p>
    <h2 id="full-h">${s === 'you' ? `${esc(g.need.who)}：${esc(g.need.what)}` : `${g.floor} ${esc(g.name)}${s === 'stall' ? ` 停工 ${dur(g.last)}` : s === 'done' ? ' 总计划全部完成' : ` 连载到第 ${g.plan.indexOf(cur) + 1} 期`}`}</h2>
    <p class="by">本报记者 ${esc(L.name)} · ${ago(g.last)}发稿 · 已登 ${doneCount(g)}/${g.plan.length} 期</p>
    <div class="cols">
      ${cur ? `<p class="dropcap">眼下，${g.floor}「${esc(g.name)}」在做第 ${g.plan.indexOf(cur) + 1} 期「${esc(cur.t)}」，已经做了 ${dur(cur.since)}。</p>
        <p><b>为什么做：</b>${esc(cur.why)}。</p>
        ${cur.before?.length ? `<p><b>前面定过：</b>${cur.before.map(esc).join('；')}。</p>` : ''}
        ${g.need ? `<p class="ask"><b>${esc(g.need.who)} 在等你：</b>${esc(g.need.what)}</p>` : ''}
        ${s === 'stall' ? `<p class="ask"><b>停在哪：</b>${dur(g.last)}没有新进展，${esc(L.doing)}。</p>` : ''}` : `<p class="dropcap">这一组的 ${g.plan.length} 期连载已经全部登完。</p>`}
      <h3>整份连载</h3><ol class="plan">${plan}</ol>
      <h3>本组的人</h3><ul class="ppl">${[L, ...members(g)].map((p) => `<li data-st="${p.status}"><b>${esc(p.name)}</b>${p.lead ? '（组长）' : ''}<small>${esc(p.tool)}</small> ${PERSON_STATE[p.status]}：${esc(p.doing)}</li>`).join('')}</ul>
      <h3>最近见报</h3><ul class="rec">${g.recent.slice(0, 5).map((r) => `<li><time>${ago(r.at)}</time>${esc(r.who)} 做完「${esc(r.t)}」</li>`).join('')}</ul>
    </div>
    <a class="go" href="${floorUrl(g)}" target="_blank" rel="noopener">去 ${g.floor} 看看 →</a>`;
}

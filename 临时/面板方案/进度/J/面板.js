// 方案 J 的说明栏：没选组时说怎么看这个沙漏、三条线各漏下去多少；选了一组，就讲这组的几粒沙——
// 正在瓶颈里的那粒为什么做、前面定过什么，还有哪几粒在上面等着、哪几粒已经落下去，谁在做，去那一层楼。
import { LINES, PERSON_STATE, STATE_NAME, doing, doneCount, lead, members, state, ago, dur, esc, floorUrl } from './data.js';

export function overviewHtml(groups) {
  const lines = LINES.map((l) => {
    const gs = groups.filter((g) => g.line === l.id), d = gs.reduce((a, g) => a + doneCount(g), 0), all = gs.reduce((a, g) => a + g.plan.length, 0);
    return `<li data-line="${l.id}"><i class="sw"></i><b>${l.name}</b><span>${gs.length} 组 · 落下 ${d} / ${all} 粒</span></li>`;
  }).join('');
  return `<h2>怎么看</h2>
    <p>一粒沙是总计划里的一项。上面是还没做的，瓶颈里是每组正在做的那一粒，下面是做完的，越早做完压得越低。</p>
    <p>卡在瓶颈中间、旁边标着「你」的，是在等你放行的。灰的那粒，是好久没动了。</p>
    <h3>颜色是哪条线</h3><ul class="legend">${lines}</ul>
    <p class="hint">点一粒沙或右边的名字，看这一组。</p>`;
}

export function detailHtml(g) {
  const s = state(g), cur = doing(g), n = doneCount(g), todo = g.plan.filter((it) => it.s === 'todo');
  const item = (it, i) => `<li data-s="${it.s}"><i class="sw" data-line="${g.line}"></i><span>${esc(it.t)}</span>
    <small>${it.s === 'done' ? (it.at ? ago(it.at) : '做完') : it.s === 'doing' ? '正在做' : `第 ${i + 1} 项`}</small></li>`;
  return `<button class="x" data-close aria-label="关上">×</button>
    <small class="k">${g.floor} · ${LINES.find((l) => l.id === g.line).name} · ${esc(g.goal)}</small>
    <h2>${esc(g.name)} <span class="st" data-state="${s}">${STATE_NAME[s]}</span></h2>
    <p class="count">这组一共 <b>${g.plan.length}</b> 粒：落下去 <b>${n}</b> 粒，瓶颈里 <b>${cur ? 1 : 0}</b> 粒，上面还有 <b>${todo.length}</b> 粒。</p>
    ${cur ? `<div class="now"><small>瓶颈里的这粒 · 第 ${g.plan.indexOf(cur) + 1} 项 · 已做 ${dur(cur.since)}</small><b>${esc(cur.t)}</b>
      <p><span>为什么做</span>${esc(cur.why)}</p>
      ${cur.before?.length ? `<p><span>前面定过</span>${cur.before.map(esc).join('；')}</p>` : ''}
      ${g.need ? `<p class="ask"><span>${esc(g.need.who)} 在等你</span>${esc(g.need.what)}</p>` : ''}
      ${s === 'stall' ? `<p class="stall"><span>卡住了</span>${dur(g.last)}没往下漏 · ${esc(lead(g).doing)}</p>` : ''}</div>` : '<div class="now"><b>这组的沙全部漏完了</b></div>'}
    <h3>全部几粒</h3><ol class="items">${g.plan.map(item).join('')}</ol>
    <h3>谁在做</h3><ul class="people">${[lead(g), ...members(g)].map((p) => `<li data-st="${p.status}"><i></i><b>${esc(p.name)}</b>${p.lead ? '<em>组长</em>' : ''}<small>${esc(p.tool)}</small><span>${PERSON_STATE[p.status]} · ${esc(p.doing)}</span></li>`).join('')}</ul>
    <h3>最近做完</h3><ul class="recent">${g.recent.slice(0, 4).map((r) => `<li><time>${ago(r.at)}</time><span>${esc(r.who)}：${esc(r.t)}</span></li>`).join('')}</ul>
    <a class="go" href="${floorUrl(g)}" target="_blank" rel="noopener">去 ${g.floor} 看看 →</a>`;
}

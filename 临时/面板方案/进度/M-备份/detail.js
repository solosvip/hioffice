// 点开一组看到的内容：哪组、需要你/停了、谁在做、总计划（每项的状态；正在做的那项为什么做、前面定过什么）、最近做完、去那一层。
// 对外：detailHTML(g) → 一段 HTML（样式在 detail.css，外框由方案自己定）
import { LINES, current, counts, stateOf, ago, lead } from './model.js';
import { esc, floorHref } from './shell.js';

export function detailHTML(g) {
  const st = stateOf(g), c = current(g), L = lead(g), { done, total } = counts(g);
  return `
    <header class="d-head">
      <div><div class="d-k"><span class="fl">${g.floor}</span>${esc(LINES.find((l) => l.id === g.line).name)}</div>
        <h2>${esc(g.name)} <small>${esc(g.title)}</small></h2></div>
      <button class="d-close" aria-label="收起">收起</button>
    </header>
    <div class="d-body">
      ${st === 'need' ? `<p class="d-need"><b>需要你</b>「${esc(g.need.q)}」<span>${ago(g.need.since)}</span></p>` : ''}
      ${st === 'stuck' ? `<p class="d-stuck"><b>停了 ${Math.round((Date.now() - g.lastMove) / 60000)} 分钟</b>${esc(g.now)}</p>` : ''}
      <div class="d-ppl">${g.people.map((p) => `<span class="pp${c?.who.includes(p.name) ? ' on' : ''}"><i style="--c: var(--c-${p.look[1]})"></i>${esc(p.name)}<small>${p.lead ? '组长' : '组员'} · ${esc(p.tool)}</small></span>`).join('')}</div>
      <h3>总计划 <small>${total} 项 · 做完 ${done} 项 · 组长 ${esc(L.name)} 维护</small></h3>
      <ol class="d-plan">${g.plan.map((p, i) => `
        <li data-st="${p.st}"><span class="dot">${p.st === 'done' ? '✓' : i + 1}</span><div>
          <b>${esc(p.t)}</b>${p.st === 'done' ? `<small>${ago(p.at)}做完</small>` : p.st === 'todo' ? '<small>还没做</small>' : ''}
          ${p.st === 'doing' ? `
            <div class="d-cur"><div class="d-bar"><i style="width:${Math.round((p.step / p.steps) * 100)}%"></i></div><small>第 ${p.step + 1} 步 / 共 ${p.steps} 步 · ${esc(p.who.join('、'))}在做：${esc(g.now)}</small></div>
            <p class="d-why"><span>为什么做</span>${esc(p.why)}</p>
            ${p.decided.length ? `<div class="d-dec"><span>前面定过</span><ul>${p.decided.map((d) => `<li>${esc(d.text)}<small>${ago(d.at)}</small></li>`).join('')}</ul></div>` : ''}` : ''}
        </div></li>`).join('')}</ol>
      <h3>最近做完</h3>
      <ul class="d-recent">${g.recent.slice(0, 4).map((r) => `<li>${esc(r.t)}<small>${ago(r.at)}</small></li>`).join('')}</ul>
    </div>
    <footer class="d-foot"><a class="go-floor" href="${floorHref(g)}">去 ${g.floor} ${esc(g.name)}</a></footer>`;
}

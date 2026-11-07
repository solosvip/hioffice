// 问题面板：谁问的、哪层、等了多久、问的什么、为什么问、选项（推荐的标出来）、待定、搁置。三个方案共用这份内容，长相各自的 CSS 定。
import { waited } from './data.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function panelHTML(d, { round = 1, left = 0 } = {}) {
  return `
    <div class="p-who"><b>${esc(d.who)}</b><span class="p-tag">${esc(d.tool)}</span>${d.lead ? '<span class="p-tag ink">组长</span>' : ''}${d.permit ? '<span class="p-tag warn">要你点允许</span>' : ''}</div>
    <div class="p-meta"><span>${esc(d.floor)}</span><span class="p-wait">等了 ${waited(d.since)}</span><span class="p-round">第 ${round} 轮 · 还有 ${left} 件</span></div>
    <h2 class="p-q">${esc(d.q)}</h2>
    <p class="p-why"><b>为什么问</b>${esc(d.why)}</p>
    <div class="p-opts">${d.options.map((o, i) => `
      <button class="p-opt" data-i="${i}" data-rec="${i === d.pick}"><kbd>${i + 1}</kbd><span><b>${esc(o.label)}</b><small>${esc(o.note)}</small></span>${i === d.pick ? '<em>推荐</em>' : ''}</button>`).join('')}
    </div>
    <div class="p-acts">
      <button class="p-act" data-act="defer" title="这一轮别的都处理完，再轮到它">待定</button>
      <button class="p-act" data-act="shelve" title="先放一边，不再轮到；能放回队尾">搁置</button>
      <span class="p-hint">按 1~${d.options.length} 直接选</span>
    </div>`;
}

// 面板上的点击和数字键 → choose(i) / defer() / shelve()
export function wirePanel(el, { choose, defer, shelve }) {
  el.addEventListener('click', (e) => {
    const o = e.target.closest('.p-opt');
    if (o) return choose(Number(o.dataset.i));
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (a === 'defer') defer();
    if (a === 'shelve') shelve();
  });
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.target.closest?.('input, textarea')) return;
    if (/^[1-9]$/.test(e.key)) choose(Number(e.key) - 1);
  });
}
export { esc };

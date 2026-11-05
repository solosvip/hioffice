// 问题面板：谁问的、哪层、等了多久、问的什么、为什么问、选项（推荐的标出来）。
import { waited } from './data.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function panelHTML(d, { left = 0 } = {}) {
  return `
    <div class="p-who"><b>${esc(d.who)}</b><span class="p-tag">${esc(d.tool)}</span>${d.lead ? '<span class="p-tag ink">组长</span>' : ''}${d.permit ? '<span class="p-tag warn">要你点允许</span>' : ''}</div>
    <div class="p-meta"><span>${esc(d.floor)}</span><span class="p-wait">等了 ${waited(d.since)}</span><span class="p-left">还有 ${left} 件</span></div>
    <h2 class="p-q">${esc(d.q)}</h2>
    <p class="p-why"><b>为什么问</b>${esc(d.why)}</p>
    <div class="p-opts">${d.options.map((o, i) => `
      <button class="p-opt" data-i="${i}" data-rec="${i === d.pick}"><kbd>${i + 1}</kbd><span><b>${esc(o.label)}</b><small>${esc(o.note)}</small></span>${i === d.pick ? '<em>推荐</em>' : ''}</button>`).join('')}
    </div>
    <p class="p-hint">按 1~${d.options.length} 直接选 · 点队里的人先看他的</p>`;
}

// 面板上的点击和数字键 → choose(i)
export function wirePanel(el, { choose }) {
  el.addEventListener('click', (e) => {
    const o = e.target.closest('.p-opt');
    if (o) choose(Number(o.dataset.i));
  });
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.target.closest?.('input, textarea')) return;
    if (/^[1-9]$/.test(e.key)) choose(Number(e.key) - 1);
  });
}
export { esc };

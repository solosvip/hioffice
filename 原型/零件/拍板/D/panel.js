// 拍板卡片：极简说清楚一件事，够你当场定——谁问的、来自哪个项目、属于总计划哪一项、等了多久、
// 问的什么、为什么问（前因）、选项（推荐的标出来）；拿不准就点「查看详情」看完整的查看页。
import { waited } from './data.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// 来自哪：楼层名里已经带着项目名就不重复；再加上属于总计划哪一项
const fromOf = (d) => [d.floor, d.project && !d.floor.includes(d.project) ? d.project : '', d.plan && `总计划${d.plan}`].filter(Boolean).join(' · ');
// 谁问的那一行，卡片和查看页顶上共用
export function whoHTML(d, { left = 0 } = {}) {
  return `
    <div class="p-who"><b>${esc(d.who)}</b><span class="p-tag">${esc(d.tool)}</span>${d.lead ? '<span class="p-tag ink">组长</span>' : ''}${d.permit ? '<span class="p-tag warn">要你点允许</span>' : ''}</div>
    <div class="p-meta"><span class="p-from">${esc(fromOf(d))}</span><span class="p-wait">等了 ${waited(d.since)}</span><span class="p-left">还有 ${left} 件</span></div>`;
}

export function cardHTML(d, { left = 0, detail = true } = {}) {
  return `${whoHTML(d, { left })}
    <h2 class="p-q">${esc(d.q)}</h2>
    <p class="p-why"><b>为什么问</b>${esc(d.why)}</p>
    <div class="p-opts">${d.options.map((o, i) => `
      <button class="p-opt" data-i="${i}" data-rec="${i === d.pick}"><kbd>${i + 1}</kbd><span><b>${esc(o.label)}</b><small>${esc(o.note)}</small></span>${i === d.pick ? '<em>推荐</em>' : ''}</button>`).join('')}
    </div>
    <div class="p-foot">${detail ? '<button class="p-detail" data-detail>查看详情</button>' : ''}<span class="p-hint">按 1~${d.options.length} 直接选</span></div>`;
}
export { esc };

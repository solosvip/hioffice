// 方案 F 的一张卡（原样从 F/卡片.js 拷来，只改了数据从哪来；M 的侧栏总览用它，样式用 F 矮格子里那种一行的）：一组一张。左上是楼层，右上一圈进度环（一段一项：做完绿、正在做白、没做灰），
// 中间大字是正在做的事，下面一句话说清为什么排在这一栏（在等你什么 / 停了多久 / 刚做完什么），最底下是这组的人。
import { LINES, PERSON_STATE, doing, doneCount, lead, members, state, ago, dur, esc } from './侧栏数据.js';

// 进度环：一项一段。画的尺寸就是摆出来的尺寸（40）：线宽 4、半径 17，里面空 30，几分之几离环两边都有 3 像素以上。
// 段与段之间留 2 像素的缝（两头切齐，圆头会把缝盖住）；段多了缝按比例收，段不会算成负的
export function ring(g, size = 40) {
  const r = size / 2 - 3, C = 2 * Math.PI * r, n = g.plan.length, gap = n > 1 ? Math.min(2, C / n / 3) : 0, seg = C / n - gap;
  const 分子 = doneCount(g), 宽 = `${分子}/${n}`.length > 4; // 上下都是两位数：字收小一号，才不挤到环上
  const arcs = g.plan.map((it, i) => `<circle r="${r}" cx="${size / 2}" cy="${size / 2}" data-s="${it.s}"
      stroke-dasharray="${seg} ${C - seg}" stroke-dashoffset="${-(i * C) / n}"></circle>`).join('');
  return `<svg class="ring" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true"><g transform="rotate(-90 ${size / 2} ${size / 2})">${arcs}</g></svg>
    <span class="ring-n"${宽 ? ' data-wide' : ''}><b>${分子}</b>/${n}</span>`;
}

function face(p) {
  return `<span class="av" data-st="${p.status}" title="${esc(`${p.name}${p.lead ? '（组长）' : ''} · ${PERSON_STATE[p.status]} · ${p.doing}`)}">
    ${esc([...p.name][0].toUpperCase())}</span>`;
}

export function cardHtml(g) {
  const s = state(g), cur = doing(g), L = lead(g), r0 = g.recent[0];
  const line = LINES.find((l) => l.id === g.line).name;
  const why = s === 'you' ? `<p class="c-why you"><b>${esc(g.need.who)} 问你</b>${esc(g.need.what)}</p>`
    : s === 'stall' ? `<p class="c-why stall"><b>停了 ${dur(g.last)}</b>${esc(L.doing)}</p>`
    : r0 ? `<p class="c-why"><b>${ago(r0.at)}</b>做完 ${esc(r0.t)}</p>` : '';
  const ppl = [L, ...members(g)];
  return `<article class="card" data-id="${g.id}" data-state="${s}">
    <button class="c-open" aria-label="${esc(`${g.floor} ${g.name}，${doneCount(g)}/${g.plan.length} 项，正在：${cur ? cur.t : '全部做完'}。打开看总计划`)}"></button>
    <header class="c-top">
      <span class="fl">${g.floor}</span>
      <span class="c-name"><b>${esc(g.name)}</b><small><i class="dot" data-line="${g.line}"></i>${line} · ${esc(g.goal)}</small></span>
      <span class="c-ring">${ring(g)}</span>
    </header>
    <div class="c-now"><small>${cur ? `正在做 · 第 ${g.plan.indexOf(cur) + 1} 项` : '总计划'}</small><b>${cur ? esc(cur.t) : '全部做完了'}</b></div>
    ${why}
    <footer class="c-ppl"><span class="avs">${ppl.map(face).join('')}</span><span class="c-who">${esc(L.name)}${ppl.length > 1 ? ` 带 ${ppl.length - 1} 人` : ''}</span></footer>
  </article>`;
}

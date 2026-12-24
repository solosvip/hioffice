// 点到某个 AI 时冒出来的小气泡：名字、哪层、状态和多久了、停住为什么、在做什么、「切过去」和没切成的那句话。
// 本层的人：气泡跟着小人走（每帧按小人头顶的位置摆）；别的楼层的人：气泡贴在点的那一行旁边。
// 本层的人气泡底部多一排小圆点，调试时用来换状态；只在打开「调试」时显示（panels.css 的 .debug-on）
import { STATUS_NAME } from '../badge.js';
import { ago, needsYou, waitsLead, statusText } from './board.js';
import { shapeVars } from './bubble-shape.js';
import { goButton } from './jumps.js';

const STATUSES = ['working', 'waiting', 'done', 'idle', 'error'];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const GAP = 16; // 气泡和那一行之间留多少
const TAIL = 16; // 跟着小人时气泡底边离头顶状态牌多远：箭头尖伸出约 10，再留 6 的空

export function setupBubble({ board, jumps, onStatus, onGo, onLook, onClose, onHover, bounds }) {
  const el = document.getElementById('bubble');
  let cur = null; // { floor, name, debug, locate, rect }
  let last = ''; // 上一次画的内容
  let over = false; // 鼠标在气泡上
  const hover = (on) => { if (cur && over !== on) { over = on; onHover?.(cur.floor, cur.name, on); } };
  el.addEventListener('pointerenter', () => hover(true));
  el.addEventListener('pointerleave', () => hover(false));

  function render() {
    if (!cur) return;
    const m = board.member(cur.floor, cur.name);
    if (!m) { hide(); return; }
    const f = board.floor(cur.floor);
    const since = ago(m.since);
    el.dataset.status = m.status;
    const sub = [`${f.label} ${f.name}`, m.tool].filter(Boolean).join(' · ');
    // 问答台上有事等你的，「查看」在前、「切过去」在后；别的只有「切过去」；切不过去的不露，也不留空
    const look = needsYou(m) && !m.ask?.去;
    const go = !m.live || m.canGo ? goButton(look ? 'ghost-s' : 'go', jumps.going(m.name)) : '';
    const miss = jumps.failed(m.name);
    // 三组：是谁（名字、哪层用什么）/ 现在怎样（状态、在做什么）/ 按钮；所有内容靠同一条左边线
    const html = `
      <header><div class="who"><p class="name"><b title="${esc(m.name)}">${esc(m.name)}</b>${m.lead ? '<em class="tag lead">组长</em>' : ''}</p>
        <p class="sub">${esc(sub)}</p></div>
        <button class="x" aria-label="关闭"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header>
      <div class="now"><p class="state" data-status="${waitsLead(m) ? 'lead' : m.status}"><i class="dot"></i>${statusText(m)} · ${since === '刚刚' ? '刚刚开始' : `已经 ${since}`}</p>
        ${m.reason ? `<p class="reason" title="${esc(m.reason)}">${esc(m.reason)}</p>` : ''}<p class="doing" title="${esc(m.doing)}">${esc(m.doing)}</p></div>
      ${miss ? `<p class="miss" role="alert">${esc(miss)}</p>` : ''}
      ${look ? `<div class="acts"><button class="go" data-look>查看它在问什么</button>${go}</div>` : go}
      ${cur.debug ? `<div class="dbg" aria-label="调试：换状态">${STATUSES.map((s) =>
        `<button data-s="${s}" aria-pressed="${m.status === s}" title="调试：换成${STATUS_NAME[s]}"><i class="dot" data-status="${s}"></i></button>`).join('')}</div>` : ''}`;
    if (html === last) return; // 内容没变就不重画，免得气泡闪
    const held = ['[data-go]', '[data-look]', '.x'].find((s) => el.contains(document.activeElement) && document.activeElement.matches(s));
    el.innerHTML = last = html;
    if (held) el.querySelector(held)?.focus({ preventScroll: true }); // 键盘停在哪个按钮上，重画完还停在那
  }
  // 键盘打开的气泡：焦点跟过来，落在最该按的那个按钮上
  const focus = () => (el.querySelector('[data-look]') ?? el.querySelector('[data-go]') ?? el.querySelector('.x'))?.focus({ preventScroll: true });

  function show(floor, name, { debug = false, locate = null, rect = null } = {}) {
    hover(false);
    cur = { floor, name, debug, locate, rect };
    el.hidden = false;
    document.body.classList.add('bubble-open');
    render();
    place();
    el.classList.remove('in'); void el.offsetWidth; el.classList.add('in');
  }
  function hide() {
    if (!cur) return;
    hover(false); // 点 × 或按 Esc 关掉时鼠标还在上面，也要让它接着走
    const was = cur;
    cur = null;
    el.hidden = true;
    document.body.classList.remove('bubble-open');
    onClose?.(was);
  }

  // 摆位置：跟着小人时放在头顶状态牌上方（头顶上面放不下就放脚下，脚下也放不下就贴上沿），人走出画面气泡跟着出去；
  // 贴着行时放在那一行旁边，不出画面中间那块
  // 外形：大小或尖角方向变了才重新算轮廓
  let shapeKey = '';
  function reshape(tail) {
    const w = el.offsetWidth, h = el.offsetHeight, key = `${w}x${h}${tail}`;
    if (key === shapeKey) return;
    shapeKey = key;
    const css = getComputedStyle(el);
    const vars = shapeVars(w, h, tail, parseFloat(css.getPropertyValue('--r-l')), css.getPropertyValue('--glass-rim').trim());
    for (const [k, v] of Object.entries(vars)) el.style.setProperty(k, v);
  }

  function place() {
    if (!cur) return;
    if (matchMedia('(max-width: 760px)').matches) { el.style.left = el.style.top = ''; el.classList.remove('tail'); reshape(null); return; }
    const w = el.offsetWidth, h = el.offsetHeight, B = bounds();
    let x, y, below = false, pinned = false;
    const p = cur.locate?.();
    if (p) {
      x = p.x - w / 2;
      y = p.top - h - TAIL;
      if (y < B.top && p.top > B.top) { y = p.bottom + TAIL; below = true; }
      // 小窗口里头顶、脚下都放不下：贴着上沿放（盖住一点小人也要让整个气泡和按钮看得见）
      if (below && y + h > B.bottom - 8) { y = B.top; below = false; pinned = true; }
    } else if (cur.rect) {
      const r = cur.rect;
      x = r.left < innerWidth / 2 ? r.right + GAP : r.left - w - GAP;
      y = r.top;
      x = Math.min(B.right - w - 8, Math.max(B.left + 8, x));
      y = Math.min(B.bottom - h - 8, Math.max(B.top, y));
    } else return;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.classList.toggle('below', below);
    el.classList.toggle('tail', !!p && !pinned);
    reshape(p && !pinned ? (below ? 'up' : 'down') : null);
  }

  el.addEventListener('click', (e) => {
    if (!cur) return;
    if (e.target.closest('.x')) { hide(); return; }
    if (e.target.closest('[data-go]')) { onGo(cur.floor, cur.name); return; }
    if (e.target.closest('[data-look]')) { onLook(cur.floor, cur.name); return; }
    const b = e.target.closest('[data-s]');
    if (b) onStatus(cur.floor, cur.name, b.dataset.s);
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
  board.subscribe(render);
  return { show, hide, place, render, focus, get current() { return cur; } };
}

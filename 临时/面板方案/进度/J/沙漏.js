// 方案 J 的沙漏：所有组的总计划项都是一粒沙，混在同一个沙漏里。
// 上面一格＝还没做（离瓶颈越近越先做），瓶颈里＝各组正在做的那一粒，下面一格＝做完的，越早做完压得越低。
// 等你的那几粒卡在瓶颈正中、旁边标「你」；瓶颈右边每粒拉一根引线，写这组是谁、正在做什么。
// 只管摆放和画；数据变了调 layout()，沙粒按 id 保留，挪位置时自己落下去（CSS 过渡）。
import { doing, doneCount, lead, state, dur, esc } from './data.js';

const F = { topEnd: 0.3, neckTop: 0.38, neckBot: 0.62, botStart: 0.7 }; // 沙漏各段在高度上的位置（0 顶 ～ 1 底）
const RANK = { move: 0, you: 1, stall: 2 };

export function createGlass(wrap, groups, { onSelect }) {
  const svg = wrap.querySelector('.glass'), box = wrap.querySelector('.grains'), tagBox = wrap.querySelector('.tags');
  const els = new Map(); // 沙粒 id → 元素
  let sel = null, geo = null;

  // —— 沙漏的形状：给出某个高度上内壁有多宽 ——
  function widthAt(f, W, nw) {
    if (f <= F.topEnd || f >= F.botStart) return W;
    if (f < F.neckTop) return W + (nw - W) * ((f - F.topEnd) / (F.neckTop - F.topEnd));
    if (f <= F.neckBot) return nw;
    return nw + (W - nw) * ((f - F.neckBot) / (F.botStart - F.neckBot));
  }
  // 从 fFrom 往 fTo 一排一排码沙粒（蜂窝错开），返回每粒的中心
  function rows(n, d, g, fFrom, fTo) {
    const out = [], dir = fTo > fFrom ? 1 : -1, step = (d * 0.88) / g.H;
    let f = fFrom + (dir * d) / 2 / g.H, k = 0;
    while (out.length < n && (dir > 0 ? f <= fTo : f >= fTo)) {
      const w = Math.min(widthAt(f - (dir * d) / 2 / g.H, g.W, g.nw), widthAt(f + (dir * d) / 2 / g.H, g.W, g.nw)) - 6;
      const cnt = Math.max(1, Math.floor(w / d)), jig = cnt > 1 && cnt * d + d / 2 <= w ? (k % 2 ? d / 4 : -d / 4) : 0;
      const m = Math.min(cnt, n - out.length), x0 = g.cx - ((m - 1) * d) / 2 + (m === cnt ? jig : 0);
      for (let i = 0; i < m; i++) out.push([x0 + i * d, g.y0 + f * g.H]);
      f += dir * step; k++;
    }
    return out;
  }
  const capacity = (d, g, from, to) => rows(9999, d, g, from, to).length;

  function geometry() {
    const w = wrap.clientWidth, h = wrap.clientHeight;
    // 沙粒先按瓶颈放得下几粒定大小，再找刚好装得下全部沙的最窄沙漏（窄了沙才堆得起来）
    const H = h - 24, Wmax = Math.min(h * 0.46, w * 0.42, 360), side = 58;
    const total = groups.reduce((a, g) => a + g.plan.length, 0);
    const todo = groups.reduce((a, g) => a + g.plan.filter((it) => it.s === 'todo').length, 0);
    const neckN = Math.max(1, groups.filter((g) => doing(g)).length);
    const g = { w, h, H, W: Wmax, cx: side + Wmax / 2, y0: 12, nw: 0, d: 10 };
    for (let d = Math.min(40, ((F.neckBot - F.neckTop) * H) / (neckN + 0.6)); d > 8; d -= 0.5) {
      g.d = d; g.nw = d * 1.5;
      for (let W = d * 4; W <= Wmax; W += d / 2) {
        g.W = W;
        if (capacity(d, g, 1, F.neckBot) >= total + 2 && capacity(d, g, F.neckTop, 0) >= todo) { g.cx = side + W / 2; return g; }
      }
    }
    g.W = Wmax; g.cx = side + Wmax / 2;
    return g;
  }

  function outline(g) {
    const L = g.cx - g.W / 2, R = g.cx + g.W / 2, nl = g.cx - g.nw / 2, nr = g.cx + g.nw / 2, y = (f) => g.y0 + f * g.H, r = 18;
    return `M ${L + r} ${y(0)} H ${R - r} Q ${R} ${y(0)} ${R} ${y(0) + r} V ${y(F.topEnd)} L ${nr} ${y(F.neckTop)} V ${y(F.neckBot)} L ${R} ${y(F.botStart)}
      V ${y(1) - r} Q ${R} ${y(1)} ${R - r} ${y(1)} H ${L + r} Q ${L} ${y(1)} ${L} ${y(1) - r} V ${y(F.botStart)} L ${nl} ${y(F.neckBot)} V ${y(F.neckTop)}
      L ${L} ${y(F.topEnd)} V ${y(0) + r} Q ${L} ${y(0)} ${L + r} ${y(0)} Z`;
  }

  function grain(id, g, it, s) {
    let el = els.get(id);
    if (!el) {
      el = document.createElement('span');
      el.className = 'g';
      el.dataset.gid = g.id;
      el.dataset.line = g.line;
      el.textContent = g.floor.replace('F', '');
      el.addEventListener('click', () => onSelect(g.id));
      box.appendChild(el);
      els.set(id, el);
    }
    el.dataset.s = it.s;
    el.dataset.state = s;
    el.title = `${g.floor} ${g.name}：${it.t}（${it.s === 'done' ? '做完了' : it.s === 'doing' ? '正在做' : '还没做'}）`;
    return el;
  }
  const place = (el, x, y, d) => { el.style.setProperty('--d', `${d}px`); el.style.transform = `translate(${x - d / 2}px, ${y - d / 2}px)`; };

  function layout() {
    const g = geo = geometry(), d = g.d;
    wrap.dataset.tiny = d < 17 ? 'yes' : 'no';
    svg.setAttribute('viewBox', `0 0 ${g.w} ${g.h}`);
    const yN = (f) => g.y0 + f * g.H;
    // 做完的：按做完的时间，最早的压在最底下
    const done = groups.flatMap((gr) => gr.plan.filter((it) => it.s === 'done').map((it) => ({ gr, it }))).sort((a, b) => (a.it.at ?? 0) - (b.it.at ?? 0));
    // 还没做的：每组下一项离瓶颈最近，再下一项往上，依次轮着排
    const queues = groups.map((gr) => gr.plan.filter((it) => it.s === 'todo').map((it) => ({ gr, it })));
    const todo = [];
    for (let k = 0; queues.some((q) => q[k]); k++) for (const q of queues) if (q[k]) todo.push(q[k]);
    const neck = groups.filter((gr) => doing(gr)).sort((a, b) => RANK[state(a)] - RANK[state(b)] || parseInt(b.floor) - parseInt(a.floor));
    const seen = new Set();
    const put = ({ gr, it }, [x, y], dd = d) => { const id = `${gr.id}:${gr.plan.indexOf(it)}`; seen.add(id); place(grain(id, gr, it, state(gr)), x, y, dd); };
    rows(done.length, d, g, 1, F.neckBot).forEach((pt, i) => put(done[i], pt));
    rows(todo.length, d, g, F.neckTop, 0).forEach((pt, i) => put(todo[i], pt));
    const nd = Math.min(d, ((F.neckBot - F.neckTop) * g.H) / (neck.length + 0.4));
    const neckPts = neck.map((gr, i) => [g.cx, yN(F.neckTop) + nd * (i + 0.7)]);
    neck.forEach((gr, i) => put({ gr, it: doing(gr) }, neckPts[i], nd * 0.94));
    for (const [id, el] of els) if (!seen.has(id)) { el.remove(); els.delete(id); }

    // 沙漏外框和三段的名字
    const nTodo = todo.length, nDone = done.length;
    const youI = neck.map((gr, i) => (state(gr) === 'you' ? i : -1)).filter((i) => i >= 0);
    svg.innerHTML = `<path class="wall" d="${outline(g)}"/>
      <text class="zl" x="${g.cx - g.W / 2 - 10}" y="${yN(F.topEnd / 2)}"><tspan x="${g.cx - g.W / 2 - 10}">还没做</tspan><tspan class="zn" x="${g.cx - g.W / 2 - 10}" dy="22">${nTodo}</tspan></text>
      <text class="zl" x="${g.cx - g.W / 2 - 10}" y="${yN((F.botStart + 1) / 2)}"><tspan x="${g.cx - g.W / 2 - 10}">做完</tspan><tspan class="zn" x="${g.cx - g.W / 2 - 10}" dy="22">${nDone}</tspan></text>
      ${youI.length ? `<g class="you-mark"><path d="M ${g.cx - g.nw / 2 - 8} ${neckPts[youI[0]][1] - nd / 2} h -6 V ${neckPts[youI.at(-1)][1] + nd / 2} h 6"/>
        <text x="${g.cx - g.nw / 2 - 20}" y="${(neckPts[youI[0]][1] + neckPts[youI.at(-1)][1]) / 2 + 5}">你</text></g>` : ''}`;
    tags(g, neck, neckPts);
    paintSel();
  }

  // 瓶颈右边的引线和名字牌：名字牌在右边均匀摊开，引线从沙粒拉过去
  function tags(g, neck, pts) {
    const left = g.cx + g.W / 2 + 28, width = g.w - left - 4;
    const gap = Math.min(64, (g.h - 16) / Math.max(1, neck.length));
    const mid = g.y0 + ((F.neckTop + F.neckBot) / 2) * g.H, top = Math.max(4, Math.min(g.h - gap * neck.length - 4, mid - (gap * neck.length) / 2));
    tagBox.style.setProperty('--tag-w', `${width}px`);
    tagBox.dataset.tight = gap < 50 ? 'yes' : 'no';
    let lines = '';
    const focused = tagBox.contains(document.activeElement) && document.activeElement.dataset.gid;
    tagBox.innerHTML = neck.map((gr, i) => {
      const s = state(gr), cur = doing(gr), ty = top + gap * (i + 0.5), [x, y] = pts[i], L = lead(gr);
      lines += `<path class="lead-line" data-state="${s}" data-gid="${gr.id}" d="M ${x + 8} ${y} C ${left - 30} ${y}, ${left - 40} ${ty}, ${left - 4} ${ty}"/>`;
      const sub = s === 'you' ? `等你：${esc(gr.need.what)}` : s === 'stall' ? `停了 ${dur(gr.last)} · ${esc(cur.t)}` : `正在：${esc(cur.t)}`;
      return `<button class="tag" data-gid="${gr.id}" data-state="${s}" style="top:${ty}px;left:${left}px">
        <span class="t1"><b>${gr.floor}</b><span class="nm">${esc(gr.name)}</span><span class="n">${doneCount(gr)}/${gr.plan.length}</span><span class="who">${esc(L.name)}${gr.people.length > 1 ? ` 等 ${gr.people.length} 人` : ''}</span></span>
        <span class="t2">${sub}</span></button>`;
    }).join('');
    svg.insertAdjacentHTML('beforeend', lines);
    if (focused) tagBox.querySelector(`.tag[data-gid="${focused}"]`)?.focus({ preventScroll: true });
  }
  tagBox.addEventListener('click', (e) => { const b = e.target.closest('.tag'); if (b) onSelect(b.dataset.gid); });

  function paintSel() {
    wrap.classList.toggle('has-sel', !!sel);
    for (const el of els.values()) el.classList.toggle('on', el.dataset.gid === sel);
    for (const t of tagBox.querySelectorAll('.tag')) { t.classList.toggle('on', t.dataset.gid === sel); t.setAttribute('aria-pressed', t.dataset.gid === sel); }
    for (const l of svg.querySelectorAll('.lead-line')) l.classList.toggle('on', l.dataset.gid === sel);
  }

  // 刚发生的事：那粒沙闪一下
  function flash(gid) {
    for (const el of els.values()) if (el.dataset.gid === gid && el.dataset.s === 'doing') { el.classList.remove('pulse'); void el.offsetWidth; el.classList.add('pulse'); }
    const t = tagBox.querySelector(`.tag[data-gid="${gid}"]`);
    t?.classList.add('flash'); setTimeout(() => t?.classList.remove('flash'), 1400);
  }

  new ResizeObserver(() => layout()).observe(wrap);
  return { layout, flash, select(id) { sel = id; paintSel(); }, get geo() { return geo; } };
}

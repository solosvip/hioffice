// I · 雷达：你在正中间。每组是一个光点，离你多近＝它多需要你——等你的在最里圈（等得越久越近，还连着一根线到你），
// 停了的在中圈，在动的在外圈慢慢绕，全做完的停在最外沿。三条线各占雷达的三分之一。光点外面一圈弧是它的总计划做到几成。
// 旁边的「近处名单」按离你多近排；点一个光点（或名单里一行）锁定它，名单换成这组的来龙去脉。有进展时那个光点「嘀」一下。
import { createModel, LINES, current, counts, progress, stateOf, ago } from './model.js';
import { mountShell, esc, colorOf } from './shell.js';
import { detailHTML } from './detail.js';

const model = createModel();
let lockId = null, shape = 'wide', small = false;
const { board, toast } = mountShell({ title: 'I · 雷达', model, onSize: (s) => { shape = s.shape; small = s.small; paintAll(); } });
board.innerHTML = `<div class="cell"><div class="scope">
    <svg viewBox="-100 -100 200 200" aria-hidden="true">
      <circle class="rg r4" r="97" /><circle class="rg" r="86" /><circle class="rg" r="58" /><circle class="rg" r="30" />
      ${LINES.map((_, k) => { const a = (-90 + k * 120) * Math.PI / 180; return `<line class="sec" x1="0" y1="0" x2="${(97 * Math.cos(a)).toFixed(2)}" y2="${(97 * Math.sin(a)).toFixed(2)}" />`; }).join('')}
      <g class="tethers"></g>
      <text class="rl" y="-31.5">等你</text><text class="rl" y="-59.5">停了</text><text class="rl" y="-87.5">在动</text>
    </svg>
    <div class="sweep"></div>
    ${LINES.map((l, k) => `<span class="sl" data-k="${k}">${l.name} <b></b></span>`).join('')}
    <div class="you"><b>你</b></div>
    <div class="blips"></div>
  </div></div>
  <aside class="side glass"><div class="log"></div><div id="detail" hidden aria-live="polite"></div></aside>`;
const scope = board.querySelector('.scope');
// 雷达图上的字按屏幕像素定大小，不随雷达缩放
new ResizeObserver(() => { scope.style.setProperty('--u', 200 / Math.max(1, scope.clientWidth)); layoutLabels(); }).observe(scope);
const blipsEl = board.querySelector('.blips'), tethers = board.querySelector('.tethers');
const log = board.querySelector('.log'), detail = board.querySelector('#detail');

// —— 光点在哪：半径看它多需要你，角度看它是哪条线 ——
const MIN = 60000;
function radiusOf(g) {
  const st = stateOf(g), now = Date.now();
  if (st === 'need') return 26 - Math.min(1, (now - g.need.since) / (40 * MIN)) * 12; // 等得越久越靠近你
  if (st === 'stuck') return 50 + Math.min(1, (now - g.lastMove) / (240 * MIN)) * 12;
  if (st === 'done') return 94;
  return 80;
}
const orbit = new Map(model.groups.map((g, i) => [g.id, (i * 37) % 360])); // 在动的慢慢绕
function angleOf(g) {
  const k = LINES.findIndex((l) => l.id === g.line), mates = model.groups.filter((x) => x.line === g.line), j = mates.indexOf(g);
  const base = -90 + k * 120 + (120 * (j + 0.5)) / mates.length; // 这条线的三分之一里平均摊开
  const sway = stateOf(g) === 'moving' ? Math.sin((orbit.get(g.id) * Math.PI) / 180) * (40 / mates.length) : 0;
  return base + sway;
}
const pos = (g) => { const r = radiusOf(g), a = (angleOf(g) * Math.PI) / 180; return [r * Math.cos(a), r * Math.sin(a)]; };

const blips = new Map();
for (const g of model.groups) {
  const b = document.createElement('button');
  b.className = 'blip'; b.dataset.id = g.id;
  b.style.setProperty('--g', colorOf(g));
  b.innerHTML = `<span class="pt"><i></i></span><span class="lb"></span>`;
  blipsEl.append(b);
  blips.set(g.id, b);
}

function paintBlip(g) {
  const b = blips.get(g.id), st = stateOf(g), c = current(g), [x, y] = pos(g), { done, total } = counts(g);
  b.dataset.state = st;
  b.classList.toggle('locked', lockId === g.id);
  b.style.left = `${50 + x / 2}%`; b.style.top = `${50 + y / 2}%`;
  b.style.setProperty('--p', progress(g) * 100);
  b.setAttribute('aria-label', `${g.floor} ${g.name}，${{ need: '等你', stuck: '停了', moving: '在动', done: '做完了' }[st]}，总计划 ${total} 项做完 ${done} 项${c ? `，正在做 ${c.t}` : ''}`);
  b.querySelector('.lb').innerHTML = `<b>${esc(g.name)}</b><small>${st === 'need' ? `等你 ${ago(g.need.since).replace('前', '')}` : st === 'stuck' ? `停了 ${Math.round((Date.now() - g.lastMove) / MIN)} 分钟` : c ? `${esc(c.t)} · ${done}/${total}` : '做完了'}</small>`;
}

// 等你的：从光点拉一根线到你
function paintTethers() {
  tethers.innerHTML = model.groups.filter((g) => stateOf(g) === 'need').map((g) => { const [x, y] = pos(g); return `<line class="tether" x1="0" y1="0" x2="${x.toFixed(2)}" y2="${y.toFixed(2)}" style="stroke: ${colorOf(g)}" />`; }).join('');
}

// 近处名单：离你越近越靠上
function paintLog() {
  const s = { need: 0, stuck: 0, moving: 0, done: 0 };
  model.groups.forEach((g) => s[stateOf(g)]++);
  const gs = [...model.groups].sort((a, b) => radiusOf(a) - radiusOf(b));
  log.innerHTML = `<header><b>近处名单</b><span>${model.groups.length} 组 · 等你 ${s.need} · 停了 ${s.stuck}</span></header>
    <ol>${gs.map((g) => { const st = stateOf(g), c = current(g);
      return `<li><button class="row" data-id="${g.id}" data-state="${st}" style="--g: ${colorOf(g)}"><i class="d"></i><span class="rt"><b>${g.floor} ${esc(g.name)}</b>
        <small>${st === 'need' ? `等你：${esc(g.need.q)}` : st === 'stuck' ? `停了 ${Math.round((Date.now() - g.lastMove) / MIN)} 分钟：${esc(g.now)}` : c ? `${esc(c.t)}：${esc(g.now)}` : '总计划做完了'}</small></span>
        <span class="km">${Math.round(radiusOf(g))}</span></button></li>`; }).join('')}</ol>`;
  for (const l of LINES) {
    const gs2 = model.groups.filter((g) => g.line === l.id), p = gs2.reduce((a, g) => a + progress(g) * g.plan.length, 0) / gs2.reduce((a, g) => a + g.plan.length, 0);
    board.querySelectorAll('.sl b')[LINES.indexOf(l)].textContent = `${Math.round(p * 100)}%`;
  }
}

function paintDetail() {
  const g = lockId && model.byId(lockId);
  detail.hidden = !g; log.hidden = !!g;
  board.classList.toggle('detail-open', !!g);
  if (!g) return;
  detail.style.setProperty('--g', colorOf(g));
  detail.innerHTML = detailHTML(g);
}

function paintAll() { paintDetail(); paintLog(); model.groups.forEach(paintBlip); layoutLabels(); paintTethers(); }

// 光点的名字：放不下就翻到另一边；和别的名字或「你」撞上就上下让开（按光点要去的位置算，不等动画走完）
function layoutLabels() {
  const S = scope.getBoundingClientRect(), B = board.getBoundingClientRect(), W = S.width;
  if (!W) return;
  const half = blips.values().next().value.querySelector('.pt').offsetWidth / 2;
  // 先占好：「你」、三条线的名字、每个光点本身
  const placed = [scope.querySelector('.you'), ...scope.querySelectorAll('.sl')].map((el) => el.getBoundingClientRect());
  for (const g of model.groups) { const [x, y] = pos(g), cx = S.left + (0.5 + x / 200) * W, cy = S.top + (0.5 + y / 200) * W; placed.push({ left: cx - 15, right: cx + 15, top: cy - 15, bottom: cy + 15 }); }
  const list = model.groups.map((g) => { const [x, y] = pos(g); return { b: blips.get(g.id), x, px: S.left + (0.5 + x / 200) * W, py: S.top + (0.5 + y / 200) * W }; })
    .sort((a, b) => a.py - b.py);
  const hitOf = (r) => placed.find((o) => r.left < o.right && r.right > o.left && r.top < o.bottom && r.bottom > o.top);
  for (const it of list) {
    const lb = it.b.querySelector('.lb'), w = lb.offsetWidth, h = lb.offsetHeight;
    const fits = (L) => (L ? it.px - half - w >= B.left + 4 : it.px + half + w <= B.right - 4);
    // 候选：两边 × 往下让 / 往上让，挑离光点最近的空位；本来那边优先一点
    let best = null;
    for (const L of [it.x < -8, !(it.x < -8)]) {
      if (!fits(L)) continue;
      const x0 = L ? it.px - half - w : it.px + half, y0 = it.py - h / 2;
      const box = (dy) => ({ left: x0, right: x0 + w, top: y0 + dy, bottom: y0 + dy + h });
      for (const down of [true, false]) {
        let dy = 0;
        for (let k = 0; k < 10; k++) { const o = hitOf(box(dy)); if (!o) break; dy = down ? o.bottom + 2 - y0 : o.top - 2 - h - y0; }
        if (hitOf(box(dy)) || y0 + dy < B.top + 4 || y0 + dy + h > B.bottom - 4) continue;
        const cost = Math.abs(dy) + (L === (it.x < -8) ? 0 : 10);
        if (!best || cost < best.cost) best = { cost, L, dy, r: box(dy) };
      }
    }
    if (!best) { const L = fits(it.x < -8) ? it.x < -8 : !(it.x < -8), x0 = L ? it.px - half - w : it.px + half; best = { L, dy: 0, r: { left: x0, right: x0 + w, top: it.py - h / 2, bottom: it.py + h / 2 } }; }
    it.b.classList.toggle('left', best.L);
    lb.style.setProperty('--dy', `${Math.round(best.dy)}px`);
    placed.push(best.r);
  }
}

function lock(id) {
  const prev = lockId;
  lockId = lockId === id ? null : id;
  paintAll();
  if (lockId) detail.querySelector('.d-close').focus();
  else blips.get(prev)?.focus();
}
board.addEventListener('click', (e) => {
  if (e.target.closest('.d-close')) return lock(lockId);
  const t = e.target.closest('.blip, .row');
  if (t) lock(t.dataset.id);
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && lockId) lock(lockId); });

// 在动的每秒绕一点
setInterval(() => {
  for (const g of model.groups) if (stateOf(g) === 'moving') orbit.set(g.id, orbit.get(g.id) + 6);
  model.groups.forEach(paintBlip); layoutLabels();
}, 1000);

const SAY = {
  step: (g) => `${g.name}：${g.now}`,
  finish: (g, e) => `${g.name}：「${e.item}」做完了${e.next ? `，开始「${e.next}」` : ''}`,
  need: (g) => `${g.name} 靠过来了：${g.need.q}`,
  answer: (g, e) => `${g.name}：你定了「${e.text}」，它回到外圈`,
};
model.on((e) => {
  paintAll();
  const b = blips.get(e.id);
  b.classList.remove('ping'); void b.offsetWidth; b.classList.add('ping');
  toast(SAY[e.kind](model.byId(e.id), e));
});
setInterval(paintAll, 30000);
paintAll();

// 测试脚本用
window.__model = model;
let lastSig = null;
window.__probe = {
  snapshot() {
    const sig = [...blips.values()].map((b) => b.dataset.state + b.style.getPropertyValue('--p')).join('|');
    const changed = lastSig !== null && sig !== lastSig; lastSig = sig;
    return { groups: blips.size, lines: board.querySelectorAll('.sl').length, need: board.querySelectorAll('.blip[data-state="need"]').length, stuck: board.querySelectorAll('.blip[data-state="stuck"]').length, changed };
  },
  openFirst() { blips.values().next().value.click(); },
  detail() {
    return { open: !detail.hidden, plan: detail.querySelectorAll('.d-plan > li').length, why: !!detail.querySelector('.d-why')?.textContent, dec: detail.querySelectorAll('.d-dec li').length,
      recent: detail.querySelectorAll('.d-recent li').length, floor: !!detail.querySelector('.go-floor'), who: detail.querySelectorAll('.pp').length };
  },
  isGroup: (el) => !!el?.classList?.contains('blip'),
  tapTargets: () => [...document.querySelectorAll('button, a, select, [role="button"]')].filter((el) => el.getClientRects().length).filter((el) => el.getBoundingClientRect().height < 43.5).map((el) => el.className || el.tagName),
};

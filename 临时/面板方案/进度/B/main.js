// B · 积木城：每组一座积木塔（总计划一项一块），三条线各占一块地。上面一条写着全局：几组需要你、停了，每条线做到百分之几。
// 点一座塔（或它脚下的名字牌）：镜头飞过去，每块积木旁边写上是哪一项，旁边（或底下）展开总计划的前因后果。
import { setupScene } from './scene.js';
import { buildCity } from './city.js';
import { createModel, LINES, stateOf, lineStats } from './model.js';
import { mountShell, colorOf } from './shell.js';
import { detailHTML } from './detail.js';

const model = createModel();
let shape = 'wide', small = false, openId = null;
const { board, toast } = mountShell({ title: 'B · 积木城', model, onSize: (s) => { shape = s.shape; small = s.small; relayout(); } });
board.innerHTML = `<header class="sum"></header><div id="stage"></div><aside id="detail" class="glass" hidden aria-live="polite"></aside>`;
const sum = board.querySelector('.sum'), stageEl = board.querySelector('#stage'), detail = board.querySelector('#detail');

const stage = setupScene(stageEl);
const city = buildCity(stage, model.groups);
let laidOut = null;

function relayout() {
  board.classList.toggle('detail-open', !!openId);
  if (laidOut !== shape) { city.layout(shape); laidOut = shape; }
  // 镜头：宽格子平一点看，竖格子从高处往下看（几排塔不互相挡）
  const elev = openId ? 0.34 : { wide: 0.34, square: 0.5, tall: 0.56 }[shape];
  const bottomPx = small ? 52 : 64; // 脚下名字牌要的地方
  requestAnimationFrame(() => {
    const h = stageEl.clientHeight || 1;
    stage.frame(city.points(openId), { elev, azim: openId ? -0.2 : -0.1, bottom: Math.min(0.6, (bottomPx * 2) / h), margin: 0.05, smooth: true });
  });
}
// 名字牌最多多宽：不比相邻两座塔在画面上的间距宽
function labelWidth() {
  let px = 240;
  const ts = city.towers;
  for (let i = 1; i < ts.length; i++) {
    if (ts[i].root.position.z !== ts[i - 1].root.position.z) continue;
    const a = stage.screenOf(ts[i - 1].root.position), b = stage.screenOf(ts[i].root.position);
    px = Math.min(px, Math.abs(b.x - a.x) - 8);
  }
  px = Math.round(Math.max(76, Math.min(240, px)));
  if (px !== lastTlw) { lastTlw = px; board.style.setProperty('--tlw', `${px}px`); board.classList.toggle('narrow-tl', px < 132); }
}
let lastTlw = 0;
stage.onFrame(labelWidth); // 镜头滑动时也跟着量

function paintSum() {
  const s = { need: 0, stuck: 0, moving: 0, done: 0 };
  model.groups.forEach((g) => s[stateOf(g)]++);
  sum.innerHTML = `<b>${model.groups.length} 个组</b>
    <span class="st need">需要你 ${s.need}</span><span class="st stuck">停了 ${s.stuck}</span><span class="st moving">在动 ${s.moving}</span>
    <span class="lines">${LINES.map((l) => { const ls = lineStats(model.groups, l.id); return `<span class="ln"><span class="lt">${l.name}</span><span class="zbar"><i style="width:${Math.round(ls.p * 100)}%"></i></span><span class="lp">${Math.round(ls.p * 100)}%</span></span>`; }).join('')}</span>`;
}

function paintDetail() {
  const g = openId && model.byId(openId);
  detail.hidden = !g;
  if (!g) return;
  detail.style.setProperty('--g', colorOf(g));
  detail.innerHTML = detailHTML(g);
}
function paintAll() { city.syncAll(); paintSum(); paintDetail(); }

function open(id) {
  const prev = openId;
  openId = openId === id ? null : id;
  city.focus(openId);
  paintAll();
  relayout();
  if (openId) detail.querySelector('.d-close').focus();
  else city.towers.find((t) => t.g.id === prev)?.labEl.focus();
}
const close = () => openId && open(openId);
stage.onPick = open;
stage.onHover = (id) => city.towers.forEach((t) => t.labEl.classList.toggle('hover', t.g.id === id));
stageEl.addEventListener('click', (e) => { const b = e.target.closest('.tl, .bub'); if (b) open(b.dataset.id ?? b.closest('[data-id]')?.dataset.id); });
detail.addEventListener('click', (e) => { if (e.target.closest('.d-close')) close(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });

const SAY = {
  step: (g) => `${g.name}：${g.now}`,
  finish: (g, e) => `${g.name}：「${e.item}」这块搭好了${e.next ? `，开始搭「${e.next}」` : ''}`,
  need: (g) => `${g.name} 需要你：${g.need.q}`,
  answer: (g, e) => `${g.name}：你定了「${e.text}」，接着搭`,
};
model.on((e) => { paintAll(); toast(SAY[e.kind](model.byId(e.id), e)); });
setInterval(paintAll, 30000);
paintAll();

// 测试脚本用
window.__model = model;
let lastSig = null;
window.__probe = {
  snapshot() {
    const sig = city.towers.map((t) => t.blocks.map((b) => `${b.st}${b.target.toFixed(2)}`).join('')).join('|');
    const changed = lastSig !== null && sig !== lastSig; lastSig = sig;
    return { groups: city.towers.length, lines: sum.querySelectorAll('.ln').length, need: board.querySelectorAll('.tl[data-state="need"]').length, stuck: board.querySelectorAll('.tl[data-state="stuck"]').length, changed };
  },
  openFirst() { city.towers[0].labEl.click(); },
  detail() {
    return { open: !detail.hidden, plan: detail.querySelectorAll('.d-plan > li').length, why: !!detail.querySelector('.d-why')?.textContent, dec: detail.querySelectorAll('.d-dec li').length,
      recent: detail.querySelectorAll('.d-recent li').length, floor: !!detail.querySelector('.go-floor'), who: detail.querySelectorAll('.pp').length, blockTags: board.querySelectorAll('.blk:not([style*="display: none"])').length };
  },
  isGroup: (el) => !!el?.classList?.contains('tl'),
  tapTargets: () => [...document.querySelectorAll('button, a, select, [role="button"]')].filter((el) => el.getClientRects().length && getComputedStyle(el).display !== 'none' && el.closest('[style*="display: none"]') === null).filter((el) => el.getBoundingClientRect().height < 43.5).map((el) => el.className || el.tagName),
};

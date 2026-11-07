// 方案 L「进度日报」：整格是一张报纸头版，版面大小按多需要你排；有新进展就改版、登号外，点一篇看全文。
import { sample } from './data.js';
import { createSim, describe } from './sim.js';
import { setupCell } from './格子.js';
import { frontHtml } from './版面.js';
import { fullHtml } from './全文.js';

const groups = sample();
const $ = (id) => document.getElementById(id);
const fresh = new Map(), prev = new Map();
let edition = 1, updated = Date.now(), openId = null, opener = null;

function render() {
  const now = Date.now();
  for (const [id, t] of fresh) if (now - t > 20000) fresh.delete(id);
  const page = $('page'), top = page.scrollTop, focus = document.activeElement?.dataset?.open;
  page.innerHTML = frontHtml(groups, { fresh, prev, edition, updated });
  page.scrollTop = top;
  if (focus && !openId) page.querySelector(`[data-open="${focus}"]`)?.focus();
  if (openId) { const f = $('full'), t2 = f.scrollTop; f.innerHTML = fullHtml(groups.find((g) => g.id === openId)); f.scrollTop = t2; }
}

function openFull(id, from) {
  openId = id; opener = from;
  const f = $('full');
  f.innerHTML = fullHtml(groups.find((g) => g.id === id));
  f.hidden = false; f.scrollTop = 0;
  $('l').classList.add('reading');
  f.querySelector('[data-close]').focus();
}
function closeFull() {
  if (!openId) return;
  const id = openId;
  openId = null; $('full').hidden = true; $('l').classList.remove('reading');
  (opener?.isConnected ? opener : $('page').querySelector(`[data-open="${id}"]`))?.focus();
}
$('page').addEventListener('click', (e) => { const b = e.target.closest('[data-open]'); if (b) openFull(b.dataset.open, b); });
$('full').addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeFull(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') closeFull(); });

let extraT = 0;
function extra(ev) {
  const el = $('extra');
  el.innerHTML = `<b>${ev.kind === 'need' ? '号外' : ev.kind === 'next' ? '快讯' : '最新'}</b><span>${describe(ev)}</span>`;
  el.dataset.kind = ev.kind;
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  clearTimeout(extraT); extraT = setTimeout(() => el.classList.remove('on'), 5000);
}

const sim = createSim(groups, (ev) => {
  if (ev.kind === 'need') ev.g.needAt = Date.now();
  fresh.set(ev.g.id, Date.now());
  edition++; updated = Date.now();
  render(); extra(ev);
});
sim.start(6000);
setupCell({ title: '进度 · 方案 L「进度日报」', sim });
render();
setInterval(render, 20000);
window.__l = { groups, sim, render, openFull, closeFull }; // 测试用

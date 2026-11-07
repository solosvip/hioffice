// A · 线路图：每组是一条地铁线，总计划的每一项是一站。小车载着正在做这件的人往下一站开，
// 开到站就是这一项做完了；需要你的，车顶举着「需要你」；好久没动的，车灰掉、前面的轨道变虚线。
// 三条线（项目开发、探索研究、知识库整理）各占一片；点一条线，旁边（或底下）展开它的总计划和最近做完的事。
import { createModel, LINES, current, indexOfCurrent, counts, stateOf, STATE_TEXT, ago, lineStats } from './model.js';
import { mountShell, esc, colorOf } from './shell.js';
import { detailHTML } from './detail.js';

const model = createModel();
const byId = model.byId;
let openId = null, shape = 'wide', small = false;
const { board, toast } = mountShell({ title: 'A · 线路图', model, onSize: (s) => { shape = s.shape; small = s.small; paintAll(); } });

board.innerHTML = `<div id="map"><header class="sum"></header>${LINES.map((l) => `
  <section class="zone" data-line="${l.id}" style="--rows: ${model.groups.filter((g) => g.line === l.id).length}"><h3><span class="zt">${l.name}</span><span class="zbar"><i></i></span><span class="zn"></span></h3>
    <div class="rows"></div></section>`).join('')}</div>
  <aside id="detail" class="glass" hidden aria-live="polite"></aside>`;
const map = board.querySelector('#map'), detail = board.querySelector('#detail');

// —— 每条线：建一次，之后只改位置和文字，小车才能平滑地开 ——
const rows = new Map();
for (const g of model.groups) {
  const row = document.createElement('div');
  row.className = 'row'; row.tabIndex = 0; row.setAttribute('role', 'button'); row.dataset.id = g.id;
  row.style.setProperty('--g', colorOf(g)); row.style.setProperty('--n', g.plan.length);
  row.innerHTML = `
    <div class="lab">
      <div class="l1"><span class="fl">${g.floor}</span><b>${esc(g.name)}</b><span class="pt">${esc(g.title)}</span><span class="cnt"></span></div>
      <div class="l2"></div>
    </div>
    <div class="track"><div class="rail"></div><div class="ran"></div><div class="stns"></div>
      <div class="train"><span class="flag"></span><span class="car"></span></div></div>`;
  board.querySelector(`.zone[data-line="${g.line}"] .rows`).append(row);
  rows.set(g.id, row);
}

function paintRow(g) {
  const row = rows.get(g.id), st = stateOf(g), c = current(g), ci = indexOfCurrent(g), n = g.plan.length;
  const { done, total } = counts(g);
  row.dataset.state = st;
  row.classList.toggle('open', openId === g.id);
  row.setAttribute('aria-label', `${g.floor} ${g.name}，${STATE_TEXT[st]}，总计划 ${total} 项做完 ${done} 项${c ? `，正在做 ${c.t}` : ''}`);
  row.querySelector('.cnt').textContent = `${done}/${total}`;
  const who = c ? c.who.join('、') : '';
  const stuckMin = Math.round((Date.now() - g.lastMove) / 60000);
  row.querySelector('.l2').innerHTML = st === 'need'
    ? `<span class="st need">需要你</span><span class="txt">「${esc(g.need.q)}」</span><span class="t">${ago(g.need.since)}</span>`
    : st === 'stuck'
      ? `<span class="st stuck">停了 ${stuckMin} 分钟</span><span class="txt">${esc(g.now)}</span>`
      : st === 'done'
        ? `<span class="st done">做完了</span><span class="txt">总计划 ${total} 项都做完了</span>`
        : `<span class="st moving">在动</span><span class="txt"><b>${esc(who)}</b> ${esc(g.now)}</span><span class="t">${ago(g.lastMove)}</span>`;
  // 站：第 i 项在 (i+1)/n 处，0 处是起点；小车在「做完的项数 + 这一项做到几分之几」处
  const at = ((ci < 0 ? n : ci) + (c ? c.step / c.steps : 0)) / n;
  row.style.setProperty('--at', at);
  const stns = row.querySelector('.stns');
  if (stns.children.length !== n) stns.innerHTML = g.plan.map(() => '<i class="stn"><em></em></i>').join('');
  g.plan.forEach((p, i) => {
    const s = stns.children[i];
    s.style.setProperty('--x', (i + 1) / n);
    if (s.dataset.st && s.dataset.st !== p.st && p.st === 'done') { s.classList.remove('pop'); void s.offsetWidth; s.classList.add('pop'); }
    s.dataset.st = p.st;
    s.title = `${p.t}（${p.st === 'done' ? '做完了' : p.st === 'doing' ? '正在做' : '还没做'}）`;
    s.firstChild.textContent = p.t;
  });
  const car = row.querySelector('.car'), flag = row.querySelector('.flag');
  const ppl = c ? c.who.map((name) => g.people.find((p) => p.name === name)).filter(Boolean) : [];
  car.innerHTML = ppl.slice(0, 3).map((p) => `<i style="--c: var(--c-${p.look[1]})"></i>`).join('') + (ppl.length > 3 ? `<small>+${ppl.length - 3}</small>` : '');
  flag.textContent = st === 'need' ? '需要你' : st === 'stuck' ? 'zZ' : '';
}

function paintSum() {
  const s = { need: 0, stuck: 0, moving: 0, done: 0 };
  model.groups.forEach((g) => s[stateOf(g)]++);
  map.querySelector('.sum').innerHTML = `<b>${model.groups.length} 个组</b>
    <span class="st need">需要你 ${s.need}</span><span class="st stuck">停了 ${s.stuck}</span><span class="st moving">在动 ${s.moving}</span>${s.done ? `<span class="st done">做完 ${s.done}</span>` : ''}
    <span class="hint">点一条线看它的总计划</span>`;
  for (const l of LINES) {
    const z = map.querySelector(`.zone[data-line="${l.id}"]`), ls = lineStats(model.groups, l.id);
    z.querySelector('.zbar i').style.width = `${Math.round(ls.p * 100)}%`;
    z.querySelector('.zn').textContent = `${ls.groups.length} 组 · ${ls.done}/${ls.total} 项 · ${Math.round(ls.p * 100)}%`;
  }
}

// —— 展开一条线：总计划（前因后果）、谁在做、最近做完的、去那一层 ——
function paintDetail() {
  const g = openId && byId(openId);
  board.classList.toggle('detail-open', !!g);
  detail.hidden = !g;
  if (!g) return;
  detail.style.setProperty('--g', colorOf(g));
  detail.innerHTML = detailHTML(g);
}

function paintAll() {
  board.classList.toggle('compact', small || (openId && shape === 'wide'));
  model.groups.forEach(paintRow);
  paintSum();
  paintDetail();
}

function open(id) { openId = openId === id ? null : id; paintAll(); if (openId) detail.querySelector('.d-close').focus(); }
map.addEventListener('click', (e) => { const r = e.target.closest('.row'); if (r) open(r.dataset.id); });
map.addEventListener('keydown', (e) => { const r = e.target.closest('.row'); if (r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); open(r.dataset.id); } });
detail.addEventListener('click', (e) => { if (e.target.closest('.d-close')) { const id = openId; openId = null; paintAll(); rows.get(id)?.focus(); } });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && openId) { const id = openId; openId = null; paintAll(); rows.get(id)?.focus(); } });

// —— 有进展：那条线闪一下、小车往前开，到站的那一站鼓一下 ——
const SAY = {
  step: (g) => `${g.name}：${g.now}`,
  finish: (g, e) => `${g.name}：「${e.item}」做完了${e.next ? `，开始「${e.next}」` : ''}`,
  need: (g) => `${g.name} 需要你：${g.need.q}`,
  answer: (g, e) => `${g.name}：你定了「${e.text}」，接着做`,
};
model.on((e) => {
  const g = byId(e.id), row = rows.get(e.id);
  paintAll();
  row.classList.remove('bump'); void row.offsetWidth; row.classList.add('bump');
  toast(SAY[e.kind](g, e));
});
setInterval(paintAll, 30000); // 「几分钟前」和「停了」随时间变
paintAll();
window.__model = model; // 测试脚本用
let lastSig = null;
window.__probe = {
  snapshot() {
    const sig = [...rows.values()].map((r) => r.style.getPropertyValue('--at') + [...r.querySelectorAll('.stn')].map((s) => s.dataset.st).join('')).join('|');
    const changed = lastSig !== null && sig !== lastSig; lastSig = sig;
    return { groups: rows.size, lines: map.querySelectorAll('.zone').length, need: map.querySelectorAll('.row[data-state="need"]').length, stuck: map.querySelectorAll('.row[data-state="stuck"]').length, changed };
  },
  openFirst() { rows.values().next().value.click(); },
  detail() {
    return { open: !detail.hidden, plan: detail.querySelectorAll('.d-plan > li').length, why: !!detail.querySelector('.d-why')?.textContent, dec: detail.querySelectorAll('.d-dec li').length,
      recent: detail.querySelectorAll('.d-recent li').length, floor: !!detail.querySelector('.go-floor'), who: detail.querySelectorAll('.pp').length };
  },
  isGroup: (el) => !!el?.classList?.contains('row'),
  tapTargets: () => [...document.querySelectorAll('button, a, select, [role="button"]')].filter((el) => el.getClientRects().length).filter((el) => { const r = el.getBoundingClientRect(); return r.height < 43.5; }).map((el) => el.className || el.tagName),
};

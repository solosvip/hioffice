// H · 工作流水：不按组画。所有组的总计划拆成一件件「活」，按状态放在一张台面上——
// 左边一堆是还没做的（一颗一颗小石子），中间工作台上是正在做的（每组一件，写着谁在做、做到几成），右边一面墙是做完的。
// 三条线各占一横条。点任何一件活：它那组的所有活都亮起来，一根线按总计划顺序把它们串起来（前因后果），旁边讲这组的来龙去脉。
// 有进展时：做完的那件从工作台飞到墙上，堆里下一颗飞上工作台。
import { createModel, LINES, current, counts, stateOf, ATTENTION, ago, lineStats } from './model.js';
import { mountShell, esc, colorOf } from './shell.js';
import { detailHTML } from './detail.js';

const model = createModel();
let focusId = null;
const { board, toast } = mountShell({ title: 'H · 工作流水', model, onSize: (s) => { board.classList.toggle('roomy', !s.small && s.w >= 1100 && s.h >= 640); requestAnimationFrame(paintAll); } });
board.innerHTML = `<header class="sum"></header>
  <div id="flow">
    <div class="heads"><span class="h-heap"></span><span class="h-bench"></span><span class="h-wall"></span></div>
    ${LINES.map((l) => `<section class="band" data-line="${l.id}"><h3><b>${l.name}</b><span class="bn"></span></h3>
      <div class="heap"></div><div class="bench"></div><div class="wall"></div></section>`).join('')}
    <svg class="thread" aria-hidden="true"><path /></svg>
  </div>
  <aside id="detail" class="glass" hidden aria-live="polite"></aside>`;
const flow = board.querySelector('#flow'), detail = board.querySelector('#detail'), sum = board.querySelector('.sum');
const thread = flow.querySelector('.thread path');

// 每件活一个元素，状态变了就换地方（FLIP 让它飞过去）
const items = new Map(); // key `${组}:${第几项}`
function elFor(g, i) {
  const key = `${g.id}:${i}`;
  let el = items.get(key);
  if (!el) {
    el = document.createElement('div');
    el.dataset.gid = g.id; el.dataset.i = i;
    el.style.setProperty('--g', colorOf(g));
    items.set(key, el);
  }
  return el;
}

function paintItem(g, i) {
  const p = g.plan[i], el = elFor(g, i), st = stateOf(g);
  if (p.st === 'doing') {
    // 工作台上的一件：一圈进度、名字、哪组谁在做、现在怎样
    el.className = 'tok'; el.tabIndex = 0; el.setAttribute('role', 'button'); el.dataset.state = st;
    const who = p.who.map((n) => g.people.find((x) => x.name === n)).filter(Boolean);
    el.setAttribute('aria-label', `${g.floor} ${g.name} 正在做「${p.t}」，第 ${p.step + 1} 步共 ${p.steps} 步，${{ need: '需要你', stuck: '停了', moving: '在动' }[st]}`);
    el.innerHTML = `<span class="ring" style="--p:${(p.step / p.steps) * 100}"><i>${p.step}/${p.steps}</i></span>
      <span class="tb"><b>${esc(p.t)}</b><span class="tg"><span class="fl">${g.floor}</span>${esc(g.name)} · ${who.map((x) => `<i class="dot" style="--c: var(--c-${x.look[1]})"></i>${esc(x.name)}`).join('、')}</span>
      <span class="ts">${st === 'need' ? `<span class="st need">需要你</span>${esc(g.need.q)}` : st === 'stuck' ? `<span class="st stuck">停了 ${Math.round((Date.now() - g.lastMove) / 60000)} 分钟</span>${esc(g.now)}` : `<span class="st moving">${ago(g.lastMove)}</span>${esc(g.now)}`}</span></span>`;
  } else {
    el.className = p.st === 'done' ? 'tile' : 'peb';
    el.removeAttribute('tabindex'); el.removeAttribute('role'); el.removeAttribute('aria-label'); delete el.dataset.state;
    el.innerHTML = `<span>${esc(p.t)}</span>`; // 格子大的时候直接写上项名
    el.title = `${g.floor} ${g.name} · 第 ${i + 1} 项「${p.t}」${p.st === 'done' ? `，${ago(p.at)}做完` : '，还没做'}`;
  }
  el.classList.toggle('mine', focusId === g.id);
  return el;
}

// 把每件活放到它该在的地方：堆和墙按组排在一起（一组的颜色挨着），工作台按「先看哪个」排
function place() {
  for (const l of LINES) {
    const band = flow.querySelector(`.band[data-line="${l.id}"]`);
    const gs = model.groups.filter((g) => g.line === l.id).sort((a, b) => ATTENTION[stateOf(a)] - ATTENTION[stateOf(b)]);
    const box = { todo: band.querySelector('.heap'), doing: band.querySelector('.bench'), done: band.querySelector('.wall') };
    const want = { todo: [], doing: [], done: [] };
    for (const g of gs) g.plan.forEach((p, i) => want[p.st].push(paintItem(g, i)));
    for (const k of Object.keys(want)) want[k].forEach((el, n) => { if (box[k].children[n] !== el) box[k].insertBefore(el, box[k].children[n] ?? null); });
    const ls = lineStats(model.groups, l.id);
    band.querySelector('.bn').textContent = `${ls.done}/${ls.total} 项 · ${Math.round(ls.p * 100)}%`;
  }
}

function paintSum() {
  const all = model.groups.flatMap((g) => g.plan), n = (s) => all.filter((p) => p.st === s).length;
  const s = { need: 0, stuck: 0, moving: 0, done: 0 };
  model.groups.forEach((g) => s[stateOf(g)]++);
  sum.innerHTML = `<b>${model.groups.length} 个组的 ${all.length} 件活</b><span class="st need">等你 ${s.need}</span><span class="st stuck">停了 ${s.stuck}</span>
    <span class="hint">${focusId ? '再点一下、或按 Esc 回到全部' : '点任何一件活，看它那组的来龙去脉'}</span>`;
  flow.querySelector('.h-heap').innerHTML = `还没做 <b>${n('todo')}</b>`;
  flow.querySelector('.h-bench').innerHTML = `正在做 <b>${n('doing')}</b>`;
  flow.querySelector('.h-wall').innerHTML = `做完 <b>${n('done')}</b>`;
}

// 串线：这一组的活按总计划顺序连起来（墙上做完的 → 工作台上正在做的 → 堆里还没做的）
function drawThread() {
  flow.classList.toggle('focusing', !!focusId);
  if (!focusId) { thread.setAttribute('d', ''); return; }
  // 用落定后的位置（offset），不受正在飞的动画影响
  const g = model.byId(focusId);
  const pts = g.plan.map((_, i) => { const el = items.get(`${g.id}:${i}`); return [el.offsetLeft + el.offsetWidth / 2, el.offsetTop + el.offsetHeight / 2]; });
  thread.style.stroke = colorOf(g);
  thread.setAttribute('d', pts.map(([x, y], k) => {
    if (!k) return `M${x},${y}`;
    const [px, py] = pts[k - 1], mx = (px + x) / 2;
    return `C${mx},${py} ${mx},${y} ${x},${y}`;
  }).join(' '));
}

function paintDetail() {
  const g = focusId && model.byId(focusId);
  detail.hidden = !g;
  board.classList.toggle('detail-open', !!g);
  if (!g) return;
  detail.style.setProperty('--g', colorOf(g));
  detail.innerHTML = detailHTML(g);
}

// 重画一遍：先记下每件活在哪，换完位置再从旧位置飞过去
function paintAll() {
  const before = new Map([...items].map(([k, el]) => [k, el.getBoundingClientRect()]));
  place(); paintSum(); paintDetail();
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    for (const [k, el] of items) {
      const a = before.get(k), b = el.getBoundingClientRect();
      if (!a || !a.width || !b.width) continue;
      const dx = a.left - b.left, dy = a.top - b.top, sx = a.width / b.width, sy = a.height / b.height;
      if (Math.abs(dx) + Math.abs(dy) > 1 || Math.abs(sx - 1) > 0.02) {
        el.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, transformOrigin: '0 0' }, { transform: 'none', transformOrigin: '0 0' }], { duration: 700, easing: 'cubic-bezier(0.3, 1.1, 0.4, 1)' });
      }
    }
  }
  drawThread();
  setTimeout(drawThread, 720); // 飞完再对一次线
}

function focus(id) {
  const prev = focusId;
  focusId = focusId === id ? null : id;
  paintAll();
  if (focusId) detail.querySelector('.d-close').focus();
  else [...items.values()].find((el) => el.dataset.gid === prev && el.classList.contains('tok'))?.focus();
}
flow.addEventListener('click', (e) => { const el = e.target.closest('.tok, .peb, .tile'); if (el) focus(el.dataset.gid); else if (focusId) focus(focusId); });
flow.addEventListener('keydown', (e) => { const el = e.target.closest('.tok'); if (el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); focus(el.dataset.gid); } });
detail.addEventListener('click', (e) => { if (e.target.closest('.d-close')) focus(focusId); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && focusId) focus(focusId); });
// 悬停一件活：它那组的活都微微亮一下
flow.addEventListener('pointerover', (e) => { const el = e.target.closest('.tok, .peb, .tile'); flow.querySelectorAll('.hov').forEach((x) => x.classList.remove('hov')); if (el) items.forEach((x) => x.dataset.gid === el.dataset.gid && x.classList.add('hov')); });

const SAY = {
  step: (g) => `${g.name}：${g.now}`,
  finish: (g, e) => `${g.name}：「${e.item}」做完，上墙${e.next ? `；「${e.next}」上工作台` : ''}`,
  need: (g) => `${g.name} 需要你：${g.need.q}`,
  answer: (g, e) => `${g.name}：你定了「${e.text}」，接着做`,
};
model.on((e) => {
  paintAll();
  const g = model.byId(e.id), tok = [...items.values()].find((el) => el.dataset.gid === e.id && el.classList.contains('tok'));
  tok?.classList.remove('bump'); void tok?.offsetWidth; tok?.classList.add('bump');
  toast(SAY[e.kind](g, e));
});
setInterval(paintAll, 30000);
paintAll();

// 测试脚本用
window.__model = model;
let lastSig = null;
window.__probe = {
  snapshot() {
    const sig = [...items].map(([k, el]) => k + el.className + (el.querySelector('.ring')?.style.cssText ?? '')).join('|');
    const changed = lastSig !== null && sig !== lastSig; lastSig = sig;
    return { groups: new Set([...items.values()].map((el) => el.dataset.gid)).size, lines: flow.querySelectorAll('.band').length,
      need: flow.querySelectorAll('.tok[data-state="need"]').length, stuck: flow.querySelectorAll('.tok[data-state="stuck"]').length, changed };
  },
  openFirst() { flow.querySelector('.tok').click(); },
  detail() {
    return { open: !detail.hidden, plan: detail.querySelectorAll('.d-plan > li').length, why: !!detail.querySelector('.d-why')?.textContent, dec: detail.querySelectorAll('.d-dec li').length,
      recent: detail.querySelectorAll('.d-recent li').length, floor: !!detail.querySelector('.go-floor'), who: detail.querySelectorAll('.pp').length, thread: (thread.getAttribute('d') || '').length > 10 };
  },
  isGroup: (el) => !!el?.classList?.contains('tok'),
  tapTargets: () => [...document.querySelectorAll('button, a, select, [role="button"]')].filter((el) => el.getClientRects().length).filter((el) => el.getBoundingClientRect().height < 43.5).map((el) => el.className || el.tagName),
};

// 三个方案共用的「拍板」逻辑：排队规则、问题卡片、搁置栏、键盘、过一会儿来新人。
// 各方案只管人怎么站、怎么动：layout.arrange(q, ev)，ev = { type: init|decide|defer|shelve|restore|select|arrive, id }
import { createQueue } from '../../../原型/我的办公室/queue.js';
import { sample } from '../../../原型/我的办公室/data.js';
import { esc, ago } from '../../../原型/我的办公室/fmt.js';
import { createStage, tag } from './stage.js';

const LOOK = { 'Claude 3': ['sphere', 'ocean'], 'histyle-10': ['egg', 'grape'], '主控': ['dango', 'coral'], '馆长': ['marshmallow', 'matcha'],
  'Grok 调研': ['pill', 'lemon'], 'xiaohu-79': ['cube', 'teal'], 'codex-3': ['mochi', 'peach'] };

export function mountDesk({ host, ask, shelf, info, stage: stageOpts, layout }) {
  const s = sample();
  const all = [...s.needs, ...s.arrivals];
  const byId = new Map(all.map((n) => [n.id, n]));
  const floorLabel = (id) => s.floors.find((f) => f.id === id)?.label ?? '全局';
  const look = (id) => { const [shape, color] = LOOK[byId.get(id).who] ?? ['dango', 'cloud']; return { shape, color }; };
  const stage = createStage(host, stageOpts);
  const q = createQueue(s.needs.map((n) => n.id));
  const ctx = { stage, q, byId, look, floorLabel, tag, esc, ago, need: (id) => byId.get(id) };

  let shown;
  function drawAsk() {
    const n = q.current && byId.get(q.current);
    if (shown !== q.current) { ask.classList.remove('in'); void ask.offsetWidth; ask.classList.add('in'); shown = q.current; }
    if (!n) { ask.innerHTML = `<div class="empty"><b>都处理完了</b><span>没有人在等你拍板</span></div>`; return; }
    ask.innerHTML = `
      <div class="who"><b>${esc(n.who)}</b><i class="fl">${floorLabel(n.floor)}</i><span>${esc(n.tool)} · 等了 ${ago(n.since)}</span><em class="kind">${esc(n.kind)}</em></div>
      <h2>${esc(n.title)}</h2>
      <p>${esc(n.why)}</p>
      <div class="opts">${n.options.map((o, i) => `<button class="opt${i === n.rec ? ' rec' : ''}" data-i="${i}"><kbd>${i + 1}</kbd>${esc(o)}${i === n.rec ? '<small>推荐</small>' : ''}</button>`).join('')}</div>
      <div class="more"><button data-a="defer"><kbd>D</kbd>待定</button><button data-a="shelve"><kbd>S</kbd>搁置</button><span class="round">第 ${q.round} 轮 · 这一轮还剩 ${q.left}</span></div>`;
  }
  function drawShelf() {
    shelf.classList.toggle('has', q.shelf.length > 0);
    shelf.innerHTML = `<h3>搁置 <span>${q.shelf.length || ''}</span></h3>` + q.shelf.map((id) => {
      const n = byId.get(id), c = look(id).color;
      return `<button class="chip" data-id="${id}" style="--c: var(--fig-${c})" title="放回队尾">${esc(n.who)}</button>`;
    }).join('');
  }
  function drawInfo() { if (info) info.textContent = q.order.length ? `${q.order.length} 人在等你拍板` : ''; }

  let busy = 0; // 动作之间留一点时间，免得连按时人飞来飞去
  function act(type, id) {
    if (performance.now() < busy) return;
    if (!id) return;
    busy = performance.now() + 350;
    q[type](id);
    layout.arrange(ctx, { type, id });
    drawAsk(); drawShelf(); drawInfo();
  }
  ctx.act = act;

  ask.addEventListener('click', (e) => {
    const o = e.target.closest('.opt'), a = e.target.closest('[data-a]');
    if (o) act('decide', q.current);
    else if (a) act(a.dataset.a, q.current);
  });
  // 点队里的人：先处理他；鼠标指着谁，谁就轻轻跳一下
  let hover = null;
  const at = (e) => { const r = host.getBoundingClientRect(); return stage.pick(e.clientX - r.left, e.clientY - r.top); };
  addEventListener('pointermove', (e) => {
    if (e.target.closest('.ask, .shelf')) { hover = null; host.style.cursor = ''; return; }
    const a = at(e);
    if (a !== hover) { hover = a; if (a && q.order.includes(a.id)) a.fig.hop({ height: 0.14 }); }
    host.style.cursor = a && q.order.includes(a.id) && a.id !== q.current ? 'pointer' : '';
  });
  host.addEventListener('click', (e) => { const a = at(e); if (a && q.order.includes(a.id) && a.id !== q.current) act('select', a.id); });
  shelf.addEventListener('click', (e) => { const c = e.target.closest('.chip'); if (c) act('restore', c.dataset.id); });
  addEventListener('keydown', (e) => {
    if (e.target.closest('input, textarea')) return;
    const n = q.current && byId.get(q.current);
    if (n && /^[1-9]$/.test(e.key) && +e.key <= n.options.length) act('decide', q.current);
    else if (e.key === 'd' || e.key === 'D') act('defer', q.current);
    else if (e.key === 's' || e.key === 'S') act('shelve', q.current);
  });

  layout.arrange(ctx, { type: 'init' });
  drawAsk(); drawShelf(); drawInfo();
  // 演示：过一会儿又有人来找你
  s.arrivals.forEach((n, i) => setTimeout(() => {
    n.since = Date.now();
    q.arrive(n.id); layout.arrange(ctx, { type: 'arrive', id: n.id }); drawAsk(); drawInfo();
  }, 14000 + i * 16000));
  window.__desk = ctx;
  return ctx;
}

// 方案 K 的 3D 画面：你站在正中间，每组是一座浮岛，组里的人站在岛上。
// 离你多远＝多需要你：等你的在最里圈（还拉一根绳到你这），在推进的在中间一圈，停住的漂到最外圈。
// 绕到哪儿＝做到哪儿：从正上方出发顺时针绕一圈，一圈就是整份总计划；做完一项，岛就往前挪一段。
// 选中一组，它这一圈的总计划会铺成一串踏脚石（做完的实、没做的虚）。
import { doing, doneCount, lead, state, ago, dur, esc } from './data.js';

const R = { you: 2.7, move: 4.6, done: 4.6, stall: 6.5 };
const FIG_STATUS = { working: 'working', you: 'waiting', lead: 'done', idle: 'idle', error: 'error' };
const LOOKS = [['dango', 'coral'], ['egg', 'ocean'], ['mochi', 'matcha'], ['cube', 'grape'], ['sphere', 'apricot'],
  ['pill', 'teal'], ['marshmallow', 'peach'], ['onigiri', 'lemon'], ['egg', 'lavender'], ['dango', 'haze'], ['mochi', 'cherry']];
const SPOTS = [[0, 0.05], [-0.32, -0.18], [0.32, -0.18], [0, -0.4], [-0.4, 0.2], [0.4, 0.2]];
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const frac = (g) => { const cur = doing(g); return cur ? (doneCount(g) + 0.5) / g.plan.length : 1; };
const at = (r, f) => [r * Math.sin(f * Math.PI * 2), -r * Math.cos(f * Math.PI * 2)];

export function createOrbit(stage, host, groups, { onSelect }) {
  const { THREE, scene } = stage;
  const C = { ring: css('--k-ring'), ringYou: css('--k-ring-you'), you: css('--k-you'), rope: css('--k-rope'), side: css('--k-island-side'), stall: css('--k-island-stall'),
    stoneTodo: css('--k-stone-todo'), done: css('--st-working'), dev: css('--line-dev'), research: css('--line-research'), kb: css('--line-kb') };
  const isles = new Map(), pick = new Map();
  let sel = null, padRight = 0, stones = [];

  // —— 地上：三圈、刻度、中间的你 ——
  const ringMesh = (r, color, w = 0.04) => { const m = new THREE.Mesh(new THREE.RingGeometry(r - w, r + w, 128), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 })); m.rotation.x = -Math.PI / 2; m.position.y = 0.005; scene.add(m); return m; };
  ringMesh(R.you, C.ringYou, 0.06); ringMesh(R.move, C.ring); ringMesh(R.stall, C.ring, 0.03);
  const fixed = []; // 地上的字：名字牌要躲开它们
  const ringLbl = (r, text, cls) => { const el = document.createElement('div'); el.className = `ring-lbl ${cls}`; el.textContent = text; fixed.push({ el, o: stage.label(el, -r * 0.71 - 0.1, 0, r * 0.71 + 0.1, 1, 0) }); };
  ringLbl(R.you, '等你', 'you'); ringLbl(R.move, '在推进', ''); ringLbl(R.stall, '停住了', 'stall');
  [['出发', 0], ['做到 1/4', 0.25], ['一半', 0.5], ['做到 3/4', 0.75]].forEach(([t, f]) => {
    const [x, z] = at(R.stall + 0.9, f), [x1, z1] = at(R.you - 0.4, f), [x2, z2] = at(R.stall + 0.4, f);
    const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x1, 0.01, z1), new THREE.Vector3(x2, 0.01, z2)]);
    scene.add(new THREE.Line(geo, new THREE.LineBasicMaterial({ color: C.ring })));
    const el = document.createElement('div'); el.className = 'dial'; el.textContent = t;
    fixed.push({ el, o: stage.label(el, x, 0, z) });
  });
  const youDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1, 0.22, 64), new THREE.MeshStandardMaterial({ color: C.you, roughness: 0.4 }));
  youDisc.position.y = 0.11; youDisc.castShadow = true; scene.add(youDisc);
  const youEl = document.createElement('div'); youEl.className = 'you-lbl'; youEl.textContent = '你';
  stage.label(youEl, 0, 0.3, 0);

  // —— 每组一座岛 ——（名字牌不进 3D，放在上面一层网页里，每帧躲开别的牌和别的岛）
  const tagLayer = document.createElement('div');
  tagLayer.className = 'tags';
  host.appendChild(tagLayer);
  let look = 0;
  for (const g of groups) {
    const grp = new THREE.Group();
    const top = new THREE.MeshStandardMaterial({ color: C[g.line], roughness: 0.6 }), side = new THREE.MeshStandardMaterial({ color: C.side, roughness: 0.8 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.5, 0.32, 48), [side, top, side]);
    body.position.y = 0.16; body.castShadow = true; body.receiveShadow = true;
    grp.add(body);
    scene.add(grp);
    pick.set(body, g.id);
    const deck = new THREE.Group(); // 岛面：小人站在这上面
    deck.position.y = 0.32;
    grp.add(deck);
    const figs = new Map();
    g.people.forEach((p, k) => {
      const [shape, color] = LOOKS[(look + k) % LOOKS.length];
      const f = stage.make({ shape, color, lead: p.lead, status: FIG_STATUS[p.status] });
      f.size = 0.32;
      deck.add(f.root);
      const [x, z] = SPOTS[k % SPOTS.length];
      f.placeAt(x, z, 0);
      pick.set(f.body, g.id);
      figs.set(p.name, f);
    });
    look += g.people.length;
    const tag = document.createElement('button');
    tag.className = 'isle';
    tag.dataset.id = g.id;
    tag.onclick = () => onSelect(sel === g.id ? null : g.id);
    tagLayer.appendChild(tag);
    const it = { g, grp, top, side, figs, tag, r: R[state(g)], f: frac(g), rope: null, bob: Math.random() * 6, slot: 0 };
    isles.set(g.id, it);
  }

  // 同一圈上挨得太近的岛，沿着圈往两边错开一点（先后顺序不变）
  function targets() {
    const out = new Map(), rings = new Map();
    for (const it of isles.values()) {
      const t = { r: R[state(it.g)], f: frac(it.g) };
      out.set(it.g.id, t);
      if (!rings.has(t.r)) rings.set(t.r, []);
      rings.get(t.r).push(t);
    }
    for (const [r, list] of rings) {
      if (list.length < 2) continue;
      const sep = 1.9 / (Math.PI * 2 * r);
      list.sort((a, b) => a.f - b.f);
      for (let k = 0; k < 12; k++) for (let i = 0; i < list.length; i++) {
        const a = list[i], b = list[(i + 1) % list.length];
        let gap = b.f - a.f; if (i === list.length - 1) gap += 1;
        if (gap < sep) { a.f -= (sep - gap) / 2; b.f += (sep - gap) / 2; }
      }
      for (const t of list) t.f = (t.f + 1) % 1;
    }
    return out;
  }

  // 名字牌摆在岛的下、上、右、左里最不挡东西的那一边；上一帧的位置还行就不换，免得来回跳
  const V = new THREE.Vector3();
  const sp = (x, y, z) => { const o = stage.screenOf(V.set(x, y, z)); return o; };
  let sizes = null;
  function placeTags() {
    const hr = host.getBoundingClientRect(), W = hr.width, H = hr.height;
    if (!W || !H) return;
    if (!sizes) sizes = new Map([...isles.values()].map((it) => [it.g.id, [it.tag.offsetWidth, it.tag.offsetHeight]]));
    const boxes = [...isles.values()].map((it) => {
      const p = it.grp.position, c = sp(p.x, p.y + 0.16, p.z), e = sp(p.x + 0.8, p.y + 0.16, p.z), n = sp(p.x, p.y + 0.16, p.z + 0.8), t = sp(p.x, p.y + 0.85, p.z);
      const rx = Math.abs(e.x - c.x), ry = Math.abs(n.y - c.y);
      return { it, x: c.x - hr.left, y: c.y - hr.top, rx, ry, rect: [c.x - hr.left - rx, t.y - hr.top, c.x - hr.left + rx, c.y - hr.top + ry] };
    });
    const youC = sp(0, 0.2, 0), youE = sp(1, 0.2, 0), yr = Math.abs(youE.x - youC.x);
    const walls = [[youC.x - hr.left - yr, youC.y - hr.top - yr * 0.75, youC.x - hr.left + yr, youC.y - hr.top + yr * 0.6]];
    for (const { el, o } of fixed) {
      if (!el.offsetWidth) continue;
      const q = sp(o.position.x, o.position.y, o.position.z), w = el.offsetWidth, h = el.offsetHeight, x = q.x - hr.left - w * o.center.x, y = q.y - hr.top - h * o.center.y;
      walls.push([x, y, x + w, y + h]);
    }
    const ov = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
    const RANK = { you: 0, stall: 1, move: 2, done: 3 };
    boxes.sort((a, b) => RANK[state(a.it.g)] - RANK[state(b.it.g)] || a.y - b.y);
    const placed = [];
    for (const b of boxes) {
      const [w, h] = sizes.get(b.it.g.id), gap = 4;
      const slots = [[b.x - w / 2, b.rect[3] + gap], [b.x - w / 2, b.rect[1] - h - gap], [b.rect[2] + gap, b.y - h / 2], [b.rect[0] - w - gap, b.y - h / 2],
        [b.rect[2] - w * 0.2, b.rect[3] + gap], [b.rect[0] - w * 0.8, b.rect[3] + gap]];
      let best = 0, bestScore = Infinity;
      slots.forEach(([x, y], i) => {
        const r = [x, y, x + w, y + h];
        let s = placed.reduce((a, q) => a + ov(r, q) * 3, 0) + boxes.reduce((a, q) => a + (q === b ? 0 : ov(r, q.rect)), 0) + walls.reduce((a, q) => a + ov(r, q) * 2, 0);
        s += (Math.max(0, -x) + Math.max(0, x + w - W)) * h * 4 + (Math.max(0, -y) + Math.max(0, y + h - H)) * w * 4;
        s += i * 2 - (i === b.it.slot ? 60 : 0);
        if (s < bestScore) { bestScore = s; best = i; }
      });
      b.it.slot = best;
      let [x, y] = slots[best];
      x = Math.min(Math.max(2, x), W - w - 2); y = Math.min(Math.max(2, y), H - h - 2);
      placed.push([x, y, x + w, y + h]);
      b.it.tag.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    }
  }

  function label(it) {
    const { g, tag } = it, s = state(g), cur = doing(g);
    const sub = s === 'you' ? `<span class="q">${esc(g.need.who)} 问你：${esc(g.need.what)}</span>` : s === 'stall' ? `停了 ${dur(g.last)} · ${cur ? esc(cur.t) : ''}` : cur ? `正在：${esc(cur.t)}` : '总计划做完了';
    tag.dataset.state = s;
    tag.setAttribute('aria-pressed', sel === g.id);
    tag.setAttribute('aria-label', `${g.floor} ${g.name}，${doneCount(g)}/${g.plan.length} 项，${s === 'you' ? '等你' : s === 'stall' ? '停住了' : '在推进'}${cur ? `，正在：${cur.t}` : ''}`);
    sizes = null;
    tag.innerHTML = `<span class="i1"><b>${g.floor}</b><span class="nm">${esc(g.name)}</span><span class="n">${doneCount(g)}/${g.plan.length}</span></span>
      <span class="i2">${sub}</span><span class="i3">${esc(lead(g).name)}${g.people.length > 1 ? ` 带 ${g.people.length - 1} 人` : ''} · ${ago(g.last)}推进</span>`;
  }

  // 拉向你的绳：从岛弯弯地垂到中间
  function rope(it) {
    const want = state(it.g) === 'you';
    if (!want) { if (it.rope) { scene.remove(it.rope); it.rope.geometry.dispose(); it.rope = null; } return; }
    const p = it.grp.position, a = new THREE.Vector3(p.x, 0.3, p.z), b = new THREE.Vector3(0, 0.22, 0), m = a.clone().lerp(b, 0.5).setY(0.05);
    const geo = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, m, b), 24, 0.035, 6);
    if (!it.rope) { it.rope = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: C.rope, transparent: true, opacity: 0.85 })); scene.add(it.rope); }
    else { it.rope.geometry.dispose(); it.rope.geometry = geo; }
  }

  function paint(it, { first = false } = {}) {
    const { g } = it, s = state(g), cur = doing(g);
    it.side.color.set(s === 'stall' ? C.stall : C.side);
    g.people.forEach((p) => it.figs.get(p.name).setStatus(cur ? FIG_STATUS[p.status] : 'done', { quiet: first }));
    label(it);
  }

  // 岛挪到新位置：沿着圈慢慢转过去、同时往里或往外飘
  function move(it, to, ms) {
    const from = { r: it.r, f: it.f };
    let df = to.f - from.f;
    if (df < -0.5) df += 1;
    if (!ms) { it.r = to.r; it.f = to.f; return; }
    return stage.tween(ms, (k) => { it.r = from.r + (to.r - from.r) * k; it.f = from.f + df * k; });
  }

  function sync({ animate = true } = {}) {
    const T = targets();
    for (const it of isles.values()) { paint(it); const t = T.get(it.g.id); if (Math.abs(t.r - it.r) > 0.01 || Math.abs(t.f - it.f) > 0.001) move(it, t, animate ? 1600 : 0); }
    showStones();
  }

  stage.onFrame((dt, t) => {
    for (const it of isles.values()) {
      const [x, z] = at(it.r, it.f);
      it.grp.position.set(x, 0.12 + Math.sin(t * 1.3 + it.bob) * 0.05, z);
      if (state(it.g) === 'you') rope(it); else if (it.rope) rope(it);
      if (it.rope) it.rope.material.opacity = 0.55 + Math.sin(t * 3) * 0.3;
    }
    placeTags();
  });

  // 选中一组：它这一圈的总计划铺成踏脚石
  function showStones() {
    for (const s of stones) { scene.remove(s); s.geometry.dispose(); }
    stones = [];
    const it = sel && isles.get(sel);
    if (!it) return;
    const n = it.g.plan.length, r = R[state(it.g)];
    it.g.plan.forEach((p, i) => {
      if (p.s === 'doing') return;
      const [x, z] = at(r, (i + 0.5) / n);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 24), new THREE.MeshStandardMaterial({ color: p.s === 'done' ? C.done : C.stoneTodo, transparent: p.s === 'todo', opacity: p.s === 'todo' ? 0.85 : 1 }));
      m.position.set(x, 0.03, z);
      scene.add(m); stones.push(m);
    });
  }

  function frame(smooth) {
    // 选没选中都看全景：踏脚石铺在整圈上，放大反而看不到它绕到了哪
    const pts = [], Rm = R.stall + 1.3;
    for (let a = 0; a < 16; a++) { const [x, z] = at(Rm, a / 16); pts.push(new THREE.Vector3(x, 0, z)); }
    pts.push(new THREE.Vector3(0, 1.6, -Rm));
    const tall = host.clientHeight > host.clientWidth * 1.15;
    stage.frame(pts, { padRight, margin: 0.04, smooth, eye: tall ? [0, 10, 3.6] : [0, 8.4, 7.4] });
    const small = host.clientWidth < 640 || host.clientHeight < 440 ? 'yes' : 'no';
    if (host.dataset.small !== small) { host.dataset.small = small; sizes = null; }
  }
  stage.onResize = () => frame(false);

  stage.pickables = [...pick.keys()];
  stage.onPick = (o) => { const id = o && pick.get(o); if (id) onSelect(id === sel ? null : id); };
  stage.onHover = (o) => { const id = o && pick.get(o); for (const it of isles.values()) it.tag.classList.toggle('hot', it.g.id === id); };

  function bubble(it, text, kind) {
    const el = document.createElement('div');
    el.className = `bubble ${kind}`;
    el.innerHTML = `<span>${esc(text)}</span>`;
    const o = stage.label(el, 0, 1.2, 0, 0.5, 1);
    scene.remove(o); it.grp.add(o);
    setTimeout(() => { it.grp.remove(o); el.remove(); }, 2200);
  }

  function apply(ev) {
    const it = isles.get(ev.g.id);
    if (!it) return;
    sync();
    if (ev.kind === 'next') { bubble(it, `✓ ${ev.item.t}`, 'done'); for (const f of it.figs.values()) f.hop({ height: 0.3 }); }
    if (ev.kind === 'bit' || ev.kind === 'wake') { it.figs.get(ev.who)?.react(); bubble(it, '+ 一小步', 'bit'); }
    if (ev.kind === 'need') bubble(it, '! 来问你', 'need');
  }

  function select(id) {
    sel = id;
    for (const it of isles.values()) { it.tag.classList.toggle('dim', !!id && it.g.id !== id); label(it); }
    showStones();
    frame(true);
  }

  for (const it of isles.values()) paint(it, { first: true });
  sync({ animate: false });
  frame(false);
  return { apply, select, tick: () => sync(), setPadRight(px) { if (px !== padRight) { padRight = px; frame(true); } }, isles };
}

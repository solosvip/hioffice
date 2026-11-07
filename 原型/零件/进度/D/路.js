// 方案 D 的 3D 画面：每组一条路，路上一格就是总计划的一项（做完的绿、正在做的白带圈、没做的浅）。
// 这组的人（组长大一点）都站在正在做的那一格上；一项做完，大家跳到下一格。
// 三条线上下分开，每条线一个小标题；每条路左边一个名字牌（网页按钮，可以用键盘点）。
import { LINES, doing, doneCount, state, ago, dur, esc } from './data.js';

const FIG_STATUS = { working: 'working', you: 'waiting', lead: 'done', idle: 'idle', error: 'error' };
const LOOKS = [['dango', 'coral'], ['egg', 'ocean'], ['mochi', 'matcha'], ['cube', 'grape'], ['sphere', 'apricot'],
  ['pill', 'teal'], ['marshmallow', 'peach'], ['onigiri', 'lemon'], ['egg', 'lavender'], ['dango', 'haze'], ['mochi', 'cherry']];
const SPOTS = [[0, 0.02], [-0.27, 0.27], [0.27, 0.27], [0, -0.3], [-0.3, -0.12], [0.3, -0.12]];
const LANE_GAP = 1.22, LINE_GAP = 0.85, TILE = 1;
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

export function createRoad(stage, host, groups, { onSelect }) {
  const { THREE } = stage;
  const C = { done: css('--d-tile-done'), doing: css('--d-tile-doing'), stall: css('--d-tile-stall'), todo: css('--d-tile-todo'), ring: css('--d-ring'), stallRing: css('--gs-stall') };
  const tileGeo = new THREE.BoxGeometry(TILE * 0.86, 0.05, TILE * 0.86);
  const ringGeo = new THREE.RingGeometry(0.36, 0.41, 48);
  const lanes = new Map(); // 组 id → { g, z, tiles, ring, figs, head }
  const pick = new Map();  // 可点的网格 → 组 id
  let selected = null, density = '', padRight = 0;

  // —— 摆路：按线分开，线里按楼层从高到低 ——
  let z = 0, look = 0;
  for (const line of LINES) {
    const gs = groups.filter((g) => g.line === line.id).sort((a, b) => parseInt(b.floor) - parseInt(a.floor));
    if (!gs.length) continue;
    const t = document.createElement('div');
    t.className = 'line-ttl';
    t.dataset.line = line.id;
    t.innerHTML = `<i></i>${line.name}<span>${gs.length} 组</span>`;
    stage.label(t, -0.5, 0, z - 0.82, 1, 0.5);
    for (const g of gs) { buildLane(g, z, look); look += g.people.length; z += LANE_GAP; }
    z += LINE_GAP;
  }

  function buildLane(g, z, lookBase) {
    const tiles = g.plan.map((_, i) => {
      const m = new THREE.Mesh(tileGeo, new THREE.MeshStandardMaterial({ roughness: 0.7, transparent: true }));
      m.position.set(i * TILE, 0.025, z);
      m.receiveShadow = true;
      stage.scene.add(m);
      pick.set(m, g.id);
      return m;
    });
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ transparent: true }));
    ring.rotation.x = -Math.PI / 2;
    stage.scene.add(ring);
    const head = document.createElement('button');
    head.className = 'head';
    head.dataset.id = g.id;
    head.onclick = () => onSelect(selected === g.id ? null : g.id);
    stage.label(head, -0.55, 0, z, 1, 0.5);
    const figs = new Map();
    g.people.forEach((p, k) => {
      const [shape, color] = LOOKS[(lookBase + k) % LOOKS.length];
      const tag = document.createElement('div');
      tag.className = 'tag';
      tag.textContent = p.name;
      tag.hidden = true;
      const f = stage.make({ shape, color, lead: p.lead, status: FIG_STATUS[p.status], tag });
      pick.set(f.body, g.id);
      figs.set(p.name, f);
    });
    const lane = { g, z, tiles, ring, figs, head, at: -1 };
    lanes.set(g.id, lane);
    paint(lane, { first: true });
  }

  function spotOf(lane, k) { const [dx, dz] = SPOTS[k % SPOTS.length]; return [lane.at * TILE + dx, lane.z + dz]; }

  // 按数据重画一条路：格子颜色、圈、小人状态和站位、名字牌
  function paint(lane, { first = false } = {}) {
    const { g } = lane, st = state(g), cur = doing(g);
    const at = cur ? g.plan.indexOf(cur) : g.plan.length - 1;
    g.plan.forEach((it, i) => {
      const c = it.s === 'done' ? C.done : it.s === 'doing' ? (st === 'stall' ? C.stall : C.doing) : C.todo;
      lane.tiles[i].material.color.set(c);
    });
    lane.ring.visible = !!cur;
    lane.ring.material.color.set(st === 'stall' ? C.stallRing : C.ring);
    lane.ring.position.set(at * TILE, 0.056, lane.z);
    const moved = at !== lane.at;
    lane.at = at;
    g.people.forEach((p, k) => {
      const f = lane.figs.get(p.name), [x, zz] = spotOf(lane, k);
      f.setStatus(cur ? FIG_STATUS[p.status] : 'done', { quiet: first });
      if (first) f.placeAt(x, zz, 0);
      else if (moved) setTimeout(() => stage.walkTo(f, x, zz), k * 160);
    });
    head(lane);
  }

  function head(lane) {
    const { g } = lane, st = state(g), cur = doing(g), n = doneCount(g);
    const flag = st === 'you' ? '等你' : st === 'stall' ? `${dur(g.last)}没动` : st === 'done' ? '全做完' : ago(g.last);
    lane.head.dataset.state = st;
    lane.head.setAttribute('aria-pressed', selected === g.id);
    lane.head.setAttribute('aria-label', `${g.floor} ${g.name}，${n}/${g.plan.length} 项，${flag}${cur ? `，正在：${cur.t}` : ''}`);
    lane.head.innerHTML = `<span class="h1"><b>${g.floor}</b><span class="nm">${esc(g.name)}</span><span class="n">${n}/${g.plan.length}</span></span>
      <span class="h2"><span class="flag">${flag}</span><span class="now">${cur ? esc(cur.t) : '总计划做完了'}</span></span>`;
  }

  // 名字牌写几行：一条路在屏幕上越窄，字越少
  function fit() {
    const px = stage.pxPerUnit * LANE_GAP;
    const d = px >= 54 ? 'roomy' : px >= 32 ? 'tight' : 'tiny';
    if (d !== density) { density = d; host.dataset.density = d; }
  }

  // —— 取景：全部 / 只看一条路 ——
  const padOf = (w) => Math.round(Math.min(230, Math.max(112, w * 0.3)));
  function ptsOf(list) {
    const pts = [];
    for (const l of list) {
      const n = l.g.plan.length;
      pts.push(new THREE.Vector3(-0.5, 0, l.z - 0.5), new THREE.Vector3(n - 0.5, 0, l.z + 0.5), new THREE.Vector3(n - 0.5, 0, l.z - 0.5),
        new THREE.Vector3(-0.5, 0, l.z + 0.5), new THREE.Vector3(l.at, 0.85, l.z - 0.3));
    }
    if (list.length > 1) pts.push(new THREE.Vector3(-0.5, 0, [...lanes.values()][0].z - 1.1));
    return pts;
  }
  function frame(smooth) {
    const w = host.clientWidth;
    const pad = padOf(w);
    host.style.setProperty('--pad', `${pad}px`);
    const list = selected ? [lanes.get(selected)] : [...lanes.values()];
    stage.frame(ptsOf(list), { padLeft: pad, padRight, margin: selected ? 0.12 : 0.05, smooth });
    fit();
  }
  stage.onResize = () => frame(false);

  function select(id) {
    selected = id;
    for (const l of lanes.values()) {
      const on = !id || l.g.id === id;
      for (const t of l.tiles) t.material.opacity = on ? 1 : 0.3;
      l.ring.material.opacity = on ? 1 : 0.3;
      l.head.classList.toggle('dim', !on);
      for (const f of l.figs.values()) f.labelObj.element.hidden = !(id && l.g.id === id);
      head(l);
    }
    frame(true);
  }

  stage.pickables = [...pick.keys()];
  stage.onPick = (o) => { const id = o && pick.get(o); if (id) onSelect(id === selected ? null : id); };
  stage.onHover = (o) => { const id = o && pick.get(o); for (const l of lanes.values()) l.head.classList.toggle('hot', l.g.id === id); };

  // 头顶冒一个小泡：做完一项 / 做完一小步
  function bubble(lane, x, text, kind) {
    const el = document.createElement('div');
    el.className = `bubble ${kind}`;
    el.innerHTML = `<span>${esc(text)}</span>`;
    const o = stage.label(el, x, 1.05, lane.z, 0.5, 1);
    setTimeout(() => { stage.scene.remove(o); el.remove(); }, 2200);
  }

  function apply(ev) {
    const lane = lanes.get(ev.g.id);
    if (!lane) return;
    if (ev.kind === 'next') {
      const i = ev.g.plan.indexOf(ev.item), t = lane.tiles[i];
      stage.tween(520, (k) => { t.scale.y = 1 + Math.sin(k * Math.PI) * 4; t.position.y = 0.025 + Math.sin(k * Math.PI) * 0.08; });
      bubble(lane, i * TILE, `✓ ${ev.item.t}`, 'done');
    }
    paint(lane);
    if (ev.kind === 'bit' || ev.kind === 'wake') {
      const f = lane.figs.get(ev.who);
      f?.react();
      bubble(lane, lane.at * TILE, '+ 一小步', 'bit');
    }
    if (ev.kind === 'need') bubble(lane, lane.at * TILE, '! 来问你', 'need');
  }

  function tick() { for (const l of lanes.values()) paint(l); }
  frame(false);

  // 右边浮着文字栏时（小格子），取景让开它
  function setPadRight(px) { if (px !== padRight) { padRight = px; frame(true); } }

  return { select, apply, tick, frame, setPadRight, lanes };
}

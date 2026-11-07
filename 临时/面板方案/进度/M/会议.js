// 3D 的早会：组长们围成马蹄形坐一圈（开口朝你——镜头就是你的座位），组员站在各自组长身后。
// 圈中间是发言台（拍板的那块光圈）：轮到谁，他从座位直线走到台上、越走越大；说完直线走回座位、越走越小。
// 每条线在圈里的地上有一段弧，填到这条线做完几成；座位底下一圈这组的颜色，人上台了座位就空着亮着。
// 摆法（用户 11-06）：名字牌在组长正下方、不压脚下的圈；组员排成一段弧站在组长背后（屏幕上方），不挡名字牌、彼此不碰；头顶的「!」和头之间留一段固定的空。
// 只管人怎么站、怎么走，不认识「发言顺序」和问题内容；对外：createMeeting(host, model, { onPick(id) }) →
//   setSpeaker(id)    请他上台（台上原来那个走回座位）；id 为空就是台上的人回座位、台上空着
//   happy(id, label)  你定了：台上的人冒出「✓ 你选的」、跳一下
//   raise(id)         有事要你定：他举手（跳一下）
//   cheer(id)         这组做完一项：一组人都跳一下
//   eager(id)         鼠标指着侧栏里这组的卡片：组长原地一下一下地蹦，像举手想发言（只是指着，不算请上台）；id 为空就停
//   syncAll()         状态变了：头顶的牌子、醒着还是打瞌睡、座位牌、弧
//   frame(opts)       按格子取景；where(id) 那个组长在屏幕上的位置（测试用）
import { CSS2DObject } from 'three/addons/CSS2DRenderer.js';
import { setupStage } from './stage.js';
import { LINES, current, counts, stateOf, lineStats, lead } from './model.js';
import { esc } from './shell.js';

const R = 3.4; // 座位离发言台多远
// 镜头照 G：长焦（透视平、不夸张），高低跟着这块 3D 区的形状——宽的低（约 35°），方的 49°，竖的 60°（用户 11-06：拉长圈会变形，不用）
const FOV = 20, ELEV0 = 0.68; // ELEV0：一开始（还没量格子）和分座位时按的镜头高低
const elevFor = (w, h) => { const r = w / (h || 1); return r >= 1.3 ? 0.62 : r >= 1 ? 0.85 - (0.23 * (r - 1)) / 0.3 : r > 0.56 ? 1.05 - (0.2 * (r - 0.56)) / 0.44 : 1.05; };
const SEAT = 0.6, HERO = 1.05, MEMBER = 0.38; // 坐着的组长、台上的组长、组员多大
const SPAN = (250 * Math.PI) / 180, GAP = 0.55; // 马蹄形张开多大；两条线之间多空出几个座位
const LN_IN = 0.45; // 线名写在弧里面多远
const STEP = 1.4; // 走路一步多远（和拍板一样：快）
const SPOT_R = 0.46;      // 座位脚下那圈的外半径
const TAG_GAP_PX = 4;     // 名字牌离圈的最低点多远（屏幕上的像素）
const BADGE_GAP_PX = 6;   // 头顶「!」离头顶的轮廓多远（屏幕上的像素）
// 组员在组长背后的一段弧上：离组长多远、往两边张开多大；正后方的那个站远一点，从头顶上露出来
const CREW_R = 0.68, CREW_BACK = 0.98, CREW_SPAN = (110 * Math.PI) / 180;
// 背后挨着别的座位时（会挡它的名字牌），组员整段排到圈外侧那一边（用户 11-06：不许进圈里压进度弧）：从斜后方 50° 排到侧边 120°
const SIDE_FROM = (50 * Math.PI) / 180, SIDE_TO = (120 * Math.PI) / 180, CREW_SIDE_R = 0.9; // 排到一边时站远一点，彼此不挤
const EAGER_HOP = 0.5, EAGER_REST = 0.1; // 想发言时一下蹦多高、落地后歇多久再蹦（一下约 0.75 秒；坐着的人只有 0.7 倍大，蹦低了看不出来）
const STATUS = { moving: 'working', need: 'waiting', stuck: 'idle', done: 'done' };
const css = getComputedStyle(document.documentElement);
const tok = (name) => css.getPropertyValue(name).trim();

export function createMeeting(host, model, { onPick }) {
  const stage = setupStage(host, { fov: FOV, eye: [0, Math.sin(ELEV0) * 14, Math.cos(ELEV0) * 14], look: [0, 0.3, 0] });
  const { THREE, scene } = stage;
  const groups = model.groups;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const CENTER = V(0, 0, 0);
  // φ=0 在圈的最里面（离你最远），往两边张开
  const at = (phi, r, y = 0) => V(r * Math.sin(phi), y, -r * Math.cos(phi));

  // —— 座位角度：同一条线挨着坐，线与线之间空一点 ——
  // 按屏幕上看起来的距离平均分：离镜头远的（圈的最里面）看着小、挤，角度上要分得开一点
  const order = LINES.flatMap((l) => groups.filter((g) => g.line === l.id));
  const units = order.length - 1 + (LINES.length - 1) * GAP;
  const eye = stage.camera.position, N = 400, phis = [], len = [0];
  for (let i = 0; i <= N; i++) phis.push(-SPAN / 2 + (SPAN * i) / N);
  for (let i = 1; i <= N; i++) {
    const a = at(phis[i - 1], R), b = at(phis[i], R);
    len.push(len[i - 1] + Math.hypot(b.x - a.x, (b.z - a.z) * Math.sin(ELEV0)) / a.distanceTo(eye)); // 前后方向在屏幕上被镜头压扁
  }
  const angleAt = (k) => { const want = k * len[N]; let i = 1; while (i < N && len[i] < want) i++; return phis[i - 1] + (phis[i] - phis[i - 1]) * ((want - len[i - 1]) / (len[i] - len[i - 1] || 1)); };
  const angles = new Map();
  let u = 0;
  order.forEach((g, i) => {
    if (i && order[i - 1].line !== g.line) u += GAP;
    angles.set(g.id, angleAt(u / units));
    u += 1;
  });

  // —— 发言台：地上的光圈，颜色跟着台上的人 ——
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.75, 64), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.22, depthWrite: false }));
  disc.rotation.x = -Math.PI / 2; disc.position.y = 0.004;
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.77, 0.83, 64), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false }));
  halo.rotation.x = -Math.PI / 2; halo.position.y = 0.006;
  scene.add(disc, halo);
  const discColor = new THREE.Color(tok('--ink')), discTarget = discColor.clone();

  // —— 每条线一段弧：底色 + 做完的那一截；弧里面写线名和几成 ——
  const ARC_IN = R - 1.25, ARC_OUT = R - 1.05;
  const ringMesh = (color, opacity) => {
    const m = new THREE.Mesh(new THREE.RingGeometry(ARC_IN, ARC_OUT, 48, 1, 0, 1), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.008;
    scene.add(m);
    return m;
  };
  // RingGeometry 的角度从 +x 往 -z 量，换算成这里的 φ
  const setArc = (mesh, a0, a1) => { mesh.geometry.dispose(); mesh.geometry = new THREE.RingGeometry(ARC_IN, ARC_OUT, 48, 1, Math.PI / 2 - a1, Math.max(0.001, a1 - a0)); };
  const arcs = LINES.map((l) => {
    const gs = order.filter((g) => g.line === l.id), a0 = angles.get(gs[0].id) - 0.28, a1 = angles.get(gs.at(-1).id) + 0.28;
    const base = ringMesh(tok('--ink'), 0.07), fill = ringMesh(tok('--st-done'), 0.75);
    setArc(base, a0, a1);
    const el = document.createElement('div'); el.className = 'ln';
    const label = new CSS2DObject(el);
    label.position.copy(at((a0 + a1) / 2, ARC_IN - LN_IN)); // 每一帧再按名字牌挪（fitLines）
    scene.add(label);
    return { l, a0, a1, fill, el, label, p: 0, target: 0, drawn: -1 };
  });

  // —— 座位：地上一圈这组的颜色、组长、身后的组员、名字牌（按钮） ——
  // 背后（离镜头更远）挨着别的座位时，组员排到哪边：圈外侧（左半边的往左 -1、右半边的往右 1）；背后没挨着座位 0
  const crewSide = (pos) => {
    const busy = order.some((g) => { const q = at(angles.get(g.id), R); return q.z < pos.z - 0.1 && q.distanceTo(pos) < R; });
    return busy ? Math.sign(pos.x) || 1 : 0;
  };
  const seats = order.map((g) => {
    const phi = angles.get(g.id), pos = at(phi, R), color = tok(`--c-${g.color}`);
    const yaw = Math.atan2(-pos.x, -pos.z) * 0.45; // 面朝发言台，再往你这边偏一点，脸都看得见
    const spot = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.46, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, depthWrite: false }));
    spot.rotation.x = -Math.PI / 2; spot.position.set(pos.x, 0.005, pos.z);
    scene.add(spot);
    const L = lead(g);
    const boss = stage.make({ look: L.look, lead: true });
    boss.groupId = g.id; boss.size = SEAT; boss.placeAt(pos.x, pos.z, yaw); boss.home.copy(pos);
    boss.badge.center.set(0.5, 1); // 牌子按底边挂
    const others = g.people.filter((p) => !p.lead).slice(0, 3), tilt = crewSide(pos);
    const members = others.map((p, k) => {
      const f = stage.make({ look: p.look });
      // 背后 = 离镜头更远（-z）；一个人站正后方，两三个人往两边张开；背后挨着别的座位就整段排到圈外侧
      const n = others.length, t = n > 1 ? k / (n - 1) : 0.5;
      const a = tilt ? tilt * (SIDE_FROM + (SIDE_TO - SIDE_FROM) * t) : n > 1 ? -CREW_SPAN / 2 + CREW_SPAN * t : 0;
      const r = tilt ? CREW_SIDE_R : Math.abs(a) < 0.2 ? CREW_BACK : CREW_R;
      const q = V(pos.x + Math.sin(a) * r, 0, pos.z - Math.cos(a) * r);
      f.groupId = g.id; f.size = MEMBER; f.placeAt(q.x, q.z, yaw); f.home.copy(q); f.person = p;
      return f;
    });
    const el = document.createElement('button');
    el.className = 'seat'; el.dataset.id = g.id;
    el.style.setProperty('--g', `var(--c-${g.color})`);
    const label = new CSS2DObject(el);
    label.position.copy(pos).add(V(0, 0, SPOT_R + 0.1)); // 先放个大概，每一帧按屏幕摆到正下方（placeTags）
    label.center.set(0.5, 0);
    scene.add(label);
    return { g, phi, pos, yaw, boss, members, spot, el, label };
  });
  const seatOf = (id) => seats.find((s) => s.g.id === id);

  // —— 大小：只看离发言台多远（越近越大，台上最大）。走回座位的人按两倍远算、只缩不长，一离台就变小 ——
  const sizeAt = (p) => {
    const k = Math.min(1, Math.max(0, 1 - Math.hypot(p.x, p.z) / R));
    return SEAT + (HERO - SEAT) * k * k * (3 - 2 * k);
  };
  // 名字牌按屏幕摆：左右对准座位中心，上边缘在脚下那圈最低点下面一点（镜头斜着看，在地上往前挪会被透视带歪）
  const ray = new THREE.Raycaster(), ground = new THREE.Plane(V(0, 1, 0), 0), _q = V(0, 0, 0), _n = new THREE.Vector2();
  const RIM = Array.from({ length: 24 }, (_, i) => [Math.cos((i / 24) * Math.PI * 2) * SPOT_R, Math.sin((i / 24) * Math.PI * 2) * SPOT_R]);
  function placeTags() {
    const h = host.clientHeight || 1;
    for (const s of seats) {
      _q.copy(s.pos).project(stage.camera);
      const cx = _q.x;
      let low = 1;
      for (const [dx, dz] of RIM) { _q.set(s.pos.x + dx, 0, s.pos.z + dz).project(stage.camera); low = Math.min(low, _q.y); }
      _n.set(cx, low - (2 * TAG_GAP_PX) / h);
      ray.setFromCamera(_n, stage.camera);
      if (ray.ray.intersectPlane(ground, _q)) s.label.position.copy(_q);
    }
  }
  // 线名：先写在弧中间；格子小、名字牌挤过来时，沿着弧挪、再往里收一点，找不压名字牌和台上的人的地方（都压就挑压得最少的）
  const ALONG = [0.5, 0.36, 0.64, 0.22, 0.78, 0.1, 0.9], LN_RS = [LN_IN, LN_IN + 0.35];
  const px = (v) => { _q.copy(v).project(stage.camera); return [((_q.x + 1) / 2) * host.clientWidth, ((1 - _q.y) / 2) * host.clientHeight]; };
  function fitLines() {
    const tags = seats.map((s) => { const [x, y] = px(s.label.position), w = s.el.offsetWidth, h = s.el.offsetHeight; return [x - w / 2, y, x + w / 2, y + h]; });
    // 人也要让开：每个人按他现在的位置和大小估一个框（台上的人也在里面）
    const _r = V(0, 0, 0);
    for (const s of seats) for (const f of [s.boss, ...s.members]) {
      const p = f.root.position, k = f.root.scale.x || 1;
      const ps = [_r.set(p.x - 0.65 * k, 0, p.z), _r.clone().set(p.x + 0.65 * k, 0, p.z), _r.clone().set(p.x, 1.5 * k, p.z - 0.3 * k), _r.clone().set(p.x, 0, p.z + 0.4 * k)].map(px);
      tags.push([Math.min(...ps.map((q) => q[0])), Math.min(...ps.map((q) => q[1])), Math.max(...ps.map((q) => q[0])), Math.max(...ps.map((q) => q[1]))]);
    }
    for (const a of arcs) {
      const w = a.el.offsetWidth / 2 + 4, h = a.el.offsetHeight / 2 + 4;
      // 压住的面积：0 就是完全不压
      const hit = (v) => { const [x, y] = px(v); return tags.reduce((n, [l, t, r, b]) => n + Math.max(0, Math.min(x + w, r) - Math.max(x - w, l)) * Math.max(0, Math.min(y + h, b) - Math.max(y - h, t)), 0); };
      let best = null, bestHit = Infinity;
      search: for (const r of LN_RS) for (const k of ALONG) {
        const v = at(a.a0 + (a.a1 - a.a0) * k, ARC_IN - r), n = hit(v);
        if (n < bestHit) { best = v; bestHit = n; }
        if (!n) break search;
      }
      a.label.position.copy(best);
    }
  }
  // 头顶「!」：按屏幕摆——牌子底边在头顶轮廓（从斜上方看，方块的顶面、圆球的上沿都比头顶那一点高）上面 BADGE_GAP_PX
  const _v = V(0, 0, 0), _w = V(0, 0, 0);
  const tops = new Map(); // 组长 → 身体上半截的顶点（第一次用时取一次）
  function topVerts(f) {
    if (tops.has(f)) return tops.get(f);
    const out = [];
    f.root.updateMatrixWorld(true);
    f.hopper.traverse((o) => {
      if (!o.isMesh || o.material?.transparent) return;
      const a = o.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) if (a.getY(i) > 0) out.push([o, i]);
    });
    tops.set(f, out);
    return out;
  }
  function placeBadge(s) {
    const f = s.boss, h = host.clientHeight || 1, sc = f.root.scale.y || 1;
    let top = -1;
    for (const [o, i] of topVerts(f)) { _v.fromBufferAttribute(o.geometry.attributes.position, i).applyMatrix4(o.matrixWorld).project(stage.camera); top = Math.max(top, _v.y); }
    const want = top + (2 * BADGE_GAP_PX) / h; // 屏幕上想挂到的高度
    f.hopper.getWorldPosition(_w);
    const y0 = _w.y + f.shape.top * sc;
    const a = _v.set(_w.x, y0, _w.z).project(stage.camera).y, b = _v.set(_w.x, y0 + 1, _w.z).project(stage.camera).y;
    f.badge.position.y = f.shape.top + ((want - a) / (b - a || 1)) / sc;
  }
  stage.onFrame((dt, t) => {
    clock = t;
    placeTags();
    fitLines();
    for (const s of seats) if (s.boss.badge.visible) placeBadge(s);
    const ef = eagerId && seatOf(eagerId)?.boss;
    if (ef && !ef.jump && !ef.path && t >= eagerNext) ef.hop({ height: EAGER_HOP, onLand: () => { eagerNext = clock + EAGER_REST; } });
    for (const s of seats) {
      const f = s.boss, p = f.root.position;
      const want = f.leaving ? Math.min(f.size, sizeAt(V(p.x * 2, 0, p.z * 2))) : sizeAt(p);
      f.size += (want - f.size) * Math.min(1, dt * 8);
      if (f.leaving && !f.path && !f.jump) f.leaving = false;
      s.spot.material.opacity = speaker === s.g.id ? 0.55 + Math.sin(t * 3) * 0.2 : eagerId === s.g.id ? 0.6 + Math.sin(t * 8) * 0.3 : 0.4;
    }
    discColor.lerp(discTarget, 1 - Math.exp(-6 * dt));
    disc.material.color.copy(discColor); halo.material.color.copy(discColor);
    const k = (t * 0.7) % 1;
    const on = speaker ? 1 : 0; // 台上没人时光圈也不亮
    halo.scale.setScalar(1 + k * 0.35); halo.material.opacity = 0.55 * (1 - k) * on; disc.material.opacity = 0.22 * on;
    for (const a of arcs) {
      a.p += (a.target - a.p) * (1 - Math.exp(-2.5 * dt));
      if (Math.abs(a.p - a.drawn) > 0.002) { a.drawn = a.p; setArc(a.fill, a.a0, a.a0 + (a.a1 - a.a0) * a.p); }
    }
  });

  // —— 状态：头顶的牌子（要你定的「!」、停了的打瞌睡）、做这一项的组员醒着、座位牌 ——
  function sync(s) {
    const g = s.g, st = stateOf(g), c = current(g), { done, total } = counts(g);
    s.boss.setStatus(STATUS[st]);
    const showBadge = (st === 'need' || st === 'stuck') && speaker !== g.id; // 台上的人不挂牌子：发言区里写着
    s.boss.badge.visible = showBadge; s.boss.badgeEl.hidden = !showBadge;
    s.members.forEach((f) => f.setStatus(st === 'moving' && c && !c.who.includes(f.person.name) ? 'idle' : STATUS[st]));
    s.el.dataset.state = st;
    s.el.classList.toggle('speaking', speaker === g.id);
    s.el.setAttribute('aria-label', `请 ${g.floor} ${g.name} 上台：${{ need: '在等你', stuck: '停了', moving: '在动', done: '做完了' }[st]}，总计划 ${total} 项做完 ${done} 项${c ? `，正在做 ${c.t}` : ''}`);
    s.el.innerHTML = `<small>${g.floor}</small><b>${esc(g.name)}</b>`;
  }
  function syncAll() {
    seats.forEach(sync);
    for (const a of arcs) {
      const ls = lineStats(groups, a.l.id);
      a.target = ls.p;
      a.el.innerHTML = `${a.l.name} <b>${Math.round(ls.p * 100)}%</b>`;
    }
  }

  // —— 换人：台上的人直线走回座位，被请的人直线走上台。两条线只在台上碰头；
  //     万一走得太近，走回座位的人原地停下让行，等上台的人过去再走（拍板的规矩） ——
  let speaker = null, swapping = 0;
  function setSpeaker(id) {
    if (id === speaker) { if (id) seatOf(id)?.boss.react(); return; } // id 为空：请台上的人回座位，台上空着
    const me = ++swapping;
    const out = speaker && seatOf(speaker), up = seatOf(id);
    speaker = id;
    if (out) { out.boss.leaving = true; giveWay(out, up?.boss, me); }
    if (up) { up.boss.leaving = false; stage.walkVia(up.boss, [CENTER], { step: STEP, face: 0 }); discTarget.set(tok(`--c-${up.g.color}`)); }
    seats.forEach(sync);
  }
  async function giveWay(s, upFig, me) {
    const f = s.boss;
    stage.walkVia(f, [s.pos], { step: STEP, face: s.yaw });
    let held = [];
    while (me === swapping && (f.path || held.length)) {
      const tooClose = upFig && (upFig.path || upFig.jump) && f.root.position.distanceTo(upFig.root.position) < (f.size + upFig.size) * 0.6;
      // 停：只留正在跳的这一步（跳到一半不能把路清空），落地就站住
      if (tooClose && !held.length && f.path?.length > 1) { held = f.path.slice(1); f.path = f.path.slice(0, 1); }
      else if (!tooClose && held.length) { f.path = [...(f.path || []), ...held]; held = []; }
      await wait(60);
    }
    // 被新的换人打断时：这一次让行作废，但人总要回到座位上
    if (me !== swapping && speaker !== s.g.id && !f.path) stage.walkVia(f, [s.pos], { step: STEP, face: s.yaw });
  }

  // 你定了：台上的人冒出「✓ 你选的」，开心地跳一下
  function happy(id, label) {
    const f = seatOf(id)?.boss;
    if (!f) return;
    f.react();
    const el = document.createElement('div'), inner = document.createElement('span');
    inner.className = 'done-bubble'; inner.textContent = `✓ ${label}`;
    el.append(inner);
    const o = new CSS2DObject(el);
    o.center.set(0.5, 1);
    o.position.set(f.root.position.x, f.shape.top * f.root.scale.y + 0.35, f.root.position.z);
    scene.add(o);
    setTimeout(() => { scene.remove(o); el.remove(); }, 1700);
  }
  // 鼠标指着侧栏里这组的卡片：组长一下一下地蹦，座位牌亮起来
  let eagerId = null, eagerNext = 0, clock = 0;
  function eager(id) {
    eagerId = id || null;
    seats.forEach((s) => s.el.classList.toggle('eager', s.g.id === eagerId));
  }
  const raise = (id) => seatOf(id)?.boss.hop({ height: 0.4 });
  const cheer = (id) => { const s = seatOf(id); if (!s) return; s.boss.react(); s.members.forEach((f) => f.hop({ height: 0.3 })); };

  // —— 取景：所有座位（连组员和名字牌）+ 台上的人（连头顶）都进画面 ——
  function frame(opts = {}) {
    const pts = [V(0, HERO * 1.9, 0), V(-0.8, 0, 0.9), V(0.8, 0, 0.9)];
    for (const s of seats) {
      pts.push(s.pos.clone().add(V(0, 0, SPOT_R + 0.9))); // 名字牌挂在圈下面，多留一截
      pts.push(s.pos.clone().add(V(0, 1.0, 0)));          // 组长头顶和「!」
      for (const f of s.members) pts.push(f.home.clone(), f.home.clone().add(V(0, 0.6, 0)));
    }
    stage.frame(pts, { margin: 0.06, elev: elevFor, ...opts });
  }

  stage.onPick = (f) => onPick(f.groupId);
  stage.onHover = (f) => seats.forEach((s) => s.el.classList.toggle('hover', !!f && s.g.id === f.groupId));
  host.addEventListener('click', (e) => { const b = e.target.closest('.seat'); if (b) onPick(b.dataset.id); });

  syncAll();
  frame();
  return {
    setSpeaker, happy, raise, cheer, eager, syncAll, frame,
    get speaker() { return speaker; },
    seats, stage, // stage 只给测试用
    where: (id) => { const s = seatOf(id); return s && stage.screenOf(s.boss); },
  };
}

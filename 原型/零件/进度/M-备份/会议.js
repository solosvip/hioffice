// 3D 的早会：组长们围成马蹄形坐一圈（开口朝你——镜头就是你的座位），组员站在各自组长身后。
// 圈中间是发言台（拍板的那块光圈）：轮到谁，他从座位直线走到台上、越走越大；说完直线走回座位、越走越小。
// 每条线在圈里的地上有一段弧，填到这条线做完几成；座位底下一圈这组的颜色，人上台了座位就空着亮着。
// 只管人怎么站、怎么走，不认识「发言顺序」和问题内容；对外：createMeeting(host, model, { onPick(id) }) →
//   setSpeaker(id)    请他上台（台上原来那个走回座位）
//   happy(id, label)  你定了：台上的人冒出「✓ 你选的」、跳一下
//   raise(id)         有事要你定：他举手（跳一下）
//   cheer(id)         这组做完一项：一组人都跳一下
//   syncAll()         状态变了：头顶的牌子、醒着还是打瞌睡、座位牌、弧
//   frame(opts)       按格子取景；where(id) 那个组长在屏幕上的位置（测试用）
import { CSS2DObject } from 'three/addons/CSS2DRenderer.js';
import { setupStage } from './stage.js';
import { LINES, current, counts, stateOf, lineStats, lead } from './model.js';
import { esc } from './shell.js';

const R = 3.4; // 座位离发言台多远
const SEAT = 0.6, HERO = 1.05, MEMBER = 0.46; // 坐着的组长、台上的组长、组员多大
const SPAN = (250 * Math.PI) / 180, GAP = 0.55; // 马蹄形张开多大；两条线之间多空出几个座位
const STEP = 1.4; // 走路一步多远（和拍板一样：快）
const STATUS = { moving: 'working', need: 'waiting', stuck: 'idle', done: 'done' };
const css = getComputedStyle(document.documentElement);
const tok = (name) => css.getPropertyValue(name).trim();

export function createMeeting(host, model, { onPick }) {
  const stage = setupStage(host, { fov: 26, eye: [0, 9.5, 10], look: [0, 0.3, 0.3] });
  const { THREE, scene } = stage;
  const groups = model.groups;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const CENTER = V(0, 0, 0);
  // φ=0 在圈的最里面（离你最远），往两边张开
  const at = (phi, r, y = 0) => V(r * Math.sin(phi), y, -r * Math.cos(phi));

  // —— 座位角度：同一条线挨着坐，线与线之间空一点 ——
  const order = LINES.flatMap((l) => groups.filter((g) => g.line === l.id));
  const units = order.length - 1 + (LINES.length - 1) * GAP;
  const angles = new Map();
  let u = 0;
  order.forEach((g, i) => {
    if (i && order[i - 1].line !== g.line) u += GAP;
    angles.set(g.id, -SPAN / 2 + (SPAN * u) / units);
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
    label.position.copy(at((a0 + a1) / 2, ARC_IN - 0.45));
    scene.add(label);
    return { l, a0, a1, fill, el, p: 0, target: 0, drawn: -1 };
  });

  // —— 座位：地上一圈这组的颜色、组长、身后的组员、名字牌（按钮） ——
  const seats = order.map((g) => {
    const phi = angles.get(g.id), pos = at(phi, R), color = tok(`--c-${g.color}`);
    const yaw = Math.atan2(-pos.x, -pos.z) * 0.45; // 面朝发言台，再往你这边偏一点，脸都看得见
    const spot = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.46, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, depthWrite: false }));
    spot.rotation.x = -Math.PI / 2; spot.position.set(pos.x, 0.005, pos.z);
    scene.add(spot);
    const L = lead(g);
    const boss = stage.make({ look: L.look, lead: true });
    boss.groupId = g.id; boss.size = SEAT; boss.placeAt(pos.x, pos.z, yaw); boss.home.copy(pos);
    const others = g.people.filter((p) => !p.lead).slice(0, 3);
    const members = others.map((p, k) => {
      const f = stage.make({ look: p.look });
      const spread = (k - (others.length - 1) / 2) * 0.34;
      const q = at(phi + spread / (R + 0.7), R + 0.7);
      f.groupId = g.id; f.size = MEMBER; f.placeAt(q.x, q.z, yaw); f.home.copy(q); f.person = p;
      return f;
    });
    const el = document.createElement('button');
    el.className = 'seat'; el.dataset.id = g.id;
    el.style.setProperty('--g', `var(--c-${g.color})`);
    const label = new CSS2DObject(el);
    label.position.copy(at(phi, R + 0.05)).add(V(0, 0, 0.42));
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
  stage.onFrame((dt, t) => {
    for (const s of seats) {
      const f = s.boss, p = f.root.position;
      const want = f.leaving ? Math.min(f.size, sizeAt(V(p.x * 2, 0, p.z * 2))) : sizeAt(p);
      f.size += (want - f.size) * Math.min(1, dt * 8);
      if (f.leaving && !f.path && !f.jump) f.leaving = false;
      s.spot.material.opacity = speaker === s.g.id ? 0.55 + Math.sin(t * 3) * 0.2 : 0.4;
    }
    discColor.lerp(discTarget, 1 - Math.exp(-6 * dt));
    disc.material.color.copy(discColor); halo.material.color.copy(discColor);
    const k = (t * 0.7) % 1;
    halo.scale.setScalar(1 + k * 0.35); halo.material.opacity = 0.55 * (1 - k);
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
    if (id === speaker) { seatOf(id)?.boss.react(); return; }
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
  const raise = (id) => seatOf(id)?.boss.hop({ height: 0.4 });
  const cheer = (id) => { const s = seatOf(id); if (!s) return; s.boss.react(); s.members.forEach((f) => f.hop({ height: 0.3 })); };

  // —— 取景：所有座位（连组员和名字牌）+ 台上的人（连头顶）都进画面 ——
  function frame(opts = {}) {
    const pts = [V(0, HERO * 1.9, 0), V(-0.8, 0, 0.9), V(0.8, 0, 0.9)];
    for (const s of seats) pts.push(at(s.phi, R + 1.05, 0), at(s.phi, R + 0.9, 0.9), s.label.position.clone().add(V(0, 0, 0.9))); // 名字牌挂在这一点下面，多留一截
    stage.frame(pts, { margin: 0.06, ...opts });
  }

  stage.onPick = (f) => onPick(f.groupId);
  stage.onHover = (f) => seats.forEach((s) => s.el.classList.toggle('hover', !!f && s.g.id === f.groupId));
  host.addEventListener('click', (e) => { const b = e.target.closest('.seat'); if (b) onPick(b.dataset.id); });

  syncAll();
  frame();
  return {
    setSpeaker, happy, raise, cheer, syncAll, frame,
    get speaker() { return speaker; },
    seats,
    where: (id) => { const s = seatOf(id); return s && stage.screenOf(s.boss); },
  };
}

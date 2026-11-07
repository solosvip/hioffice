// 3D 的会议桌：一张圆桌，七个组长围着坐成马蹄形（开口朝你——镜头就是你的座位），组员站在组长身后。
// 同一条线的组挨着坐，桌面边上一段弧写着这条线做到几成。轮到谁发言：他站起来、脚下亮一圈、话筒滑到他面前。
// 只管画，不认识「发言顺序」；对外：buildMeeting(stage, groups) → { seats, sync(g), syncAll(), setSpeaker(id), points(), lineLabels }
import { Figure } from '../../../../原型/办公楼/figure.js';
import { token } from './scene.js';
import { LINES, current, counts, stateOf, lineStats, lead } from './model.js';
import { esc } from './shell.js';

const R = 3.2, TABLE_R = 2.1, TABLE_H = 0.34, STOOL_H = 0.16; // 座位离桌心多远、桌子多大多高、凳子多高
const FIG = 0.62, MEMBER = 0.62; // 组长缩到多大；组员相对组长再小多少
const SPAN = (250 * Math.PI) / 180, GAP = 0.55; // 马蹄形张开多大；两条线之间多空出几个座位
const STATUS = { moving: 'working', need: 'waiting', stuck: 'idle', done: 'done' };

export function buildMeeting(stage, groups) {
  const { THREE, scene } = stage;
  const ink = token('--ink'), paper = token('--paper-deep'), white = token('--white');

  // —— 座位角度：同一条线挨着，线与线之间空一点 ——
  const order = LINES.flatMap((l) => groups.filter((g) => g.line === l.id));
  const units = order.length - 1 + (LINES.length - 1) * GAP;
  const angles = new Map();
  let u = 0;
  order.forEach((g, i) => {
    if (i && order[i - 1].line !== g.line) u += GAP;
    angles.set(g.id, -SPAN / 2 + (SPAN * u) / units);
    u += 1;
  });
  // φ=0 在桌子最里面（离你最远），往两边张开
  const at = (phi, r, y = 0) => new THREE.Vector3(r * Math.sin(phi), y, -r * Math.cos(phi));

  // —— 桌子 ——
  const table = new THREE.Group();
  const top = new THREE.Mesh(new THREE.CylinderGeometry(TABLE_R, TABLE_R, 0.08, 64), new THREE.MeshStandardMaterial({ color: white, roughness: 0.45 }));
  top.position.y = TABLE_H; top.castShadow = top.receiveShadow = true;
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, TABLE_H, 24), new THREE.MeshStandardMaterial({ color: paper, roughness: 0.8 }));
  leg.position.y = TABLE_H / 2; leg.castShadow = true;
  table.add(top, leg);
  scene.add(table);

  // 每条线：桌沿上一段弧（底色＋做完的那一截），桌面中间朝着这段弧写上线名和几成
  const lineArcs = LINES.map((l) => {
    const gs = order.filter((g) => g.line === l.id), a0 = angles.get(gs[0].id) - 0.3, a1 = angles.get(gs.at(-1).id) + 0.3;
    const mk = (color, opacity) => {
      const m = new THREE.Mesh(new THREE.RingGeometry(TABLE_R - 0.26, TABLE_R - 0.06, 48, 1, 0, 1), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.position.y = TABLE_H + 0.045;
      scene.add(m);
      return m;
    };
    const base = mk(ink, 0.07), fill = mk(token('--st-done'), 0.75);
    const el = document.createElement('div'); el.className = 'ln';
    const label = new stage.CSS2DObject(el);
    label.position.copy(at((a0 + a1) / 2, TABLE_R * 0.42, TABLE_H + 0.06)); // 写在桌子中间一圈，不和桌边的名字牌挤
    scene.add(label);
    return { l, a0, a1, base, fill, el, label, p: 0, target: 0 };
  });
  // 弧：从 a0 到 a1（RingGeometry 的角度是从 +x 往 -z 量的，换算一下）
  const setArc = (mesh, a0, a1) => { mesh.geometry.dispose(); mesh.geometry = new THREE.RingGeometry(TABLE_R - 0.26, TABLE_R - 0.06, 48, 1, Math.PI / 2 - a1, Math.max(0.001, a1 - a0)); };
  lineArcs.forEach((a) => setArc(a.base, a.a0, a.a1));

  // 话筒：滑到发言的人面前
  const mic = new THREE.Group();
  const micHead = new THREE.Mesh(new THREE.SphereGeometry(0.07, 20, 14), new THREE.MeshStandardMaterial({ color: ink, roughness: 0.5 }));
  micHead.position.y = 0.26;
  const micStem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.05, 0.24, 12), new THREE.MeshStandardMaterial({ color: ink, roughness: 0.6 }));
  micStem.position.y = 0.12;
  micHead.castShadow = micStem.castShadow = true;
  mic.add(micHead, micStem);
  mic.position.set(0, TABLE_H + 0.04, 0);
  scene.add(mic);
  const micTo = new THREE.Vector3(0, TABLE_H + 0.04, 0);

  // —— 每组一个座位：凳子、组长、身后的组员、脚下一圈光、名字牌（按钮） ——
  const stoolGeo = new THREE.CylinderGeometry(0.3, 0.34, STOOL_H, 28), stoolMat = new THREE.MeshStandardMaterial({ color: paper, roughness: 0.85 });
  const seats = order.map((g) => {
    const phi = angles.get(g.id), pos = at(phi, R), color = token(`--c-${g.color}`);
    const stool = new THREE.Mesh(stoolGeo, stoolMat);
    stool.position.set(pos.x, STOOL_H / 2, pos.z); stool.castShadow = stool.receiveShadow = true;
    scene.add(stool);
    const glow = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.56, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false }));
    glow.rotation.x = -Math.PI / 2; glow.position.set(pos.x, 0.01, pos.z);
    scene.add(glow);
    // 面朝桌心，再往你这边偏一点，脸都看得见
    const yaw = Math.atan2(-pos.x, -pos.z) * 0.45;
    const L = lead(g);
    const mkFig = (p, k) => {
      const f = new Figure({ shape: p.look[0], color: token(`--c-${p.look[1]}`).getHex(), lead: p.lead, status: 'working', eyeStyle: 'pill' });
      f.body.material.emissive.copy(token(`--c-${p.look[1]}`)); f.body.material.emissiveIntensity = 0.1;
      f.scaleK = FIG * (p.lead ? 1.16 : MEMBER);
      scene.add(f.root);
      stage.pickable(f.body, g.id);
      return f;
    };
    const boss = mkFig(L);
    const members = g.people.filter((p) => !p.lead).slice(0, 3).map((p, k, all) => {
      const f = mkFig(p);
      const spread = (k - (all.length - 1) / 2) * 0.36;
      f.spot = at(phi + spread / (R + 0.75), R + 0.75);
      f.badge.visible = false;
      return f;
    });
    const el = document.createElement('button');
    el.className = 'seat'; el.dataset.id = g.id;
    el.style.setProperty('--g', `var(--c-${g.color})`);
    const label = new stage.CSS2DObject(el);
    label.position.copy(at(phi, R + 0.05)).add(new THREE.Vector3(0, -0.02, 0.3));
    label.center.set(0.5, 0);
    scene.add(label);
    return { g, phi, pos, yaw, color, boss, members, glow, el, label, rise: 0, speaking: false };
  });

  function sync(s) {
    const g = s.g, st = stateOf(g), c = current(g), { done, total } = counts(g);
    for (const f of [s.boss, ...s.members]) f.setStatus(STATUS[st]);
    s.boss.badge.visible = st === 'need' || st === 'stuck';
    // 做这一项的组员是醒着的，其他组员在旁边歇着
    s.members.forEach((f, k) => { const p = g.people.filter((x) => !x.lead)[k]; if (st === 'moving' && c && !c.who.includes(p.name)) f.setStatus('idle'); f.badge.visible = false; });
    s.el.dataset.state = st;
    s.el.classList.toggle('speaking', s.speaking);
    s.el.setAttribute('aria-label', `请 ${g.floor} ${g.name} 发言：${{ need: '在等你', stuck: '停了', moving: '在动', done: '做完了' }[st]}，总计划 ${total} 项做完 ${done} 项${c ? `，正在做 ${c.t}` : ''}`);
    s.el.innerHTML = `<small>${g.floor}</small><b>${esc(g.name)}</b>`;
  }
  function syncLines() {
    for (const a of lineArcs) {
      const ls = lineStats(groups, a.l.id);
      a.target = ls.p;
      a.el.innerHTML = `${a.l.name} <b>${Math.round(ls.p * 100)}%</b>`;
    }
  }
  function syncAll() { seats.forEach(sync); syncLines(); }

  function setSpeaker(id) {
    for (const s of seats) {
      const was = s.speaking;
      s.speaking = s.g.id === id;
      if (s.speaking && !was) s.boss.hop({ height: 0.22 });
    }
    const s = seats.find((x) => x.speaking);
    micTo.copy(s ? at(s.phi, TABLE_R - 0.32, TABLE_H + 0.04) : new THREE.Vector3(0, TABLE_H + 0.04, 0));
    seats.forEach(sync);
  }

  // —— 每帧：发言的人站高一点、脚下的光一呼一吸、话筒滑过去、弧往目标长 ——
  stage.onFrame((dt, time) => {
    const k = 1 - Math.exp(-5 * dt);
    for (const s of seats) {
      s.rise += ((s.speaking ? 1 : 0) - s.rise) * k;
      const f = s.boss;
      if (!f.placed) { f.placeAt(s.pos.x, s.pos.z, s.yaw); f.placed = true; }
      f.root.position.set(s.pos.x, STOOL_H + s.rise * 0.22, s.pos.z);
      f.update(dt, stage.ctx);
      f.root.scale.setScalar(f.scaleK * (1 + s.rise * 0.14));
      for (const m of s.members) {
        if (!m.placed) { m.placeAt(m.spot.x, m.spot.z, s.yaw); m.placed = true; }
        m.root.position.set(m.spot.x, 0, m.spot.z);
        m.update(dt, stage.ctx);
        m.root.scale.setScalar(m.scaleK);
      }
      s.glow.material.opacity = s.rise * (0.55 + Math.sin(time * 3.2) * 0.25);
    }
    mic.position.lerp(micTo, 1 - Math.exp(-3 * dt));
    for (const a of lineArcs) {
      a.p += (a.target - a.p) * (1 - Math.exp(-2.5 * dt));
      if (Math.abs(a.p - (a.drawn ?? -1)) > 0.002) { a.drawn = a.p; setArc(a.fill, a.a0, a.a0 + (a.a1 - a.a0) * a.p); }
    }
  });

  // 取景用的点：所有人（连头顶）、桌子、名字牌
  function points() {
    const pts = [];
    for (const s of seats) {
      pts.push(at(s.phi, R + 1.05, 0), at(s.phi, R + 1.05, 1.05), at(s.phi, R, 1.25), s.label.position.clone());
    }
    pts.push(new THREE.Vector3(-TABLE_R, TABLE_H, TABLE_R), new THREE.Vector3(TABLE_R, TABLE_H, TABLE_R));
    return pts;
  }

  syncAll();
  return { seats, sync: (g) => sync(seats.find((s) => s.g === g)), syncAll, setSpeaker, points, lineLabels: lineArcs.map((a) => a.el) };
}

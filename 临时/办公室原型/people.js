// 小人：外形区分 AI 种类，脚下光圈表示状态，可以沿一串点走路
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/RoundedBoxGeometry.js';
import { CSS2DObject } from 'three/addons/CSS2DRenderer.js';
import { AI_TYPES, STATUS } from './data.js';

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...extra });

export function makeFigure(agent, { label = true, me = false } = {}) {
  const g = new THREE.Group();
  const type = AI_TYPES[agent.type] || { color: 0x6b7280, head: 'ball' };
  const bodyColor = me ? 0x2b2f38 : type.color;

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.5, 6, 16), mat(bodyColor));
  body.position.y = 0.62;
  body.castShadow = true;
  g.add(body);

  let head;
  if (me || type.head === 'ball') head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 16), mat(me ? 0xf1d6bf : 0xffffff));
  else if (type.head === 'cube') head = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.5, 0.5, 4, 0.1), mat(0xffffff));
  else head = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.24, 6, 16), mat(0xffffff));
  head.position.y = 1.38;
  head.castShadow = true;
  g.add(head);

  // 眼睛朝 +z，整个小人转身时一起转
  for (const x of [-0.1, 0.1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), mat(0x1d1f24));
    eye.position.set(x, 1.42, 0.27);
    g.add(eye);
  }
  // 头顶小配件：同种 AI 的不同窗口靠配件颜色区分（原型里随名字变）
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.18, 10), mat(type.color));
  hat.position.y = 1.75;
  g.add(hat);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), mat(hashColor(agent.name || 'me')));
  knob.position.y = 1.88;
  g.add(knob);

  const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.56, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  g.add(ring);

  g.userData = { agentId: agent.id, body, head, ring, path: [], speed: 2.4, t: Math.random() * 10, onArrive: null };

  if (label) {
    const el = document.createElement('div');
    el.className = 'tag3d';
    const tag = new CSS2DObject(el);
    tag.position.set(0, 2.25, 0);
    g.add(tag);
    g.userData.tagEl = el;
  }
  setFigureStatus(g, agent);
  return g;
}

export function setFigureStatus(fig, agent, note) {
  const st = STATUS[agent.status] || STATUS.idle;
  fig.userData.ring.material.color.set(st.color);
  fig.userData.status = agent.status;
  const el = fig.userData.tagEl;
  if (!el) return;
  const lead = agent.lead ? '<em>主管</em>' : '';
  const line = note ?? agent.task;
  el.innerHTML = `<b>${lead}${agent.name}</b>${line ? `<span>${line}</span>` : ''}`;
  el.dataset.status = agent.status;
}

export function walk(fig, points, onArrive) {
  fig.userData.path = points.map((p) => new THREE.Vector3(p[0], 0, p[1]));
  fig.userData.onArrive = onArrive || null;
}

// 每帧调用：走路、上下晃、按状态做小动作
export function tickFigure(fig, dt) {
  const u = fig.userData;
  u.t += dt;
  const target = u.path[0];
  if (target) {
    const pos = fig.position;
    const dir = new THREE.Vector3(target.x - pos.x, 0, target.z - pos.z);
    const dist = dir.length();
    const step = u.speed * dt;
    if (dist <= step) {
      pos.set(target.x, 0, target.z);
      u.path.shift();
      if (!u.path.length && u.onArrive) { const cb = u.onArrive; u.onArrive = null; cb(); }
    } else {
      dir.normalize();
      pos.addScaledVector(dir, step);
      fig.rotation.y = Math.atan2(dir.x, dir.z);
    }
    u.body.position.y = 0.62 + Math.abs(Math.sin(u.t * 12)) * 0.08;
    return;
  }
  if (u.faceY !== undefined) fig.rotation.y += (u.faceY - fig.rotation.y) * Math.min(1, dt * 6);
  if (u.status === 'working') u.head.rotation.y = Math.sin(u.t * 2.2) * 0.25;
  else if (u.status === 'waiting') u.body.position.y = 0.62 + Math.abs(Math.sin(u.t * 3)) * 0.05;
  else if (u.status === 'error') u.head.rotation.z = Math.sin(u.t * 9) * 0.08;
  else u.head.rotation.set(0, 0, 0);
}

function hashColor(s) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.codePointAt(0)) >>> 0;
  return new THREE.Color().setHSL((h % 360) / 360, 0.65, 0.55).getHex();
}

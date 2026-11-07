// 3D 办公楼：当前楼层显示室内，下面的楼层只显示外立面，上面的楼层不画
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { THEMES } from './themes.js';

const W = 16, D = 10, FH = 3.4, SLAB = 0.5;
const SEATS = [];
for (const deskZ of [-2.4, 1.0]) for (const x of [-5.6, -3.3, -1.0, 1.3]) SEATS.push({ x, z: deskZ + 1.05, deskZ });

export function createScene(container, { onPick }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);
  const labels = new CSS2DRenderer();
  labels.domElement.className = 'scene-labels';
  container.appendChild(labels.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 300);
  camera.position.set(24, 20, 24);
  const controls = new OrbitControls(camera, labels.domElement);
  Object.assign(controls, { enablePan: false, enableDamping: true, minZoom: 0.6, maxZoom: 2.6, minPolarAngle: 0.55, maxPolarAngle: 1.15 });

  const hemi = new THREE.HemisphereLight();
  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 80 });
  sun.shadow.bias = -0.0005;
  scene.add(hemi, sun, sun.target);

  const world = new THREE.Group();
  scene.add(world);
  let t = THEMES.day;
  let floorIndex = 0;
  let rigs = new Map();
  let selectedId = null;
  let hoverId = null;

  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    renderer.setSize(w, h);
    labels.setSize(w, h);
    const aspect = w / h;
    const half = Math.max(9.5, 14.5 / aspect);
    Object.assign(camera, { left: -half * aspect, right: half * aspect, top: half, bottom: -half });
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(container);

  const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...extra });
  function box(w, h, d, color, x, y, z, extra) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof color === 'number' ? mat(color, extra) : color);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    world.add(m);
    return m;
  }
  function cyl(rt, rb, h, color, x, y, z) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 24), mat(color));
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    world.add(m);
    return m;
  }

  function facade(i) {
    const y = i * FH;
    box(W, FH - 0.15, D, t.facade, 0, y + (FH - 0.15) / 2, 0);
    const bandMat = mat(t.band, { emissive: t.bandEmissive, emissiveIntensity: t.glow ? 0.35 : 0 });
    box(W - 0.6, 1.25, 0.05, bandMat, 0, y + FH * 0.52, D / 2 + 0.03);
    box(0.05, 1.25, D - 0.6, bandMat, W / 2 + 0.03, y + FH * 0.52, 0);
    for (let x = -W / 2 + 1.1; x < W / 2 - 0.5; x += 1.6) box(0.08, 1.25, 0.07, t.mullion, x, y + FH * 0.52, D / 2 + 0.05);
    for (let z = -D / 2 + 1.1; z < D / 2 - 0.5; z += 1.6) box(0.07, 1.25, 0.08, t.mullion, W / 2 + 0.05, y + FH * 0.52, z);
  }

  function plant(x, y, z, s = 1) {
    cyl(0.32 * s, 0.26 * s, 0.6 * s, t.pot, x, y + 0.3 * s, z);
    const leaf = mat(t.plant, { roughness: 0.8 });
    for (const [dx, dy, dz, r] of [[0, 1.05, 0, 0.42], [0.22, 1.35, 0.1, 0.32], [-0.2, 1.3, -0.12, 0.3], [0.05, 1.6, -0.05, 0.26]]) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r * s, 16, 12), leaf);
      m.position.set(x + dx * s, y + dy * s, z + dz * s);
      m.castShadow = true;
      world.add(m);
    }
  }

  function interior(y0) {
    box(W + 0.3, SLAB, D + 0.3, t.slab, 0, y0 + SLAB / 2, 0);
    const fy = y0 + SLAB;
    box(W, 0.02, D, t.floor, 0, fy + 0.01, 0);
    box(W, 2.8, 0.2, t.wall, 0, fy + 1.4, -D / 2 + 0.1);
    box(1.0, 0.65, 0.04, mat(t.screen, { emissive: t.glow ? 0x1f8f86 : 0x000000, emissiveIntensity: 0.6 }), 1.5, fy + 1.9, -D / 2 + 0.22);
    box(2.4, 1.1, 0.04, t.facade === 0x1b2230 ? 0x263042 : 0xffffff, -3.6, fy + 1.6, -D / 2 + 0.22);
    // 左侧落地窗
    const glass = new THREE.MeshPhysicalMaterial({ color: t.glass, transparent: true, opacity: t.glassOpacity, roughness: 0.1 });
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.8, D), glass);
    pane.position.set(-W / 2 + 0.05, fy + 1.4, 0);
    world.add(pane);
    for (let z = -D / 2; z <= D / 2 + 0.01; z += D / 6) box(0.1, 2.8, 0.1, t.frame, -W / 2 + 0.05, fy + 1.4, z);
    box(0.12, 0.1, D, t.frame, -W / 2 + 0.05, fy + 2.8, 0);
    // 办公桌
    for (const deskZ of [-2.4, 1.0]) {
      box(8.4, 0.12, 1.3, t.desk, -2.15, fy + 0.95, deskZ);
      for (const lx of [-6.1, 1.8]) for (const lz of [-0.5, 0.5]) box(0.07, 0.9, 0.07, t.leg, lx, fy + 0.45, deskZ + lz);
    }
    for (const s of SEATS) {
      cyl(0.32, 0.3, 0.45, t.chair, s.x, fy + 0.225, s.z);
      box(0.55, 0.04, 0.38, t.laptop, s.x, fy + 1.03, s.deskZ + 0.3);
      const lid = box(0.55, 0.36, 0.03, t.laptop, s.x, fy + 1.2, s.deskZ + 0.1);
      lid.rotation.x = -0.25;
    }
    // 休息角
    box(2.6, 0.5, 0.9, t.sofa, 4.8, fy + 0.25, 3.6);
    box(2.6, 0.5, 0.25, t.sofa, 4.8, fy + 0.6, 4.0);
    for (const [x, z] of [[3.6, 1.6], [6.2, 1.8]]) { box(0.8, 0.45, 0.8, t.armchair, x, fy + 0.225, z); box(0.8, 0.45, 0.18, t.armchair, x, fy + 0.6, z - 0.33); }
    cyl(0.55, 0.55, 0.06, t.desk, 4.9, fy + 0.42, 2.4);
    cyl(0.06, 0.06, 0.4, t.leg, 4.9, fy + 0.2, 2.4);
    plant(-6.9, fy, 3.9, 1.1);
    plant(7.0, fy, -3.9, 1.2);
    plant(2.9, fy, -4.0, 0.9);
  }

  function starGeometry() {
    const pts = [];
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + Math.PI / 2;
      const r = i % 2 === 0 ? 0.6 : 0.28;
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const s = new THREE.Shape();
    const m0 = mid(pts[7], pts[0]);
    s.moveTo(m0[0], m0[1]);
    pts.forEach((p, i) => { const m = mid(p, pts[(i + 1) % 8]); s.quadraticCurveTo(p[0], p[1], m[0], m[1]); });
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.34, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.08, bevelSegments: 5, curveSegments: 16 });
    g.center();
    return g;
  }

  function label(className, text) {
    const div = document.createElement('div');
    div.className = className;
    div.textContent = text;
    return new CSS2DObject(div);
  }

  function makeAgent(agent, seat, fy) {
    const color = agent.status === 'closed' ? t.status.closed : t.agent[agent.type];
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.3,
      emissive: color, emissiveIntensity: t.glow * 0.5,
      transparent: agent.status === 'closed', opacity: agent.status === 'closed' ? 0.4 : 1,
    });
    let geo, front;
    if (agent.type === 'codex') { geo = new RoundedBoxGeometry(0.9, 0.9, 0.9, 5, 0.24); front = 0.46; }
    else if (agent.type === 'opencode') { geo = new THREE.CapsuleGeometry(0.36, 0.42, 8, 20); front = 0.36; }
    else { geo = starGeometry(); front = 0.3; }
    const group = new THREE.Group();
    const body = new THREE.Mesh(geo, bodyMat);
    body.castShadow = true;
    body.userData.id = agent.id;
    group.add(body);
    const eyeMat = mat(t.eye, { roughness: 0.2 });
    const eyes = [-0.15, 0.15].map((x) => {
      const e = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.1, 4, 8), eyeMat);
      e.position.set(x, 0.08, front);
      body.add(e);
      return e;
    });
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), mat(t.status[agent.status], { emissive: t.status[agent.status], emissiveIntensity: 0.7 }));
    orb.position.set(0, 0.78, 0);
    group.add(orb);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.04, 8, 48), mat(t.ring, { emissive: t.ring, emissiveIntensity: 0.6 }));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(seat.x, fy + 0.03, seat.z);
    ring.visible = false;
    world.add(ring);
    const tag = label('tag', agent.name);
    tag.position.set(0, 1.15, 0);
    group.add(tag);
    const bubble = label('bubble', '');
    bubble.position.set(0.45, 0.95, 0);
    group.add(bubble);
    const baseY = fy + 0.45 + 0.5;
    group.position.set(seat.x, baseY, seat.z);
    group.rotation.y = Math.PI / 4;
    world.add(group);
    return { agent, group, body, eyes, orb, ring, tag, bubble, baseY, phase: Math.random() * 6 };
  }

  function clear() {
    for (const r of rigs.values()) { r.tag.element.remove(); r.bubble.element.remove(); }
    world.traverse((o) => { o.geometry?.dispose(); });
    world.clear();
    rigs = new Map();
  }

  function build(floors, floorId, agents, themeName) {
    t = THEMES[themeName];
    clear();
    scene.background = new THREE.Color(t.bg);
    hemi.color.set(t.hemi[0]); hemi.groundColor.set(t.hemi[1]); hemi.intensity = t.hemi[2];
    sun.color.set(t.sun[0]); sun.intensity = t.sun[1];
    floorIndex = Math.max(0, floors.findIndex((f) => f.id === floorId));
    for (let i = 0; i < floorIndex; i++) facade(i);
    const y0 = floorIndex * FH;
    interior(y0);
    const fy = y0 + SLAB;
    agents.filter((a) => a.floor === floorId).slice(0, SEATS.length).forEach((a, i) => rigs.set(a.id, makeAgent(a, SEATS[i], fy)));
    const target = new THREE.Vector3(0, y0 * 0.55 + 1.2, 0);
    controls.target.copy(target);
    sun.position.set(target.x - 12, target.y + 22, target.z + 9);
    sun.target.position.copy(target);
    refresh();
  }

  function refresh() {
    for (const r of rigs.values()) {
      const s = r.agent.status;
      const c = t.status[s];
      r.orb.material.color.set(c);
      r.orb.material.emissive.set(c);
      const text = s === 'waiting' ? '等你' : s === 'error' ? '出错' : '';
      r.bubble.element.textContent = text;
      r.bubble.element.className = `bubble bubble-${s}`;
      r.bubble.visible = !!text;
      r.tag.visible = r.agent.id === selectedId || r.agent.id === hoverId;
      r.ring.visible = r.agent.id === selectedId;
    }
  }

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  function pick(ev) {
    const rect = labels.domElement.getBoundingClientRect();
    pointer.set(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects([...rigs.values()].map((r) => r.body), false)[0];
    return hit ? hit.object.userData.id : null;
  }
  let down = null;
  labels.domElement.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  labels.domElement.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    const id = pick(e);
    if (id) onPick(id);
  });
  labels.domElement.addEventListener('pointermove', (e) => {
    const id = pick(e);
    if (id !== hoverId) { hoverId = id; labels.domElement.style.cursor = id ? 'pointer' : ''; refresh(); }
  });

  const clock = new THREE.Clock();
  function animate() {
    const time = clock.getElapsedTime();
    for (const r of rigs.values()) {
      const s = r.agent.status, p = r.phase;
      let y = r.baseY, x = 0, scale = 1, eyeY = 1;
      if (s === 'working') { y += Math.abs(Math.sin(time * 4 + p)) * 0.14; }
      else if (s === 'waiting') { y += Math.sin(time * 2 + p) * 0.06; r.orb.scale.setScalar(1 + Math.abs(Math.sin(time * 3)) * 0.6); }
      else if (s === 'error') { x = Math.sin(time * 40) * 0.03 * (Math.sin(time * 2 + p) > 0.3 ? 1 : 0); }
      else if (s === 'idle') { scale = 1 + Math.sin(time * 1.6 + p) * 0.025; eyeY = 0.3; }
      else if (s === 'closed') { eyeY = 0.15; }
      if (s !== 'waiting') r.orb.scale.setScalar(1);
      r.group.position.y = y;
      r.body.position.x = x;
      r.body.scale.setScalar(scale);
      for (const e of r.eyes) e.scale.y = eyeY;
    }
    controls.update();
    renderer.render(scene, camera);
    labels.render(scene, camera);
    requestAnimationFrame(animate);
  }
  resize();
  animate();

  return {
    build,
    refresh,
    select(id) { selectedId = id; refresh(); },
    zoom(f) { camera.zoom = Math.min(controls.maxZoom, Math.max(controls.minZoom, camera.zoom * f)); camera.updateProjectionMatrix(); },
  };
}

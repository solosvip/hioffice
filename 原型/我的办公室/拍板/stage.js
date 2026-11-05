// 一块空的舞台：没有家具，只有地上的影子。放小人、让他们跳着走、缩放、从天上落下来；点小人、眼睛跟着鼠标。
import * as THREE from 'three';
import { CSS2DRenderer } from 'three/addons/CSS2DRenderer.js';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { Figure, PALETTE } from '../../办公楼/figure.js';

const ease = { out: (k) => 1 - (1 - k) ** 3, inOut: (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2), in: (k) => k * k, linear: (k) => k };

export function setupStage(host, { fov = 30, eye = [0, 3.2, 9], look = [0, 0.6, 0], fog = null } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.86;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);
  const labels = new CSS2DRenderer();
  labels.domElement.style.cssText = 'position:absolute;inset:0;pointer-events:none';
  host.appendChild(labels.domElement);

  const scene = new THREE.Scene();
  // 环境反射光：小人表面亮亮的、有光泽，主要靠它（楼层页同一套）；少了它颜色又深又闷
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.3;
  if (fog) scene.fog = new THREE.Fog(fog[0], fog[1], fog[2]);
  const hemi = new THREE.HemisphereLight(0xffffff, 0xd9cfbf, 0.72);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.2);
  sun.position.set(-4, 9, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 30 });
  sun.shadow.radius = 6;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xf3f6ff, 0.42); // 镜头这边的补光
  fill.position.set(8, 9, 14);
  scene.add(fill);
  // 光照的几样数：env 环境反射、hemi 天光、sun 主光、fill 补光、exp 曝光、emi 小人自己发一点本色的光
  const light = { env: 0.3, hemi: 0.72, sun: 2.2, fill: 0.42, exp: 0.86, emi: 0.1 }; // 2026-11-05 用户在「调一调」里挑的：楼层页那套光
  function setLight(p) {
    Object.assign(light, p);
    scene.environmentIntensity = light.env; hemi.intensity = light.hemi; sun.intensity = light.sun;
    fill.intensity = light.fill; renderer.toneMappingExposure = light.exp;
    for (const f of figs) f.body.material.emissiveIntensity = light.emi;
  }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 100);
  camera.position.set(...eye);
  const target = new THREE.Vector3(...look);
  camera.lookAt(target);
  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setSize(w, h, false);
    renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
    labels.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(host);
  resize();

  // —— 小人 ——
  const figs = new Set();
  // tag：挂在脚下、朝镜头那一侧的名字牌（HTML 元素）
  function make({ look: [shape, color], lead = false, tag = null }) {
    const f = new Figure({ shape, color: PALETTE[color].hex, lead, status: 'waiting', eyeStyle: 'pill', label: tag });
    f.body.material.emissive.set(PALETTE[color].hex);
    f.body.material.emissiveIntensity = light.emi;
    f.badge.visible = false; // 都是在等你，头顶不用再挂牌子
    f.badgeEl.hidden = true;
    if (f.labelObj) f.labelObj.center.set(0.5, -0.15);
    f.size = 1;
    scene.add(f.root);
    figs.add(f);
    return f;
  }
  function remove(f) {
    scene.remove(f.root);
    f.labelObj?.element.remove();
    f.badgeEl.remove();
    f.body.material.dispose();
    figs.delete(f);
  }

  // 跳着走到某处：每跳一步不超过 step，先转身再跳
  // 正在半空的那一跳落地时会取走 path 的第一个点，所以从那一跳的落点算起，并留一个占位
  function walkTo(f, x, z, { step = 0.48, face = 0 } = {}) {
    const from = f.jump?.to ?? f.root.position, d = Math.hypot(x - from.x, z - from.z);
    f.baseYaw = face;
    f.home.set(x, 0, z);
    const pts = f.jump?.to ? [f.jump.to.clone()] : [];
    if (d < 0.02) { f.path = pts.length ? pts : null; return; }
    const n = Math.max(1, Math.ceil(d / step));
    for (let i = 1; i <= n; i++) pts.push(new THREE.Vector3(from.x + ((x - from.x) * i) / n, 0, from.z + ((z - from.z) * i) / n));
    f.path = pts;
  }
  // 沿一串途经点跳着走（转圈用）：每段按 step 切成一跳一跳
  // hops：最多跳几下（路长的人步子迈大一点，和大家差不多同时到）
  function walkVia(f, via, { step = 0.9, face = 0, hops = Infinity } = {}) {
    let from = (f.jump?.to ?? f.root.position).clone();
    let len = 0, a = from;
    for (const to of via) { len += Math.hypot(to.x - a.x, to.z - a.z); a = to; }
    step = Math.max(step, len / hops);
    const pts = f.jump?.to ? [f.jump.to.clone()] : [];
    for (const to of via) {
      const d = Math.hypot(to.x - from.x, to.z - from.z), n = Math.max(1, Math.ceil(d / step));
      if (d > 0.02) for (let i = 1; i <= n; i++) pts.push(from.clone().lerp(to, i / n).setY(0));
      from = to;
    }
    f.baseYaw = face;
    f.home.copy(from).setY(0);
    f.path = pts.length ? pts : null;
  }
  // 直接滑过去（不跳），用在转盘这类整体移动上
  const tweens = new Set();
  function tween(ms, fn, kind = 'inOut') {
    return new Promise((done) => tweens.add({ t: 0, ms, fn, e: ease[kind], done }));
  }
  function grow(f, to, ms = 380) {
    const from = f.size;
    return tween(ms, (k) => { f.size = from + (to - from) * k; }, 'out');
  }
  // 从天上落下来，落地压扁一下
  function drop(f, x, z, h = 4) {
    f.root.position.set(x, h, z);
    f.home.set(x, 0, z);
    return tween(560, (k) => { f.root.position.y = h * (1 - k); }, 'in').then(() => { f.sqV -= 3.4; f.wobV += 1.2; });
  }

  // —— 鼠标：眼睛跟着走；点到哪个小人 ——
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let pointer = null;
  const toNdc = (e) => { const r = renderer.domElement.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); };
  addEventListener('pointermove', (e) => { toNdc(e); ray.setFromCamera(ndc, camera); pointer = ray.ray.clone(); hoverAt(); });
  let hovered = null;
  function hit() {
    const hits = ray.intersectObjects([...figs].map((f) => f.body), false);
    return hits.length ? [...figs].find((f) => f.body === hits[0].object) : null;
  }
  function hoverAt() {
    const f = hit();
    if (f !== hovered) { hovered = f; host.style.cursor = f ? 'pointer' : ''; onHover?.(f); }
  }
  let onPick = null, onHover = null;
  renderer.domElement.addEventListener('click', (e) => { toNdc(e); ray.setFromCamera(ndc, camera); const f = hit(); if (f) onPick?.(f); });
  // 屏幕上某个点落在地面的哪里（把搁置的人放到屏幕角落用）
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), tmp = new THREE.Vector3();
  function groundAt(px, py) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((px - r.left) / r.width) * 2 - 1, -((py - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.ray.intersectPlane(plane, tmp)?.clone() ?? new THREE.Vector3();
  }

  // 小人身体中心在屏幕上的位置（测试脚本拿来真点）
  const _s = new THREE.Vector3();
  function screenOf(f) {
    f.body.getWorldPosition(_s);
    _s.y += 0.25 * f.root.scale.y;
    _s.project(camera);
    const r = renderer.domElement.getBoundingClientRect();
    return { x: r.left + ((_s.x + 1) / 2) * r.width, y: r.top + ((1 - _s.y) / 2) * r.height };
  }

  const hooks = new Set();
  let last = performance.now();
  const ctx = { camera, pointerRay: null };
  function loop(t) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    for (const tw of tweens) {
      tw.t += dt * 1000;
      const k = Math.min(1, tw.t / tw.ms);
      tw.fn(tw.e(k));
      if (k >= 1) { tweens.delete(tw); tw.done(); }
    }
    ctx.pointerRay = pointer;
    for (const h of hooks) h(dt, t / 1000);
    for (const f of figs) {
      f.update(dt, ctx);
      f.root.scale.setScalar((f.lead ? 1.16 : 1) * f.size);
    }
    renderer.render(scene, camera);
    labels.render(scene, camera);
  }
  requestAnimationFrame(loop);

  return {
    THREE, scene, camera, renderer, target, setLight, make, remove, walkTo, walkVia, drop, grow, tween, groundAt, screenOf,
    onFrame: (fn) => hooks.add(fn),
    set onPick(fn) { onPick = fn; }, set onHover(fn) { onHover = fn; },
    get figures() { return [...figs]; },
  };
}

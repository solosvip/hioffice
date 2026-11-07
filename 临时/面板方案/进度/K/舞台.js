// 3D 舞台（从方案 D 拷来，加了每帧回调 onFrame）：灯、地上的影子、镜头取景、小人、鼠标点中谁。只认分给它的这一块 host 多大。
// 取景时左边留出 padLeft 像素给各条路的名字牌（名字牌是网页元素，不跟着画面缩放）
import * as THREE from 'three';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/CSS2DRenderer.js';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { Figure, PALETTE } from '../../../../原型/办公楼/figure.js';

const ease = (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);

export function setupStage(host, { eye = [0, 7.2, 6.4] } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.86;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
  host.appendChild(renderer.domElement);
  const labels = new CSS2DRenderer();
  labels.domElement.className = 'labels';
  host.appendChild(labels.domElement);

  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.3;
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9cfbf, 0.72));
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.2);
  sun.position.set(-5, 10, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 40 });
  sun.shadow.radius = 5;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xf3f6ff, 0.42);
  fill.position.set(8, 9, 14);
  scene.add(fill);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.08 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const camera = new THREE.PerspectiveCamera(20, 1, 0.1, 300);
  const viewDir = new THREE.Vector3(...eye).normalize();
  const look = new THREE.Vector3();
  let framing = null, glide = null, pxPerUnit = 50;
  const _p = new THREE.Vector3(), _c = new THREE.Vector3();

  // 让 pts 这些点都落进右边那一截画面（左边 padLeft 像素留给名字牌）
  function frame(pts, { padLeft = 0, padRight = 0, margin = 0.06, smooth = false, eye = null } = {}) {
    if (eye) viewDir.set(...eye).normalize();
    framing = { pts, padLeft, padRight, margin };
    const from = smooth && { pos: camera.position.clone(), look: look.clone() };
    refit();
    if (from) { glide = { pos: camera.position.clone(), look: look.clone() }; camera.position.copy(from.pos); look.copy(from.look); camera.lookAt(look); }
  }
  function refit() {
    glide = null;
    const w = host.clientWidth, h = host.clientHeight;
    camera.clearViewOffset();
    if (!framing || !w || !h) return;
    const { pts, padLeft, padRight, margin } = framing;
    const vw = Math.max(40, w - padLeft - padRight);
    camera.aspect = vw / h;
    const box = new THREE.Box3().setFromPoints(pts);
    box.getCenter(_c);
    const fits = (d) => {
      camera.position.copy(_c).addScaledVector(viewDir, d);
      camera.lookAt(_c);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      return pts.every((p) => { _p.copy(p).project(camera); return Math.abs(_p.x) <= 1 - margin && Math.abs(_p.y) <= 1 - margin; });
    };
    let lo = 1, hi = 260;
    for (let i = 0; i < 30; i++) { const d = (lo + hi) / 2; if (fits(d)) hi = d; else lo = d; }
    fits(hi);
    look.copy(_c);
    // 一个单位在屏幕上多少像素（名字牌按它决定写几行）
    const a = _c.clone().project(camera), b = _c.clone().add(new THREE.Vector3(0, 0, 1)).project(camera);
    pxPerUnit = Math.abs(a.y - b.y) * h / 2;
    camera.setViewOffset(vw, h, -padLeft, 0, w, h);
    camera.updateProjectionMatrix();
  }
  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
    labels.setSize(w, h);
    refit();
    onResize?.(w, h);
  }
  let onResize = null;
  new ResizeObserver(resize).observe(host);

  // —— 小人 ——
  const figs = new Set();
  function make({ shape, color, lead = false, status = 'working', tag = null }) {
    const f = new Figure({ shape, color: PALETTE[color].hex, lead, status, eyeStyle: 'pill', label: tag });
    f.body.material.emissive.set(PALETTE[color].hex);
    f.body.material.emissiveIntensity = 0.1;
    if (f.labelObj) f.labelObj.center.set(0.5, -0.1);
    f.size = 0.4;
    scene.add(f.root);
    figs.add(f);
    return f;
  }
  // 跳着走过去，一跳不超过 step
  function walkTo(f, x, z, { step = 0.5 } = {}) {
    const from = f.jump?.to ?? f.root.position, d = Math.hypot(x - from.x, z - from.z);
    f.home.set(x, 0, z);
    const pts = f.jump?.to ? [f.jump.to.clone()] : [];
    if (d < 0.02) { f.path = pts.length ? pts : null; return; }
    const n = Math.max(1, Math.ceil(d / step));
    for (let i = 1; i <= n; i++) pts.push(new THREE.Vector3(from.x + ((x - from.x) * i) / n, 0, from.z + ((z - from.z) * i) / n));
    f.path = pts;
  }
  const tweens = new Set();
  const tween = (ms, fn) => new Promise((done) => tweens.add({ t: 0, ms, fn, done }));
  function label(el, x, y, z, cx = 0.5, cy = 0.5) {
    const o = new CSS2DObject(el);
    o.position.set(x, y, z);
    o.center.set(cx, cy);
    scene.add(o);
    return o;
  }

  // —— 鼠标：眼睛跟着走、点中了什么 ——
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let pointer = null, pickables = [], onPick = null, onHover = null, hovered = null;
  const toNdc = (e) => { const r = renderer.domElement.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); };
  const hit = () => ray.intersectObjects(pickables, false)[0]?.object ?? null;
  renderer.domElement.addEventListener('pointermove', (e) => {
    toNdc(e); pointer = ray.ray.clone();
    const o = hit();
    if (o !== hovered) { hovered = o; host.style.cursor = o ? 'pointer' : ''; onHover?.(o); }
  });
  renderer.domElement.addEventListener('pointerleave', () => { pointer = null; hovered = null; host.style.cursor = ''; onHover?.(null); });
  renderer.domElement.addEventListener('click', (e) => { toNdc(e); onPick?.(hit()); });
  const _s = new THREE.Vector3();
  function screenOf(v) {
    _s.copy(v).project(camera);
    const r = renderer.domElement.getBoundingClientRect();
    return { x: r.left + ((_s.x + 1) / 2) * r.width, y: r.top + ((1 - _s.y) / 2) * r.height };
  }

  const ctx = { camera, pointerRay: null };
  const hooks = new Set();
  let last = performance.now();
  function loop(t) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    for (const tw of tweens) {
      tw.t += dt * 1000;
      const k = Math.min(1, tw.t / tw.ms);
      tw.fn(ease(k));
      if (k >= 1) { tweens.delete(tw); tw.done(); }
    }
    if (glide) {
      const k = 1 - Math.exp(-4.5 * dt);
      camera.position.lerp(glide.pos, k); look.lerp(glide.look, k); camera.lookAt(look);
      if (camera.position.distanceTo(glide.pos) < 0.002) glide = null;
    }
    ctx.pointerRay = pointer;
    for (const h of hooks) h(dt, t / 1000);
    for (const f of figs) { f.update(dt, ctx); f.root.scale.setScalar((f.lead ? 1.16 : 1) * f.size); }
    renderer.render(scene, camera);
    labels.render(scene, camera);
  }
  requestAnimationFrame(loop);
  resize();

  return {
    THREE, scene, camera, make, walkTo, tween, label, frame, screenOf,
    get pxPerUnit() { return pxPerUnit; },
    set pickables(list) { pickables = list; },
    onFrame: (fn) => hooks.add(fn),
    set onPick(fn) { onPick = fn; }, set onHover(fn) { onHover = fn; }, set onResize(fn) { onResize = fn; },
    get figures() { return [...figs]; },
  };
}

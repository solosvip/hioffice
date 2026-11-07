// 3D 画面：灯光（和楼层页同一套）、镜头取景、每帧更新、点到哪个东西。只管画，不认识「组」和「总计划」。
// 对外：setupScene(host) → { THREE, CSS2DObject, scene, camera, frame(pts, opts), onFrame(fn), pickable(obj, id), onPick, onHover, token(name), ctx }
import * as THREE from 'three';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/CSS2DRenderer.js';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';

// 颜色只从样式令牌里取（base.css、shell.css），3D 里不另写颜色
const css = getComputedStyle(document.documentElement);
export const token = (name) => new THREE.Color(css.getPropertyValue(name).trim());

export function setupScene(host) {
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
  sun.position.set(-6, 12, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 40 });
  sun.shadow.radius = 5;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xf3f6ff, 0.42);
  fill.position.set(8, 9, 14);
  scene.add(fill);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.09 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const camera = new THREE.PerspectiveCamera(20, 1, 0.1, 300);
  const target = new THREE.Vector3();

  // 取景：pts 这些点都落进画面。elev 俯视角、azim 往左转多少；margin 四周留白（bottom 多留给脚下的名字牌）
  let framing = null, glide = null;
  const _p = new THREE.Vector3(), _c = new THREE.Vector3(), dir = new THREE.Vector3();
  function frame(pts, opts = {}) {
    framing = { pts, elev: 0.42, azim: -0.42, margin: 0.06, bottom: 0.16, ...opts };
    const from = opts.smooth && { pos: camera.position.clone(), look: target.clone() };
    fit();
    if (from) { glide = { pos: camera.position.clone(), look: target.clone() }; camera.position.copy(from.pos); target.copy(from.look); camera.lookAt(target); }
  }
  function fit() {
    glide = null;
    const w = host.clientWidth, h = host.clientHeight;
    camera.aspect = w / h || 1;
    camera.updateProjectionMatrix();
    if (!framing || !w || !h) return;
    const { pts, elev, azim, margin, bottom } = framing;
    dir.set(Math.sin(azim) * Math.cos(elev), Math.sin(elev), Math.cos(azim) * Math.cos(elev));
    new THREE.Box3().setFromPoints(pts).getCenter(_c);
    const fits = (d) => {
      camera.position.copy(_c).addScaledVector(dir, d);
      camera.lookAt(_c);
      camera.updateMatrixWorld();
      return pts.every((p) => { _p.copy(p).project(camera); return Math.abs(_p.x) <= 1 - margin && _p.y <= 1 - margin && _p.y >= -1 + bottom; });
    };
    let lo = 1, hi = 250;
    for (let i = 0; i < 28; i++) { const d = (lo + hi) / 2; if (fits(d)) hi = d; else lo = d; }
    fits(hi);
    // 上下留白不一样：把画面中心往上挪一点，让东西在上下两条边之间居中
    let top = -1, bot = 1;
    for (const p of pts) { _p.copy(p).project(camera); top = Math.max(top, _p.y); bot = Math.min(bot, _p.y); }
    const shift = ((top + bot) / 2 - (1 - margin + (-1 + bottom)) / 2);
    camera.setViewOffset(w, h, 0, -(shift * h) / 2, w, h);
    camera.updateProjectionMatrix();
    target.copy(_c);
  }
  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    labels.setSize(w, h);
    fit();
  }
  new ResizeObserver(resize).observe(host);

  // 点和悬停：pickable(物体, id) 登记能点的东西
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hits = [];
  let onPick = null, onHover = null, hovered = null, pointer = null;
  const toNdc = (e) => { const r = renderer.domElement.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); };
  const shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  const hitId = () => { const h = ray.intersectObjects(hits, true).find((x) => shown(x.object)); let o = h?.object; while (o && o.userData.pick === undefined) o = o.parent; return o?.userData.pick ?? null; };
  host.addEventListener('pointermove', (e) => {
    toNdc(e); pointer = ray.ray.clone();
    const id = hitId();
    if (id !== hovered) { hovered = id; host.style.cursor = id ? 'pointer' : ''; onHover?.(id); }
  });
  host.addEventListener('pointerleave', () => { pointer = null; if (hovered) { hovered = null; onHover?.(null); } });
  renderer.domElement.addEventListener('click', (e) => { toNdc(e); const id = hitId(); if (id) onPick?.(id); });

  const hooks = new Set(), ctx = { camera, pointerRay: null };
  let last = performance.now();
  function loop(t) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    ctx.pointerRay = pointer;
    for (const fn of hooks) fn(dt, t / 1000);
    if (glide) {
      const k = 1 - Math.exp(-4.5 * dt);
      camera.position.lerp(glide.pos, k); target.lerp(glide.look, k); camera.lookAt(target);
      if (camera.position.distanceTo(glide.pos) < 0.002) glide = null;
    }
    renderer.render(scene, camera);
    labels.render(scene, camera);
  }
  resize();
  requestAnimationFrame(loop);

  // 某个点在画面上的位置（测试用）
  function screenOf(v) {
    _p.copy(v).project(camera);
    const r = renderer.domElement.getBoundingClientRect();
    return { x: r.left + ((_p.x + 1) / 2) * r.width, y: r.top + ((1 - _p.y) / 2) * r.height };
  }

  return {
    THREE, CSS2DObject, scene, camera, ctx, frame, screenOf,
    onFrame: (fn) => hooks.add(fn),
    pickable: (obj, id) => { obj.userData.pick = id; hits.push(obj); },
    set onPick(fn) { onPick = fn; }, set onHover(fn) { onHover = fn; },
  };
}

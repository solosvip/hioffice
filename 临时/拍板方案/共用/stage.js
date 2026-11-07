// 三个方案共用的 3D 舞台：和楼层页同一套灯光、影子、色调和小人；没有任何家具，只有地面上的影子
// createStage(host, { fov, pos, target }) → { scene, camera, add(id, look) → actor, actors, toScreen, ground, onTick }
// actor：{ fig, go(x, z, opts), scale(s), leave(ms) }，小人一跳一跳地挪、慢慢缩放
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/CSS2DRenderer.js';
import { Figure, PALETTE } from '../../../原型/办公楼/figure.js';

export { THREE, CSS2DObject, PALETTE };

export function createStage(host, { fov = 30, pos = [0, 3.2, 9], target = [0, 0.7, 0] } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  host.appendChild(renderer.domElement);
  const labels = new CSS2DRenderer();
  labels.domElement.className = 'labels';
  host.appendChild(labels.domElement);

  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d3ca, 1.1));
  const key = new THREE.DirectionalLight(0xfff4e8, 2.2);
  key.position.set(-3, 9, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30 });
  key.shadow.radius = 9; key.shadow.blurSamples = 16; key.shadow.bias = -0.0004;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xeef3ff, 0.8); rim.position.set(4, 3.5, -6); scene.add(rim);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.14 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 100);
  camera.position.set(...pos); camera.lookAt(...target);
  let W = 1, H = 1;
  function resize() {
    W = host.clientWidth; H = host.clientHeight;
    renderer.setSize(W, H); labels.setSize(W, H);
    camera.aspect = W / H; camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(host); resize();

  // 网页上的点 ↔ 地上的点
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const ground = (px, py) => { ndc.set((px / W) * 2 - 1, -(py / H) * 2 + 1); ray.setFromCamera(ndc, camera); const v = new THREE.Vector3(); ray.ray.intersectPlane(plane, v); return v; };
  const toScreen = (v) => { const p = v.clone().project(camera); return { x: (p.x + 1) / 2 * W, y: (1 - p.y) / 2 * H }; };

  let pointerRay = null;
  addEventListener('pointermove', (e) => {
    const r = host.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / W) * 2 - 1, -((e.clientY - r.top) / H) * 2 + 1);
    ray.setFromCamera(ndc, camera); pointerRay = ray.ray.clone();
  });

  const actors = new Map();
  function add(id, look, { x = 0, z = 0, scale = 1, status = 'waiting' } = {}) {
    const fig = new Figure({ shape: look.shape, color: PALETTE[look.color].hex, status });
    fig.badge.visible = false;
    fig.placeAt(x, z);
    fig.root.scale.setScalar(scale);
    fig.root.traverse((o) => { if (o.isMesh && o !== fig.shadow) o.castShadow = true; });
    fig.shadow.visible = false; // 用真影子
    scene.add(fig.root);
    const a = {
      id, fig, s: scale, gone: 0, wait: 0, lift: 0,
      // 一跳一跳挪过去：step 一跳多远；delay 先等多久再走
      go(x, z, { step = 0.55, delay = 0, via = null } = {}) {
        const pts = [], P = fig.root.position.clone(), stops = [...(via ?? []), new THREE.Vector3(x, 0, z)];
        let from = P;
        for (const to of stops) {
          const d = from.distanceTo(to), n = Math.max(1, Math.ceil(d / step));
          for (let i = 1; i <= n; i++) pts.push(from.clone().lerp(to, i / n));
          from = to;
        }
        a.wait = delay; a.pending = pts;
        if (!delay) { fig.path = pts; a.pending = null; }
        fig.home.set(x, 0, z);
      },
      scale(s) { a.s = s; a.growTo = null; },
      // 走到地方再变大（路上保持现在的大小）
      grow(s) { if (Math.abs(a.s - s) > 1e-3) a.growTo = s; },
      // 飞：不跳了，沿一条弧线飞到 to（世界坐标），同时缩放到 s；ms 毫秒飞完
      fly(to, { ms = 700, s = a.s, arc = 1 } = {}) {
        fig.path = null; fig.jump = null; a.pending = null;
        a.flight = { from: fig.root.position.clone(), to: to.clone(), t: 0, dur: ms / 1000, arc, s0: fig.root.scale.x, s1: s };
        a.s = s;
      },
      leave(ms = 1500) { a.gone = performance.now() + ms; },
    };
    actors.set(id, a);
    return a;
  }

  const ticks = [];
  function step(dt) {
    const now = performance.now();
    for (const a of actors.values()) {
      const { fig } = a;
      if (a.flight) {
        const F = a.flight; F.t += dt;
        const k = Math.min(1, F.t / F.dur), e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
        fig.root.position.lerpVectors(F.from, F.to, e);
        fig.root.position.y += Math.sin(Math.PI * k) * F.arc;
        fig.root.scale.setScalar(F.s0 + (F.s1 - F.s0) * e);
        fig.update(dt, { camera, pointerRay });
        fig.root.position.lerpVectors(F.from, F.to, e); fig.root.position.y += Math.sin(Math.PI * k) * F.arc;
        if (k >= 1) { a.flight = null; fig.home.copy(F.to).setY(0); a.lift = F.to.y; }
        if (a.gone && now > a.gone) { scene.remove(fig.root); fig.root.traverse((o) => { if (o.isCSS2DObject) o.element.remove(); }); actors.delete(a.id); }
        continue;
      }
      if (a.pending) { a.wait -= dt; if (a.wait <= 0) { fig.path = a.pending; a.pending = null; } }
      if (a.growTo && !fig.path && !a.pending && !fig.jump) { a.s = a.growTo; a.growTo = null; fig.hop({ height: 0.18 }); }
      const s = fig.root.scale.x;
      fig.root.scale.setScalar(s + (a.s - s) * Math.min(1, dt * 5));
      fig.update(dt, { camera, pointerRay });
      fig.root.position.y = a.lift;
      if (a.gone && now > a.gone) { scene.remove(fig.root); fig.root.traverse((o) => { if (o.isCSS2DObject) o.element.remove(); }); actors.delete(a.id); }
    }
    for (const f of ticks) f(dt);
  }
  let last = performance.now();
  (function loop() {
    requestAnimationFrame(loop);
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (document.hidden) return;
    // 小人的压扁弹簧一步太长会发散，拆成不超过 1/60 秒的小步
    const n = Math.ceil(dt * 60);
    for (let i = 0; i < n; i++) step(dt / n);
    renderer.render(scene, camera); labels.render(scene, camera);
  })();

  // 屏幕上一点在镜头前 d 远处的世界坐标（飞进网页上的搁置栏用）
  const along = (px, py, d = 6) => { ndc.set((px / W) * 2 - 1, -(py / H) * 2 + 1); ray.setFromCamera(ndc, camera); return ray.ray.at(d, new THREE.Vector3()); };
  // 点到了哪个小人：看他身子中间投到屏幕上离鼠标多近
  const _c = new THREE.Vector3();
  function pick(px, py) {
    let best = null, bd = Infinity;
    for (const a of actors.values()) {
      if (a.gone || a.flight) continue;
      const f = a.fig, h = f.shape.top * f.root.scale.x;
      _c.copy(f.root.position); _c.y += h * 0.5;
      const c = toScreen(_c); _c.y += h * 0.5; const t = toScreen(_c);
      const r = Math.max(22, (c.y - t.y) * 1.1), d = Math.hypot(px - c.x, py - c.y);
      if (d < r && d < bd) { bd = d; best = a; }
    }
    return best;
  }
  return { scene, camera, renderer, add, actors, ground, toScreen, along, pick, onTick: (f) => ticks.push(f), size: () => ({ W, H }) };
}

// 名字牌：挂在小人脚下（跟着走，不跟着跳）
export function tag(actor, html, cls = 'tag') {
  const el = document.createElement('div');
  el.className = cls; el.innerHTML = html;
  const o = new CSS2DObject(el);
  o.position.set(0, -0.02, 0.7);
  actor.fig.root.add(o);
  actor.tagEl = el;
  return el;
}

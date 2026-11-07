// 沙盘：把微缩办公楼画出来，管镜头、鼠标和进出楼层的转场。
//   鼠标放在某层上（或放在左右卡片里属于这层的那行上）：这层往前滑出来一点，名牌亮起
//   点某层：镜头飞进这层，纸色盖上，再跳到楼层页；从楼层页回来时反着来：镜头从那层飞出来回到全景
// 对外：createSandbox(stage, floors, { onPick, onHover }) → { highlight(id), flyInto(id) → Promise, arriveFrom(id), tags(状态), setStatus }
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/CSS2DRenderer.js';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { buildModel, W, D, H, TOP_H } from './model.js';

const FLY = 0.95;   // 飞进一层用几秒
const BACK = 1.2;   // 从一层飞出来回到全景用几秒
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);

export function createSandbox(stage, floors, { onPick, onHover }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  stage.appendChild(renderer.domElement);
  const labels = new CSS2DRenderer();
  labels.domElement.style.cssText = 'position:absolute;inset:0;pointer-events:none';
  stage.appendChild(labels.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  scene.add(new THREE.HemisphereLight(0xfffaf2, 0xd9d2c6, 0.9));
  const sun = new THREE.DirectionalLight(0xfff1dd, 2.1);
  sun.position.set(-6, 14, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 10, bottom: -3, near: 1, far: 40 });
  sun.shadow.radius = 6; sun.shadow.blurSamples = 12; sun.shadow.bias = -0.0004;
  scene.add(sun);
  // 地上一块接影子的透明板：让底座在纸面上落下影子
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.12 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.48; ground.receiveShadow = true;
  scene.add(ground);

  const model = buildModel(scene, floors);
  sun.target.position.set(0, model.topY / 2, 0); scene.add(sun.target);

  // —— 镜头 ——
  const camera = new THREE.PerspectiveCamera(24, 1, 0.5, 200);
  const controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.08, enablePan: false, enableZoom: true, rotateSpeed: 0.5,
    minAzimuthAngle: -0.75, maxAzimuthAngle: 0.75, minPolarAngle: 0.9, maxPolarAngle: 1.45 });
  const AZ = 0.42, POLAR = 1.5;
  const DIR = new THREE.Vector3(Math.sin(AZ) * Math.sin(POLAR), Math.cos(POLAR), Math.cos(AZ) * Math.sin(POLAR));
  // 画面里给楼留的那块（占画布的比例）：右边留给名牌，下面留给「跟总控说」，上面留给提示字
  const ROOM = { left: 0.02, right: 0.2, top: 0.07, bottom: 0.14 };
  function applyRoom() {
    const w = stage.clientWidth, h = stage.clientHeight;
    camera.setViewOffset(w, h, ((ROOM.right - ROOM.left) * w) / 2, ((ROOM.bottom - ROOM.top) * h) / 2, w, h);
  }
  // 全景：整栋楼连底座刚好装进留好的那块（逐步试距离，八个角都在框里就行）
  function home() {
    const target = new THREE.Vector3(0, model.topY / 2 - 0.3, 0);
    const corners = [];
    for (const x of [-W / 2 - 0.9, W / 2 + 0.9]) for (const y of [-0.5, model.topY + 0.15]) for (const z of [-D / 2 - 0.8, D / 2 + 0.8]) corners.push(new THREE.Vector3(x, y, z));
    const xl = -1 + 2 * ROOM.left, xr = 1 - 2 * ROOM.right, yb = -1 + 2 * ROOM.bottom, yt = 1 - 2 * ROOM.top;
    const fits = (dist) => {
      camera.position.copy(target).addScaledVector(DIR, dist); camera.lookAt(target);
      camera.updateMatrixWorld();
      return corners.every((c) => { const p = c.clone().project(camera); return p.x >= xl && p.x <= xr && p.y >= yb && p.y <= yt; });
    };
    const keep = [camera.position.clone(), camera.quaternion.clone()]; // 试距离时要挪镜头，试完放回去
    let lo = 4, hi = 120;
    for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (fits(mid)) hi = mid; else lo = mid; }
    camera.position.copy(keep[0]); camera.quaternion.copy(keep[1]); camera.updateMatrixWorld();
    controls.minDistance = hi * 0.5; controls.maxDistance = hi * 1.3;
    return { target, pos: target.clone().addScaledVector(DIR, hi) };
  }
  // 飞进某层时镜头最后停在哪：正对这层、贴得很近
  function inside(id) {
    const s = model.byId[id];
    const target = new THREE.Vector3(0, s.y + H * 0.4, 0);
    return { target, pos: target.clone().add(new THREE.Vector3(0.25, 0.55, D / 2 + 1.6)) };
  }
  let tween = null;
  const go = (to, dur) => new Promise((done) => {
    tween = { t: 0, dur, fromT: controls.target.clone(), fromP: camera.position.clone(), to, done };
  });

  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(w, h); labels.setSize(w, h);
    camera.aspect = w / Math.max(1, h); applyRoom(); camera.updateProjectionMatrix();
    if (!tween) { const p = home(); controls.target.copy(p.target); camera.position.copy(p.pos); controls.update(); }
  }
  new ResizeObserver(resize).observe(stage);

  // —— 每层右边的名牌（网页元素） ——
  const tagEls = {};
  for (const f of floors) {
    const s = model.byId[f.id];
    const el = document.createElement('button');
    el.className = 'tagf' + (f.id === 'me' ? ' me' : '');
    el.dataset.floor = f.id;
    const o = new CSS2DObject(el);
    o.position.set(W / 2 + 0.25, (f.id === 'me' ? TOP_H : H) * 0.5, D / 2);
    o.center.set(0, 0.5);
    s.g.add(o);
    el.addEventListener('click', () => onPick(f.id));
    el.addEventListener('pointerenter', () => highlight(f.id));
    el.addEventListener('pointerleave', () => highlight(null));
    tagEls[f.id] = el;
  }
  // 名牌上写什么：楼层号、名字、哪条线、几个在干活、几个在等你、有没有出错
  function tags(state) {
    for (const f of state.floors) {
      const n = (st) => f.members.filter((m) => m.status === st).length;
      const [wk, wt, er, id] = [n('working'), n('waiting'), n('error'), n('idle')];
      const el = tagEls[f.id];
      el.dataset.hot = String(wt > 0); el.dataset.err = String(er > 0);
      el.innerHTML = `<b>${f.label}</b>${f.name}` +
        (wk ? `<span class="n" data-status="working"><i class="dot"></i>${wk}</span>` : '') +
        (wt ? `<span class="n" data-status="waiting"><i class="dot"></i>${wt}</span>` : '') +
        (er ? `<span class="n" data-status="error"><i class="dot"></i>${er}</span>` : '') +
        (!wk && !wt && !er && id ? `<span class="n" data-status="idle"><i class="dot"></i>空闲</span>` : '');
      el.title = `${f.line}：${wk} 个在干活，${wt} 个等你`;
      el.setAttribute('aria-label', `${f.label} ${f.name}（${f.line}）：${wk} 个在干活，${wt} 个等你${er ? `，${er} 个出错` : ''}`);
    }
  }

  // —— 鼠标 ——
  let hovered = null;
  function highlight(id) {
    hovered = id;
    for (const [k, s] of Object.entries(model.byId)) {
      s.pullTo = k === id && k !== 'me' ? 1 : 0;
      tagEls[k].classList.toggle('on', k === id);
    }
    onHover?.(id);
  }
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  const hits = Object.entries(model.byId).map(([id, s]) => {
    const h = id === 'me' ? TOP_H + 0.1 : H;
    const m = new THREE.Mesh(new THREE.BoxGeometry(W, h, D), new THREE.MeshBasicMaterial({ visible: false }));
    m.position.y = h / 2 - 0.1; m.userData.id = id; s.g.add(m);
    return m;
  });
  const pick = (e) => {
    const r = renderer.domElement.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    return ray.intersectObjects(hits, false)[0]?.object.userData.id ?? null;
  };
  let down = null;
  renderer.domElement.addEventListener('pointermove', (e) => {
    if (tween || e.buttons) return;
    const id = pick(e);
    if (id !== hovered) highlight(id);
    stage.dataset.hover = String(!!id);
  });
  renderer.domElement.addEventListener('pointerleave', () => highlight(null));
  renderer.domElement.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
    const id = pick(e);
    if (id) onPick(id);
  });

  // —— 转场 ——
  async function flyInto(id) {
    highlight(id);
    controls.enabled = false;
    await go(inside(id), FLY);
  }
  function arriveFrom(id) {
    if (!model.byId[id]) return;
    resize();
    const p = inside(id);
    controls.target.copy(p.target); camera.position.copy(p.pos);
    controls.enabled = false;
    go(home(), BACK).then(() => { controls.enabled = true; });
  }

  // —— 每帧 ——
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(0.05, clock.getDelta()), t = clock.elapsedTime;
    if (tween) {
      tween.t = Math.min(1, tween.t + dt / tween.dur);
      const k = ease(tween.t);
      controls.target.lerpVectors(tween.fromT, tween.to.target, k);
      camera.position.lerpVectors(tween.fromP, tween.to.pos, k);
      camera.lookAt(controls.target);
      if (tween.t >= 1) { const d = tween.done; tween = null; controls.update(); d(); }
    } else controls.update();
    model.tick(dt, t);
    renderer.render(scene, camera);
    labels.render(scene, camera);
  });

  resize();
  return { highlight, flyInto, arriveFrom, tags, setStatus: model.setStatus, model, camera, renderer, get flying() { return !!tween; } };
}

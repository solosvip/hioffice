// 拍板排队的小人：像游戏里选角色，一列小人站在卡片里，站第一个的放大站到前面。没有任何家具，只有小人和脚下的影子。
// 每人站在网页上给他留的位置（带 data-spot 的元素，由 decide.js 摆）：网页排版定位置，这里把小人一跳一跳地挪过去。
//   定了：开心地跳一下，往右边蹦出卡片；搁置：一边缩小一边飞进搁置栏；新来的：从右边蹦进来
// 整页只有这一块 3D 画面；最多每秒画 30 帧，切到别的窗口就停
// 对外：createLineup(host, looks) → { sync([[id, 站的位置元素, 多高像素]]), leave(id, kind, toEl), arrive(id, fromEl), figures, tick, render }
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { Figure, PALETTE } from '../../../办公楼/figure.js';

const PX = 100;        // 一个单位画成多少像素
const STEP = 0.9;      // 一跳最远多远
const FPS = 30;

export function createLineup(host, looks) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.domElement.className = 'lineup-gl';
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.32;
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d3ca, 1.15));
  const key = new THREE.DirectionalLight(0xfff4e8, 2.1); key.position.set(-2.2, 10, 4.2); scene.add(key);
  const rim = new THREE.DirectionalLight(0xeef3ff, 0.9); rim.position.set(4, 3.5, -6); scene.add(rim);

  // 镜头：从前上方斜着看，正交（远近一样大，网页上留多大的位置，小人就站多大）
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  camera.position.set(0, 4.2, 10); camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(); // 还没画第一帧时就要拿它换算位置，先算好
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hit = new THREE.Vector3();
  let W = 1, H = 1;
  function resize() {
    W = host.clientWidth; H = host.clientHeight;
    renderer.setSize(W, H);
    Object.assign(camera, { left: -W / 2 / PX, right: W / 2 / PX, top: H / 2 / PX, bottom: -H / 2 / PX });
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    dirty = true;
  }
  // 网页上的一个点 → 地上的位置
  const toGround = (px, py) => {
    ndc.set((px / W) * 2 - 1, -(py / H) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.ray.intersectPlane(ground, hit) ? hit.clone() : new THREE.Vector3();
  };
  // lift：往上抬几像素。镜头斜着往下看，脚下的影子会比站的点多出一截，抬起来免得压到下面的名字
  const spotOf = (el, lift = 0) => {
    const h = host.getBoundingClientRect(), r = el.getBoundingClientRect();
    return toGround(r.left + r.width / 2 - h.left, r.bottom - h.top - lift); // 站在这块位置的底边中间
  };
  const TILT = Math.sin(Math.atan2(4.2, 10)); // 镜头往下看的角度：地上的圆，在屏幕上竖着压成这么多

  // —— 小人 ——
  const figures = new Map(); // id → { fig, to, scale, gone }
  function make(id) {
    const look = looks[id] ?? {};
    const fig = new Figure({ shape: look.shape ?? 'dango', color: PALETTE[look.color ?? 'coral'].hex, status: 'waiting' });
    fig.badge.visible = false; // 头顶状态牌不要：名字和等了多久写在网页上
    scene.add(fig.root);
    const f = { id, fig, to: null, scale: 1, gone: null, born: performance.now() };
    figures.set(id, f);
    return f;
  }
  // 按网页上的位置站好：spots 是 [[id, 元素, 多高（像素）]]，没在里面的（已经离开的）不管
  function sync(spots) {
    for (const [id, el, px] of spots) {
      const f = figures.get(id) ?? make(id);
      const scale = px / (PX * f.fig.shape.top);
      const p = spotOf(el, (f.fig.shadowSize / 2) * scale * PX * TILT);
      if (!f.to) { f.fig.placeAt(p.x, p.z); f.fig.root.scale.setScalar(0.01); }
      f.to = p; f.scale = scale; f.gone = null;
    }
    dirty = true;
  }
  // 离开：done 往右蹦出去；shelf 缩小飞进搁置栏（toEl）
  function leave(id, kind, toEl) {
    const f = figures.get(id);
    if (!f) return;
    if (kind === 'done') {
      f.fig.react();
      f.gone = performance.now() + 2600;
      setTimeout(() => { f.to = toGround(W + 120, H * 0.62); }, 450);
    } else {
      f.to = toEl ? spotOf(toEl) : toGround(W - 40, 30);
      f.scale = 0.22; f.gone = performance.now() + 1400;
    }
  }
  // 新来的（或从搁置栏回来的）：先站到右边外面，下一次 sync 时蹦进来
  function arrive(id, fromEl) {
    const f = figures.get(id) ?? make(id);
    const p = fromEl ? spotOf(fromEl) : toGround(W + 80, H * 0.75);
    f.fig.placeAt(p.x, p.z); f.fig.root.scale.setScalar(fromEl ? 0.22 : 1);
    f.to = p; f.gone = null;
  }

  // —— 鼠标：小人看着你的鼠标 ——
  let pointerRay = null;
  host.parentElement.addEventListener('pointermove', (e) => {
    const h = host.getBoundingClientRect();
    ndc.set(((e.clientX - h.left) / W) * 2 - 1, -((e.clientY - h.top) / H) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    pointerRay = ray.ray.clone();
  });
  host.parentElement.addEventListener('pointerleave', () => { pointerRay = null; });

  // —— 每帧 ——
  let dirty = true, last = performance.now(), acc = 0;
  function tick(dt) {
    const now = performance.now();
    for (const f of figures.values()) {
      const { fig } = f, P = fig.root.position;
      // 往要站的地方一跳一跳地挪；目标变了就重新规划
      if (f.to) {
        const d = Math.hypot(f.to.x - P.x, f.to.z - P.z);
        const end = fig.path?.[fig.path.length - 1];
        if (d > 0.04 && (!end || end.distanceTo(f.to) > 0.04)) {
          const n = Math.max(1, Math.ceil(d / STEP)), pts = [];
          for (let i = 1; i <= n; i++) pts.push(new THREE.Vector3(P.x + ((f.to.x - P.x) * i) / n, 0, P.z + ((f.to.z - P.z) * i) / n));
          fig.path = pts;
        }
      }
      const s = fig.root.scale.x;
      fig.root.scale.setScalar(s + (f.scale - s) * Math.min(1, dt * 6));
      fig.update(dt, { camera, pointerRay });
      if (f.gone && now > f.gone) { scene.remove(fig.root); figures.delete(f.id); }
    }
  }
  function render() { renderer.render(scene, camera); }
  function loop() {
    requestAnimationFrame(loop);
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (document.hidden) return;
    acc += dt;
    if (acc < 1 / FPS && !dirty) return;
    // 小人的压扁弹簧一步走太长会发散（变成尖刺或压没），所以拆成不超过 1/60 秒的小步
    const n = Math.ceil(acc * 60);
    for (let i = 0; i < n; i++) tick(acc / n);
    acc = 0; dirty = false;
    render();
  }
  new ResizeObserver(resize).observe(host);
  resize();
  requestAnimationFrame(loop);
  return { sync, leave, arrive, figures, tick, render, renderer, camera, host };
}

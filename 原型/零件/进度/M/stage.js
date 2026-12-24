// 一块空的舞台：没有家具，只有地上的影子。放小人、让他们跳着走、缩放、从天上落下来；点小人、眼睛跟着鼠标。
import * as THREE from 'three';
import { CSS2DRenderer } from 'three/addons/CSS2DRenderer.js';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { Figure, PALETTE } from '../../../办公楼/figure.js';
import { 稀, 更稀, 没在看, 走多少 } from '../../共用/多久画一回.js';

export const LEAD = 1.16; // 组长比别人大多少
const TAG_MAX = 1.4;

const ease = { out: (k) => 1 - (1 - k) ** 3, inOut: (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2), in: (k) => k * k, linear: (k) => k };

// 镜（可不写）：自己带镜头来的会场（N）用，{ camera, 对准(宽, 高), 忙(), 好了 }：窗口变了叫它重新对准；忙() 说有没有东西在动，在动就满帧画；
//   好了 是它站好了没有，没站好先不画
export function setupStage(host, { fov = 30, eye = [0, 3.2, 9], look = [0, 0.6, 0], fog = null, 镜 = null } = {}) {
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
  labels.domElement.className = 'labels';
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

  const camera = 镜?.camera ?? new THREE.PerspectiveCamera(fov, 1, 0.1, 100);
  const target = new THREE.Vector3(...look);
  if (!镜) { camera.position.set(...eye); camera.lookAt(target); }
  const viewDir = new THREE.Vector3(...eye).sub(target).normalize(); // 镜头从哪个方向看，取景时只改远近和对准哪
  // 画布：会场正一帧一帧变宽变窄时，先放到整窗那么大、只画在左上角该画的那一块，停稳了再收到正好。
  // 每帧跟着改大小的话，每帧都要重新分配一整张（两倍清晰度，上千万个点），应用里翻页就卡
  let 宽 = 0, 高 = 0, 布宽 = 0, 布高 = 0, 收布 = 0, 停着 = false;
  function 换布(w, h) {
    [布宽, 布高] = [w, h];
    renderer.setSize(w, h, false);
    renderer.domElement.style.cssText = `position:absolute;left:0;top:0;width:${w}px;height:${h}px`;
  }
  function 铺(w, h) {
    clearTimeout(收布);
    if (!布宽) 换布(w, h); // 头一回：正好这么大
    else if (w !== 布宽 || h !== 布高) {
      if (w > 布宽 || h > 布高) 换布(Math.max(w, innerWidth), Math.max(h, innerHeight));
      收布 = setTimeout(() => { if (布宽 === 宽 && 布高 === 高) return; 换布(宽, 高); 框住(宽, 高); 补一帧(); }, 500);
    }
    框住(w, h);
  }
  const 框住 = (w, h) => { renderer.setViewport(0, 布高 - h, w, h); renderer.setScissor(0, 布高 - h, w, h); renderer.setScissorTest(true); };
  // 换画布会把它清空：不等下一帧，当场补画上，不然会闪一下白。画之前先让名字牌、圆牌照新镜头站好，不然会场在变宽变窄时它们慢半拍
  const 补一帧 = (停着也画) => { if ((framing || 镜?.好了) && (!停着 || 停着也画)) { for (const h of hooks) h(0, last / 1000); renderer.render(scene, camera); 挪牌子(); } };
  function resize(补画 = true) {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h || (w === 宽 && h === 高)) return;
    [宽, 高] = [w, h];
    铺(w, h);
    labels.setSize(w, h);
    refit();
    if (补画) 补一帧();
  }

  // 取景：镜头只看这一块盒子（host）多大，不看整个窗口——让 pts 这些点都落进画面、四周留 margin。
  // room < 1：只用左边那一截取景（右边留给浮在上面的卡片），画面照样铺满整块
  // top：顶上空出这么多像素（上面叠着别的东西），只在下面那块里取景，画面照样铺到顶
  // over()：谁的头还顶在上面那东西里、顶进去多少像素；顶进去了就再往下让，让到刚好不碰
  // foot()、clear()：底下也叠着东西时用。先照没有它取景，clear() 说碰到了才在底下空出来，
  //   空到刚好不碰，最多空 foot() 像素
  // glide：镜头慢慢挪过去（队伍变长变短时）；格子大小变了就直接到位
  // centered：左右对准 x = 0，不写就对准这些点的正中
  // rims：谁也不许被左右两边切掉的东西 [{ at 正中, half 往两边各多宽, px 挂着的名字牌往两边各多少像素（可不写） }]。
  //   不用像 pts 那样留 margin，离两边至少 inset 像素就行；名字牌最多算到 half 的 TAG_MAX 倍，再长的由名字牌自己往里挪（半圆/名字牌让位.js）
  let framing = null, glide = null, 动到 = 0; // 动到：上一次有动静是什么时候（见「多久画一回」）
  const _p = new THREE.Vector3(), _c = new THREE.Vector3();
  // elev（可选）：镜头从多高往下看（弧度），也可以给个函数 (宽, 高) → 弧度，格子变了按新形状重算
  function frame(pts, { room = 1, margin = 0.07, smooth = false, elev = null, centered = false, rims = [], inset = 12,
    top: headroom = 0, over, foot, clear } = {}) {
    framing = { pts, room, margin, elev, centered, rims, inset, headroom, above: 0, over, foot, clear };
    const from = smooth && { pos: camera.position.clone(), look: target.clone() };
    refit();
    if (from) { glide = { pos: camera.position.clone(), look: target.clone() }; camera.position.copy(from.pos); target.copy(from.look); camera.lookAt(target); }
  }
  function refit() {
    glide = null; 动到 = performance.now();
    if (镜) return 镜.对准(host.clientWidth, host.clientHeight);
    if (framing) framing.above = 0;
    duck(0);
    const most = framing?.foot?.() ?? 0;
    if (!most || framing.clear()) return;
    let lo = 0, hi = most; // 一点点让，不是一碰就让满：拖着窗口变大小时，人才不会忽地跳一下
    for (let i = 0; i < 6; i++) { const mid = (lo + hi) / 2; aim(mid); if (framing.clear()) hi = mid; else lo = mid; }
    duck(hi);
  }
  function duck(below) { // 让开顶上的：让一点人就小一点、又差一丝，再补两回就准了
    aim(below);
    for (let i = 0, deep; i < 3 && (deep = framing?.over?.() ?? 0) > 0.5; i++) { framing.above += deep; aim(below); }
  }
  function aim(below) { // 底下空出 below 像素
    const w = host.clientWidth, h = host.clientHeight;
    camera.clearViewOffset();
    if (!framing || !w || !h) { camera.aspect = w / h || 1; camera.updateProjectionMatrix(); return; }
    const { pts, room, margin, elev, centered, rims, inset } = framing, headroom = framing.headroom + framing.above;
    const H = Math.max(1, h - headroom - below); // 取景用的高：顶上、底下留出的不算
    if (elev != null) { const e = typeof elev === 'function' ? elev(w, h) : elev; viewDir.set(0, Math.sin(e), Math.cos(e)); }
    camera.aspect = (w * room) / H;
    const box = new THREE.Box3().setFromPoints(pts);
    box.getCenter(_c); if (centered) _c.x = 0;
    const side = 1 - (2 * inset) / (w * room);
    const whole = () => rims.every(({ at, half, px = 0 }) => {
      const body = (half * camera.projectionMatrix.elements[0]) / -_p.copy(at).applyMatrix4(camera.matrixWorldInverse).z; // 在那么远的地方，half 占画面半宽的几成
      return Math.abs(_p.copy(at).project(camera).x) + Math.max(body, Math.min((2 * px) / (w * room), TAG_MAX * body)) <= side;
    });
    const fits = (d) => {
      camera.position.copy(_c).addScaledVector(viewDir, d);
      camera.lookAt(_c);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      return pts.every((p) => { _p.copy(p).project(camera); return Math.abs(_p.x) <= 1 - margin && Math.abs(_p.y) <= 1 - margin; }) && whole();
    };
    let lo = 1, hi = 120;
    for (let i = 0; i < 28; i++) { const d = (lo + hi) / 2; if (fits(d)) hi = d; else lo = d; }
    fits(hi);
    target.copy(_c);
    if (room < 1) { camera.setViewOffset(w * room, H, 0, -headroom, w, h); camera.updateProjectionMatrix(); return; }
    // 俯视时近处的东西落在画面下半、远处的在上半，上下留白不一样：把画面往上或往下挪，让东西上下居中（M 方案加的，照 G 的做法）
    let top = -1, bot = 1;
    for (const p of pts) { _p.copy(p).project(camera); top = Math.max(top, _p.y); bot = Math.min(bot, _p.y); }
    camera.setViewOffset(w, H, 0, -(((top + bot) / 2) * H) / 2 - headroom, w, h);
    camera.updateProjectionMatrix();
    // 挪完再按上下实际占了多少，把镜头再推近一点，空出来的地方用上
    const span = (top - bot) / 2;
    if (span < 1 - margin - 0.04) {
      let lo2 = 1, hi2 = hi;
      const fits2 = (d) => {
        camera.position.copy(_c).addScaledVector(viewDir, d); camera.lookAt(_c); camera.updateMatrixWorld();
        let t = -1, b = 1, okx = true;
        for (const p of pts) { _p.copy(p).project(camera); t = Math.max(t, _p.y); b = Math.min(b, _p.y); if (Math.abs(_p.x) > 1 - margin) okx = false; }
        return okx && (t - b) / 2 <= 1 - margin && whole();
      };
      camera.clearViewOffset(); camera.updateProjectionMatrix();
      for (let i = 0; i < 24; i++) { const d = (lo2 + hi2) / 2; if (fits2(d)) hi2 = d; else lo2 = d; }
      fits2(hi2);
      top = -1; bot = 1;
      for (const p of pts) { _p.copy(p).project(camera); top = Math.max(top, _p.y); bot = Math.min(bot, _p.y); }
      camera.setViewOffset(w, H, 0, -(((top + bot) / 2) * H) / 2 - headroom, w, h);
      camera.updateProjectionMatrix();
    }
  }
  const 量 = new ResizeObserver(() => { resize(); });
  量.observe(host);
  resize();

  // —— 小人 ——
  const figs = new Set();
  // tag：挂在脚下、朝镜头那一侧的名字牌（HTML 元素）
  function make({ look: [shape, color], lead = false, tag = null }) {
    // gazeDepth：M 的小人画得大，眼睛随鼠标渐进地转（用户 11-06：靠近组长时眼睛灵活过头）；楼层不传，照旧
    const f = new Figure({ shape, color: PALETTE[color].hex, lead, status: 'waiting', eyeStyle: 'pill', label: tag, gazeDepth: 1.5 });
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
    f.shadow.geometry.dispose(); // 脚下那块影子是每人一份的，不放掉的话组来来去去越攒越多（身子和眼睛是大家共用的）
    f.shadow.material.dispose();
    figs.delete(f);
    if (hovered === f) { hovered = null; host.style.cursor = ''; onHover?.(null); } // 鼠标正指着他时被拿走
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
  function walkVia(f, via, { step = 0.9, face = 0 } = {}) {
    let from = (f.jump?.to ?? f.root.position).clone();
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
  // 照楼层（office/crew-ui.js）：只听这块 3D 区（连名字牌），移出去就当鼠标不在；鼠标指向哪每一帧按当前镜头重算，镜头滑动时眼睛不会盯着老位置
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let pointerIn = false;
  const toNdc = (e) => {
    const r = host.getBoundingClientRect(); // 不量画布：会场正变宽变窄时画布比会场大（见 铺）
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  };
  let pointer = null, hovered = null, 认过 = 0; // pointer 指针停在视口的哪一点；认过 上一次重认指着谁是什么时候
  host.addEventListener('pointermove', (e) => {
    pointerIn = true; 动到 = performance.now(); pointer = e;
    toNdc(e); ray.setFromCamera(ndc, camera); hoverAt(e.target);
  });
  host.addEventListener('pointerleave', () => { pointerIn = false; pointer = null; hover(null); });
  function hit() {
    const hits = ray.intersectObjects([...figs].map((f) => f.body), false);
    return hits.length ? [...figs].find((f) => f.body === hits[0].object) : null;
  }
  // 指针底下是谁（el 是那一点最上面的网页元素）：点在头顶的牌子上算他本人；名字牌是看这一组的，不算哪个人
  function whoAt(el) {
    const badge = el.closest('.fig-badge');
    if (badge) return [...figs].find((f) => f.badgeEl === badge) ?? null;
    return el.closest('.seat') ? null : hit();
  }
  function hover(f) {
    if (f !== hovered) { hovered = f; host.style.cursor = f ? 'pointer' : ''; onHover?.(f); }
  }
  const hoverAt = (el) => hover(whoAt(el));
  // 手不动、人走开了（换座位、上台）：隔一会儿重认一次，指着冒的小条、手指针、点下去永远是同一个人。
  // 一秒十次就够，不用每帧：射线要和他身上几万个面一个个比
  function recheck(t) {
    if (!pointer || t - 认过 < 100) return;
    认过 = t;
    const el = document.elementFromPoint(pointer.clientX, pointer.clientY);
    if (!el || !host.contains(el)) return hover(null); // 别的东西盖过来了
    toNdc(pointer); ray.setFromCamera(ndc, camera); hoverAt(el);
  }
  let onPick = null, onHover = null;
  host.addEventListener('click', (e) => {
    if (e.target !== renderer.domElement && !e.target.closest('.fig-badge')) return;
    toNdc(e); ray.setFromCamera(ndc, camera);
    const f = whoAt(e.target);
    if (f) onPick?.(f);
  });
  // 小人身体中心在屏幕上的位置（测试脚本拿来真点）
  const _s = new THREE.Vector3();
  function screenOf(f) {
    f.body.getWorldPosition(_s);
    _s.y += 0.25 * f.root.scale.y;
    _s.project(camera);
    const r = host.getBoundingClientRect();
    return { x: r.left + ((_s.x + 1) / 2) * r.width, y: r.top + ((1 - _s.y) / 2) * r.height };
  }

  const hooks = new Set(), 后来们 = new Set(); // 后来们：小人自己动完以后再叫（传送门要接着把他压扁、拉长、沉下去）
  let last = performance.now(), 下一帧 = 0;
  const ctx = { camera, pointerRay: null };
  // —— 多久画一回：三档照 共用/多久画一回.js ——
  //   有动静：有人在走、在蹦、从天上落，镜头在挪，鼠标在这块上动；停下后再顺半秒，落地还要弹两下
  //   放着不动：只剩呼吸、眨眼、转头、等你的人踮踮脚，幅度都小，看不出画得稀了
  //   册子把会场整个盖住了：不画。被别的窗口整个盖住、收起来时不用管，系统自己就不叫它画了
  const 顺 = 500, 踮脚 = 0.15; // 跳得比「踮脚」低的不算动静（figure.js 里踮脚是 0.08～0.13）
  const 看得见 = () => window.frameElement?.checkVisibility?.({ opacityProperty: true }) ?? true;
  const 还在动 = () => tweens.size || glide || 镜?.忙?.() || [...figs].some((f) => f.path || f.jump?.height > 踮脚);
  function 隔多久(t) {
    if (没在看()) return 更稀;
    if (还在动()) 动到 = t;
    return t - 动到 < 顺 ? 0 : 稀;
  }
  // 名字牌和头顶的牌子是网页元素，挪一回，网页就要把它们重画一回。一呼一吸只动几丝：攒到四分之一像素再挪，看不出差别
  let 挪过 = [];
  function 挪牌子() {
    const 在 = [];
    scene.traverseVisible((o) => {
      if (!o.isCSS2DObject) return;
      _p.setFromMatrixPosition(o.matrixWorld).project(camera);
      在.push([o, ((_p.x + 1) / 2) * 宽, ((1 - _p.y) / 2) * 高, o.renderOrder]);
    });
    if (在.length === 挪过.length && 在.every(([o, x, y, 层], i) => o === 挪过[i][0] && 层 === 挪过[i][3] && Math.hypot(x - 挪过[i][1], y - 挪过[i][2]) < 0.25)) return;
    挪过 = 在;
    labels.render(scene, camera);
  }
  // 不画的那几下也照样要下一帧、醒来看一眼：试过用闹钟睡过去，应用里花的一样多，帧却隔得忽长忽短
  function loop(t) {
    下一帧 = requestAnimationFrame(loop);
    const dt = 走多少(隔多久(t), (t - last) / 1000);
    if (dt === null || !看得见()) return;
    resize(false);
    last = t;
    recheck(t);
    走一步(dt, t);
    renderer.render(scene, camera);
    挪牌子();
  }
  // 画面里的时间往前走一步：走动、缩放、镜头、呼吸。不画
  function 走一步(dt, t) {
    for (const tw of tweens) {
      tw.t += dt * 1000;
      const k = Math.min(1, tw.t / tw.ms);
      tw.fn(tw.e(k));
      if (k >= 1) { tweens.delete(tw); tw.done(); }
    }
    if (pointerIn) { ray.setFromCamera(ndc, camera); ctx.pointerRay = ray.ray; } else ctx.pointerRay = null;
    for (const h of hooks) h(dt, t / 1000);
    if (glide) {
      const k = 1 - Math.exp(-5 * dt);
      camera.position.lerp(glide.pos, k); target.lerp(glide.look, k); camera.lookAt(target);
      if (camera.position.distanceTo(glide.pos) < 0.002) glide = null;
    }
    for (const f of figs) {
      f.update(dt, ctx);
      f.root.scale.setScalar((f.lead ? LEAD : 1) * f.size);
    }
    for (const h of 后来们) h(dt, t / 1000);
  }
  下一帧 = requestAnimationFrame(loop);

  // 停住、接着：外面开着设置时左边让出去，两个 3D 不能同时转。停着时一帧不画（窗口变大小、来了新快照也不画）；
  // 接着画时，攒下的走动、落座先一下走完（最多 20 秒的量），画好一帧再露出来，回来不跳
  function 停住(要) {
    if (要 === 停着) return;
    停着 = 要;
    if (要) return cancelAnimationFrame(下一帧);
    for (let i = 1; i <= 400 && 还在动(); i++) 走一步(0.05, last + i * 50);
    last = performance.now();
    resize(false);
    补一帧();
    下一帧 = requestAnimationFrame(loop);
  }

  // 一格一格走：停住以后用，看一个动作的某一刻（拍图、走查）
  const 试走 = (dt) => { last += dt * 1000; 走一步(dt, last); 补一帧(true); };

  // 换成极简、不画小人了：停下来，把显卡里占的也还回去。host 上听的那几样跟着 host 一起拿走
  function dispose() {
    cancelAnimationFrame(下一帧);
    clearTimeout(收布);
    量.disconnect();
    for (const f of figs) remove(f);
    scene.environment.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }

  return {
    THREE, scene, camera, renderer, target, sun, setLight, make, remove, walkTo, walkVia, drop, grow, tween, screenOf, frame,
    onFrame: (fn) => hooks.add(fn), 后来: (fn) => 后来们.add(fn), dispose, 停住, 试走, hang: (el) => labels.domElement.append(el),
    set onPick(fn) { onPick = fn; }, set onHover(fn) { onHover = fn; },
    get figures() { return [...figs]; },
  };
}

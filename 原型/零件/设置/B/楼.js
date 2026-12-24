// 那栋楼（3D）：从正面切开的白模型，住着人的屋子亮着灯，别的窗拉着卷帘。和楼层页是同一栋：材质、绿植、小人都从那边拿。
// 一个单位就是一个像素，楼的正面（z = 0）和网页严丝合缝：网页上的字、按钮直接按 格.js 的数摆，不用每帧跟着算。
// 镜头左右挪一点时正面不动、屋里动（像隔着真窗户看）。字挂在屋子半深的地方：上下不管从哪头看，都在后墙露出来那一块的正中；
// 左右照看上去的位置摆（格.js 的 看着在），人也是：哪一列里都离柱子一样远。
// 盖楼(host) → {
//   好了                    头一帧画出来了（Promise）
//   亮相()                  盖好先黑着灯、拉着卷帘等着；叫这一句才从下往上一层层亮起来（第几层几时亮：几时亮）
//   摆(排法, 局)             照这个排法、这个局摆：搬了家的走过去，有人来了走了当场换
//   指(格, 谁)              拖着谁指着哪一格：那格卷帘卷起来、灯亮；给 null 就收
//   拎(名, x, y)、放下(名)   把这个项目的人拎到楼外面跟着手走；放下以后回到他该在的屋
//   蹦(名)                  那个项目的人跳一下
//   墙(fn)                  挂字的那一层挪了：fn(css 的 transform)
//   滚(y)、大小(宽, 高)、停(要)、收() }
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { Figure, PALETTE } from '../../../办公楼/figure.js';
import { 稀, 更稀, 没在看, 走多少 } from '../../共用/多久画一回.js';
import { 从高到低, 没分类 } from '../共用/楼类.js';
import { 屋里, 看着在, 板, 深, 远 } from './格.js';
import { 砌料 } from './料子.js';
import { 点缀 } from './点缀.js';

const 近面 = 20; // 裁剪面
const 站 = 34, 快 = 520, 一起最多 = 900; // 人站在屋里多深；搬一次家多少毫秒
const 静 = matchMedia('(prefers-reduced-motion: reduce)');
const 顺 = (k) => 1 - (1 - k) ** 3, 挨 = (现, 要, 率, dt) => 现 + (要 - 现) * (1 - Math.exp(-率 * dt));
const 态 = { 在忙: 'working', 等你: 'waiting', 等准: 'waiting', 停住: 'error', 刚忙完: 'done', 闲着: 'done' };

export const 几时亮 = (第几层) => 160 + 第几层 * 55; // 从底下数，头一层是 0；毫秒

export function 盖楼(host) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.86;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.append(renderer.domElement);

  const scene = new THREE.Scene(), 地盘 = new THREE.Group(); // 地盘：滚动时整个往上挪
  scene.add(地盘);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.3;
  scene.add(new THREE.HemisphereLight(0xffffff, 0xeeeae3, 1.1));
  const 日 = new THREE.DirectionalLight(0xfffaf3, 2.35), 补 = new THREE.DirectionalLight(0xf3f6ff, 0.5); // 比早会那边冷一点：白墙要白
  日.castShadow = true;
  日.shadow.mapSize.set(4096, 4096);
  renderer.shadowMap.autoUpdate = false; // 影子要画得细，只在有东西动的时候重画
  补.position.set(800, 900, 1400);
  scene.add(日, 日.target, 补);
  // 影子的格子和楼的横竖对齐：照寻常的摆法，格子跟着光斜过去，横平竖直的楼板，影子边上全是小锯齿
  const 光 = new THREE.Vector3(), 前 = 420, 后 = -420; // 前、后：影子管到正面前头多远、后头多远
  日.shadow.updateMatrices = function 摆正() {
    const [左, 右, 下, 上] = [-90, 宽 + 90, -高 - 110, 110], 斜 = [光.x / 光.z, 光.y / 光.z], [宽2, 高2] = [2 / (右 - 左), 2 / (上 - 下)];
    this.camera.projectionMatrix.set(
      宽2, 0, -斜[0] * 宽2, -(右 + 左) / (右 - 左),
      0, 高2, -斜[1] * 高2, -(上 + 下) / (上 - 下),
      0, 0, -2 / (前 - 后), (前 + 后) / (前 - 后),
      0, 0, 0, 1,
    );
    this.getFrustum().setFromProjectionMatrix(this.camera.projectionMatrix);
    this.matrix.makeScale(0.5, 0.5, 0.5).setPosition(0.5, 0.5, 0.5).multiply(this.camera.projectionMatrix);
  };
  const camera = new THREE.PerspectiveCamera(30, 1, 近面, 远 + 2000);

  const 砖 = 砌料(地盘), 饰 = 点缀(地盘);
  let 宽 = 1, 高 = 1, 滚着 = 0, 法 = null, 局 = null, 看 = [0, 0], 看要 = [0, 0], 墙变 = () => {}, 停着 = false, 黑着 = true;
  const 格们 = new Map(); // `楼|类` → { 开, 亮, 开要, 亮要 }：卷帘卷起几成、灯亮几成
  const 家们 = new Map(); // 项目名 → { 人们: [Figure], 楼, 类, 搬, 拎着 }
  let 指着 = null, 车 = 0, 车要 = 0;

  // —— 镜头：对着正面，左右上下偏一点，正面那张纸始终正好铺满画布 ——
  function 对镜头() {
    const cx = 宽 / 2 + 看[0], cy = -高 / 2 + 看[1], n = 近面 / 远;
    camera.position.set(cx, cy, 远);
    camera.projectionMatrix.makePerspective(-cx * n, (宽 - cx) * n, -cy * n, (-高 - cy) * n, 近面, 远 + 2000);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
    const s = 远 / (远 + 深 / 2);
    墙变(`translate(${(cx * (1 - s)).toFixed(2)}px, ${((滚着 - cy) * (1 - s)).toFixed(2)}px) scale(${s.toFixed(5)})`);
  }
  function 大小(w, h) {
    [宽, 高] = [w, h];
    renderer.setSize(w, h, false);
    renderer.domElement.style.cssText = `width:${w}px;height:${h}px`;
    日.position.set(w / 2 - 1000, 1000 - h / 2, 1700); // 左上 45° 照下来，窗口多大都一样斜
    日.target.position.set(w / 2, -h / 2, 0);
    光.subVectors(日.position, 日.target.position);
    对镜头();
  }

  // —— 一格格的窗 ——
  const 钥 = (楼, 类) => `${楼}|${类}`;
  function 认格() {
    const 头回 = !格们.size;
    const 住 = new Map(局.楼们.map((x) => [钥(x.楼, x.类 || 没分类), x]));
    const 要的 = new Set();
    for (const 楼 of 法.楼们) for (const 类 of 法.列.keys()) {
      const k = 钥(楼, 类), 谁 = 住.get(k), 对着 = 指着?.楼 === 楼 && 指着.类 === 类;
      要的.add(k);
      const g = 格们.get(k) ?? { 开: 0, 亮: 0, 等: 头回 ? 几时亮(法.楼们.length - 1 - 法.楼们.indexOf(楼)) : 0 };
      const 走了 = 谁 && 家们.get(谁.名)?.拎着;
      Object.assign(g, { 楼, 类, 开要: 谁 || 对着 ? 1 : 0, 亮要: 对着 ? 1 : 走了 ? 0.35 : 谁?.在 ? 1 : 0 });
      格们.set(k, g);
    }
    for (const k of 格们.keys()) if (!要的.has(k)) 格们.delete(k);
  }

  // —— 住户 ——
  const 长相 = (x) => [x.样, ...x.伴].slice(0, 3), 认 = (x) => 长相(x).join();
  function 请进来(x) {
    return 长相(x).map(([形状, 颜色], i) => {
      const f = new Figure({ shape: 形状, color: PALETTE[颜色].hex, status: 'done', eyeStyle: 'pill', gazeDepth: 1.5 });
      f.body.material.emissive.set(PALETTE[颜色].hex);
      f.body.material.emissiveIntensity = 0.1;
      f.大小 = i ? 0.6 : 1;
      f.root.position.z = -站;
      地盘.add(f.root);
      return f;
    });
  }
  const 送走 = (家) => { for (const f of 家.人们) { 地盘.remove(f.root); f.body.material.dispose(); f.shadow.geometry.dispose(); f.shadow.material.dispose(); } };
  // 屋里谁站哪：头一个靠左，别的小一号，靠右墙
  function 站哪(楼, 类, i) {
    const [上, 下] = 法.行.get(楼) ?? 法.行.get(法.楼们[0]), [左, 右] = 法.列.get(类) ?? 法.列.get(没分类);
    const { 一人, 站: 离 } = 屋里(下 - 上 - 板, 右 - 左, 法.叠);
    const 多深 = i ? 站 + 14 : 站, 在 = i ? 右 - 板 / 2 - 2 - 一人 * (0.46 + (i - 1) * 0.66) : 左 + 离;
    return { x: 看着在(在, 多深, 宽), y: -(下 - 板 / 2), z: -多深, 比: 一人 };
  }
  function 摆(新法, 新局) {
    法 = 新法; 局 = 新局;
    for (const [名, 家] of 家们) if (!局.楼们.some((x) => x.名 === 名)) { 送走(家); 家们.delete(名); }
    for (const x of 从高到低(局)) {
      const 类 = x.类 || 没分类;
      if (!家们.has(x.名)) 家们.set(x.名, { 人们: 请进来(x), 谁们: 认(x), 搬: null, 拎着: null, 楼: x.楼, 类, 在: x.在 });
      const 家 = 家们.get(x.名), 换了 = 家.楼 !== x.楼 || 家.类 !== 类;
      if (家.谁们 !== 认(x)) { 送走(家); Object.assign(家, { 人们: 请进来(x), 谁们: 认(x), 搬: null }); } // 有人来了、走了
      家.人们.forEach((f, i) => f.setStatus(x.在 ? 态[x.态[i]] ?? 'done' : 'idle', { quiet: true }));
      if (换了 && !静.matches) 家.搬 = { t: 0, 从: 家.人们.map((f) => f.root.position.clone()), 从比: 家.人们.map((f) => f.root.scale.x) };
      Object.assign(家, { 楼: x.楼, 类, 在: x.在, 露: 法.写.get(x.名).露 });
    }
    认格();
    if (静.matches && !黑着) for (const g of 格们.values()) { g.等 = 0; g.开 = g.开要; g.亮 = g.亮要; }
    醒();
  }

  // —— 每一帧 ——
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), ctx = { camera, pointerRay: null };
  let 上回 = performance.now(), 帧 = 0, 动到 = 上回 + 1500, 画过了 = () => {};
  const 好了 = new Promise((行了) => { 画过了 = 行了; });
  const 醒 = () => { 动到 = performance.now() + 900; };
  function 走一帧(现在) {
    帧 = requestAnimationFrame(走一帧);
    if (停着 || !法) return;
    const dt = 走多少(没在看() ? 更稀 : 现在 < 动到 ? 0 : 稀, (现在 - 上回) / 1000);
    if (dt === null) return;
    上回 = 现在;
    看[0] = 挨(看[0], 看要[0], 6, dt); 看[1] = 挨(看[1], 看要[1], 6, dt);
    if (Math.abs(看[0] - 看要[0]) + Math.abs(看[1] - 看要[1]) > 0.2) 对镜头();
    if (!黑着) for (const g of 格们.values()) {
      if (g.等 > 0) { g.等 -= dt * 1000; 醒(); continue; }
      g.开 = 挨(g.开, g.开要, 9, dt); g.亮 = 挨(g.亮, g.亮要, 9, dt);
    }
    车 = 静.matches ? 车要 : 挨(车, 车要, 5, dt);
    砖.砌(法, 格们, 车);
    饰.摆(法);
    for (const 家 of 家们.values()) 站好(家, dt);
    if (现在 < 动到) renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
    画过了();
  }
  function 站好(家, dt) {
    if (家.搬) { 家.搬.t += dt * 1000; if (家.搬.t > 快 + 一起最多) 家.搬 = null; }
    家.人们.forEach((f, i) => {
      const 位 = 站哪(家.楼, 家.类, i), p = f.root.position, 大 = 位.比 * f.大小;
      let 比 = 大, 压 = false;
      if (家.拎着) { // 在手上：头一个跟着手，别的挂在后面一点
        const { x, y } = 家.拎着, k = 1 - Math.exp(-(i ? 9 - i * 2 : 26) * dt), z = 90;
        const 旁 = [0, 位.比 * 0.86, -位.比 * 0.86][i];
        p.x += (x + 旁 - p.x) * k; p.y += (y - 位.比 * 0.4 - p.y) * k; p.z += ((i ? z - 24 : z) - p.z) * Math.min(1, dt * 14);
        比 = 大 * 1.18;
      } else if (家.搬) {
        const k = Math.min(1, Math.max(0, (家.搬.t - i * 70) / 快)), e = 顺(k), 从 = 家.搬.从[i];
        p.set(从.x + (位.x - 从.x) * e, 从.y + (位.y - 从.y) * e + Math.sin(k * Math.PI) * 22, 从.z + (位.z - 从.z) * e + Math.sin(k * Math.PI) * 110);
        比 = 家.搬.从比[i] + (大 - 家.搬.从比[i]) * e;
        if (k >= 1 && !家.搬[`落${i}`]) { 家.搬[`落${i}`] = 压 = true; if (i === 家.人们.length - 1) setTimeout(() => { if (家.搬?.[`落${i}`]) 家.搬 = null; }); }
      } else p.set(位.x, 位.y, 位.z);
      f.root.visible = i <= 家.露 || !!家.拎着;
      f.root.scale.setScalar(比);
      if (压) { f.sqV -= 3; f.wobV += 0.9; }
      f.shadow.visible = !家.拎着 && !(家.搬 && p.z > -站 + 8);
      f.home.copy(p);
      f.update(dt, ctx);
      f.root.position.copy(p); // 小人自己会按「地面是平的」挪，这里由屋子说了算
      f.root.scale.setScalar(比);
    });
  }
  帧 = requestAnimationFrame(走一帧);

  // —— 眼睛跟着鼠标，屋子跟着偏一点；鼠标出了这一页，慢慢正回来 ——
  document.documentElement.addEventListener('pointerleave', () => { 看要 = [0, 0]; ctx.pointerRay = null; 醒(); });
  addEventListener('pointermove', (e) => {
    const r = host.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    const 在里 = x >= 0 && x <= 1 && y >= 0 && y <= 1;
    看要 = 在里 && !静.matches ? [(x - 0.5) * 900, (0.5 - y) * 560] : [0, 0];
    if (!在里) { ctx.pointerRay = null; return; }
    ndc.set(x * 2 - 1, 1 - y * 2);
    ray.setFromCamera(ndc, camera);
    ray.ray.origin.y -= 滚着; // 小人在地盘里，量的时候也按地盘的
    ctx.pointerRay = ray.ray;
    醒();
  });

  return {
    好了, 摆, 大小, 醒,
    亮相() { 黑着 = false; 醒(); },
    指(格) { 指着 = 格?.类 ? 格 : null; if (法 && 局) 认格(); 醒(); },
    电梯(楼) { if (法?.行.has(楼)) 车要 = 法.楼们.length - 1 - 法.楼们.indexOf(楼); 醒(); },
    // x、y 是楼里的坐标（y 从楼顶那头往下量）；手在正面，人在正面前头，挪到手看着的那一点上
    拎(名, x, y) {
      const 家 = 家们.get(名), k = (远 - 90) / 远, cx = 宽 / 2 + 看[0], cy = -高 / 2 + 看[1];
      const Y = -(y - 滚着);
      const 头回 = !家.拎着;
      家.拎着 = { x: cx + (x - cx) * k, y: cy + (Y - cy) * k - 滚着 };
      家.搬 = null;
      if (头回) { 认格(); for (const f of 家.人们) { f.wobV += 1.4; f.sqV += 1.6; } }
      醒();
    },
    放下(名) {
      const 家 = 家们.get(名);
      if (!家?.拎着) return;
      家.拎着 = null;
      家.搬 = { t: 0, 从: 家.人们.map((f) => f.root.position.clone()), 从比: 家.人们.map((f) => f.root.scale.x) };
      认格(); 醒();
    },
    蹦(名) { const f = 家们.get(名)?.人们[0]; if (f && !f.jump) { f.hop({ height: 0.16 }); 醒(); } },
    墙(fn) { 墙变 = fn; 对镜头(); },
    滚(y) { 滚着 = y; 地盘.position.y = y; 对镜头(); 醒(); },
    停(要) { 停着 = 要; 上回 = performance.now(); 醒(); },
    收() { cancelAnimationFrame(帧); renderer.dispose(); renderer.forceContextLoss(); },
    看看: { scene, camera, renderer, 家们, 格们 }, // 看的时候、量的时候用
  };
}

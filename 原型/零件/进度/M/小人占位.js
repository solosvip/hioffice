// 名字牌要躲开小人：座位上组长的脸、身子和头顶的「!」「✓」在屏幕上占哪几块（身子网格最外圈的几十个点投到屏幕上算框）。
// 全按「坐定在座位上」的样子算，不看他此刻在哪、也不读画面上那块正在晃的牌子：呼吸、走动、蹦的时候框都不动，
// 名字牌停稳了就一动不动，换了座位也不会还躲着老地方。
// 脸按身子中间那一块算，不跟着眼珠转（不然他一瞟，旁边的牌子就跟着挪）。
// 对外：
// createCrown(THREE, camera) → (小人) → 他这一刻头顶的轮廓在画面里多高（-1 底边 ～ 1 顶边），头顶的牌子照它挂
// createTop(THREE, camera) → (小人, 站哪, 朝哪, 多大) → 他坐定以后头顶在画面里多高。取景时问：顶没顶进「在等你」那一叠
// createSole(THREE, camera) → (小人) → 他这一刻脚底在画面里多高。指着他冒的小条，头顶上放不下时摆到这下面
// createEyes(THREE, camera) → (小人) → 两只眼睛在画面里哪儿 [[x, y], [x, y]]（-1～1），照「眼珠不动、身子朝着座位正面」算：眼珠跟着
//   鼠标转，拿实时的眼睛当「脸」，躲着脸的牌子会跟着鼠标来回跳
// girth(小人) → [身子最宽的地方离正中多远, 那儿有多高]（大小是 1 时；他转来转去、一呼一吸都不超出它）
// createFigureBlocks(THREE, camera, sizeOf) → (seats, W, H, { exact, gap }) → [{ l, r, t, b, of: 组 id, give, pts }]
//   gap    头顶的牌子挂在头顶轮廓上面几像素。有牌子的另给一个框（排在最前面；不带 of、give：谁的名字牌都不能压它）
//   exact：脸那个框另带 pts——他能转到的几个朝向下身上几百个点，判断牌子是不是真盖到了他（用到才算）
//   sizeOf(seat) 他坐定时放大几倍；give 是实在没地方时肯让压的先后（名字牌让位.js）。台上那组不要传进来，他的座位空着。
import { surfacePoint } from '../../../办公楼/shapes.js';

const SIDE = 0.18; // 脸和头顶那一截比身子两边各窄几成：小人是圆的，框的四个角是空的
const PAD = 1; // 框四周多留几像素：小人一呼一吸
const SWAY = 3; // 头顶牌子的框往下多留几像素：它跟着头顶的呼吸起伏（左右是算准的，不留）
const BREATH = 1.02; // 呼吸时身子最多胀出来这么多
const SAMPLES = 600; // 一个小人身上取多少个点
const TURN = 0.6; // 小人跟着眼神最多转这么多弧度（figure.js）：两头和正中各算一次，方身子转起来宽出来的也算上

const girths = new WeakMap();
export function girth({ body: { geometry } }) {
  if (!girths.has(geometry)) {
    const a = geometry.attributes.position;
    let most = 0, at = 0;
    for (let i = 0; i < a.count; i++) { const r = Math.hypot(a.getX(i), a.getZ(i)); if (r > most) { most = r; at = i; } }
    girths.set(geometry, [most * 1.02, a.getY(at)]);
  }
  return girths.get(geometry);
}

// 每画一帧、每个挂着牌子的人都要算一遍，所以要算得省：原来把他身上三万多个点一个个投到屏幕上，会场放着不动有一半的活在干这个（工单 36）。
// 最高处一定在身子朝上的那半边，只看那些点；几个变换先乘成一个，每个点只算它的高低。结果和逐点算的一样
export function createCrown(THREE, camera) {
  const upper = new WeakMap(), all = new THREE.Matrix4(); // upper：身子的形状 → 朝上那半边的点
  function points(geometry) {
    if (!upper.has(geometry)) {
      const { position: p, normal: n } = geometry.attributes, out = [];
      for (let i = 0; i < p.count; i++) if (n.getY(i) > 0) out.push(p.getX(i), p.getY(i), p.getZ(i));
      upper.set(geometry, new Float32Array(out));
    }
    return upper.get(geometry);
  }
  return ({ body }) => {
    body.updateWorldMatrix(true, false); // 刚搬过来、还没画过的人，站哪还没算
    const p = points(body.geometry);
    const m = all.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(body.matrixWorld).elements;
    let top = -1;
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i], y = p[i + 1], z = p[i + 2];
      top = Math.max(top, (m[1] * x + m[5] * y + m[9] * z + m[13]) / (m[3] * x + m[7] * y + m[11] * z + m[15]));
    }
    return top;
  };
}

// 朝 26 个方向各找一个最靠外的顶点：投出来的框和整个网格的差不到一两个像素
const DIRS = [], extremes = new WeakMap();
for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) DIRS.push([x, y, z]);
function outline(THREE, geometry) {
  let points = extremes.get(geometry);
  if (points) return points;
  const a = geometry.attributes.position;
  const picked = new Set(DIRS.map(([x, y, z]) => {
    let best = 0, far = -Infinity;
    for (let i = 0; i < a.count; i++) {
      const d = x * a.getX(i) + y * a.getY(i) + z * a.getZ(i);
      if (d > far) { far = d; best = i; }
    }
    return best;
  }));
  points = [...picked].map((i) => new THREE.Vector3().fromBufferAttribute(a, i));
  extremes.set(geometry, points);
  return points;
}

export function createTop(THREE, camera) {
  const v = new THREE.Vector3(), pose = new THREE.Matrix4(), turn = new THREE.Quaternion(), grow = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  return ({ body }, at, yaw, size) => {
    body.updateMatrix();
    pose.compose(at, turn.setFromAxisAngle(UP, yaw), grow.setScalar(size * BREATH)).multiply(body.matrix);
    return Math.max(...outline(THREE, body.geometry).map((p) => v.copy(p).applyMatrix4(pose).project(camera).y));
  };
}

export function createEyes(THREE, camera) {
  const rest = new WeakMap(), UP = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), pose = new THREE.Matrix4(), turn = new THREE.Quaternion();
  function local({ shape, eyeStyle }) { // 眼珠不动时两只眼睛在身子上的位置：照 figure.js 的 placeEyes
    if (!rest.has(shape)) {
      const { pitch, spread } = shape.face, n = new THREE.Vector3();
      rest.set(shape, [-1, 1].map((side) => {
        const yaw = side * spread * (eyeStyle === 'pill' ? 1.3 : 1), at = new THREE.Vector3();
        surfacePoint(shape, new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)), at, n);
        return at;
      }));
    }
    return rest.get(shape);
  }
  return (f) => {
    pose.compose(f.root.position, turn.setFromAxisAngle(UP, f.baseYaw), f.root.scale);
    return local(f).map((p) => { v.copy(p).applyMatrix4(pose).project(camera); return [v.x, v.y]; });
  };
}

export function createSole(THREE, camera) {
  const v = new THREE.Vector3();
  return ({ body }) => {
    body.updateWorldMatrix(true, false);
    return Math.min(...outline(THREE, body.geometry).map((p) => v.copy(p).applyMatrix4(body.matrixWorld).project(camera).y));
  };
}

export function createFigureBlocks(THREE, camera, sizeOf) {
  const v = new THREE.Vector3(), head = new THREE.Vector3();
  const pose = new THREE.Matrix4(), turn = new THREE.Quaternion(), grow = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const screen = (p, W, H) => { v.copy(p).applyMatrix4(pose).project(camera); return [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H]; };
  function sample(s, W, H) {
    const { body } = s.boss;
    const a = body.geometry.attributes.position, step = Math.max(1, Math.floor(a.count / SAMPLES)), at = new THREE.Vector3(), out = [];
    body.updateMatrix();
    for (const yaw of [s.yaw - TURN, s.yaw, s.yaw + TURN]) {
      pose.compose(s.pos, turn.setFromAxisAngle(UP, yaw), grow.setScalar(sizeOf(s) * BREATH)).multiply(body.matrix);
      for (let i = 0; i < a.count; i += step) out.push(screen(at.fromBufferAttribute(a, i), W, H));
    }
    return out;
  }
  const withPts = (box, make) => { let pts; return Object.defineProperty(box, 'pts', { get: () => (pts ??= make()) }); };
  // 头顶牌子占的框：左右对准头顶正中，底边在头顶轮廓（top）上面 gap 像素（名字牌.js 的 badge 就这么挂）
  function sign(s, W, H, top, gap) {
    const el = s.boss.badge.visible && s.boss.badgeEl, w = el ? el.offsetWidth : 0;
    if (!w) return [];
    // 画面有透视：挂得越高，横坐标越偏。按它实际挂的那个高度算
    const [x0, y0] = screen(head.set(0, s.boss.shape.top, 0), W, H), [x1, y1] = screen(head.setY(s.boss.shape.top + 1), W, H);
    const b = top - gap, x = x0 + ((x1 - x0) * (b - y0)) / (y1 - y0 || 1);
    return [{ l: x - w / 2, r: x + w / 2, t: b - el.offsetHeight - PAD, b: b + SWAY }];
  }
  function measure(s, W, H, exact, gap) {
    const size = sizeOf(s), points = outline(THREE, s.boss.body.geometry);
    let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity;
    for (const yaw of [s.yaw - TURN, s.yaw, s.yaw + TURN]) {
      pose.compose(s.pos, turn.setFromAxisAngle(UP, yaw), grow.setScalar(size));
      for (const p of points) {
        const [x, y] = screen(p, W, H);
        l = Math.min(l, x - PAD); r = Math.max(r, x + PAD); t = Math.min(t, y - PAD); b = Math.max(b, y + PAD);
      }
    }
    const side = SIDE * (r - l), h = b - t, of = s.g.id;
    return [
      ...sign(s, W, H, t + PAD, gap),
      exact ? withPts({ l: l + side, r: r - side, t: t + 0.25 * h, b: t + 0.75 * h, of, give: 1 }, () => sample(s, W, H))
        : { l: l + side, r: r - side, t: t + 0.25 * h, b: t + 0.75 * h, of, give: 1 },
      { l, r, t: t + 0.15 * h, b: b - 0.1 * h, of, give: 2 },
      { l: l + side, r: r - side, t, b, of, give: 2 },
    ];
  }
  return (seats, W, H, { exact = false, gap = 0 } = {}) => seats.flatMap((s) => measure(s, W, H, exact, gap));
}

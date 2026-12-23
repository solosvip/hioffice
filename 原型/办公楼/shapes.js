// 小人的身体形状。每种形状都用一条处处平滑的公式 F(x,y,z) 描述（F<0 在身体里，F=0 是表面）：
// 表面点沿方向二分查找，朝向（法线）直接由公式求导——所以没有拼接缝，弯曲程度处处连续，转起来看不到棱线。
// 眼睛贴表面也用同一条公式。
import * as THREE from 'three';

// —— 公式里用到的小工具 ——
// 底部压平：底部那一圈稍微变宽，坐得稳；是光滑的多项式，不会产生折线
const bottomFlat = (yh, g) => 1 + g * ((1 - yh) / 2) ** 4;
// 旋转体：给出“半径平方关于高度的多项式” R(ŷ)，ŷ∈[-1,1]，b 是半高
// 超出上下两端一律算“外面”，防止多项式在身体外又变回正数
const revolve = (b, R) => (x, y, z) => {
  const h = y / b;
  return x * x + z * z - (Math.abs(h) >= 1 ? 1 - Math.abs(h) : R(h));
};
// 平滑最大值（log-sum-exp）：几个面平滑地合起来，转角处圆润且曲率连续
function softMax(terms, s) {
  let m = terms[0], sum = 0;
  for (const t of terms) if (t > m) m = t;
  for (const t of terms) sum += Math.exp(s * (t - m));
  return m + Math.log(sum) / s;
}
// 0→1 的平滑过渡（两阶导数都连续）
const smoother = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * t * (t * (t * 6 - 15) + 10); };

const DEFS = {
  sphere: {
    label: '正球',
    F: (x, y, z) => x * x + y * y + z * z - 0.25,
    face: { pitch: 0.12, spread: 0.3, size: 1.02, range: [0.82, 0.55] },
  },
  egg: {
    label: '蛋形',
    F: revolve(0.56, (h) => 0.42 ** 2 * (1 - h * h) * (1 - 0.22 * h) * bottomFlat(h, 0.18)),
    face: { pitch: 0.05, spread: 0.3, size: 1, range: [0.75, 0.5] },
  },
  dango: {
    label: '团子',
    F: revolve(0.49, (h) => 0.465 ** 2 * (1 - h * h) * (1 + 0.3 * h * h) * (1 - 0.06 * h) * bottomFlat(h, 0.32)),
    face: { pitch: 0.1, spread: 0.29, size: 1, range: [0.8, 0.5] },
  },
  mochi: {
    label: '麻薯',
    F: revolve(0.37, (h) => 0.56 ** 2 * (1 - h * h) * (1 + 0.55 * h * h) * (1 - 0.12 * h) * bottomFlat(h, 0.45)),
    face: { pitch: 0.2, spread: 0.25, size: 0.96, range: [0.75, 0.4] },
  },
  pill: {
    label: '高胶囊',
    F: revolve(0.6, (h) => 0.37 ** 2 * (1 - h ** 4)),
    face: { pitch: 0.12, spread: 0.26, size: 0.96, range: [0.4, 0.38] },
  },
  marshmallow: {
    label: '棉花糖',
    F: revolve(0.42, (h) => 0.43 ** 2 * (1 - h ** 8)),
    face: { pitch: 0.06, spread: 0.27, size: 0.98, range: [0.55, 0.42] },
  },
  cube: {
    // 超椭球：|x/a|^n + |y/b|^n + |z/c|^n = 1，n 越大越方
    label: '方糖',
    F: (x, y, z) => {
      const n = 4.6;
      return Math.pow(Math.abs(x / 0.44) ** n + Math.abs(y / 0.46) ** n + Math.abs(z / 0.41) ** n, 1 / n) - 1;
    },
    face: { pitch: 0.06, spread: 0.23, size: 0.98, range: [0.36, 0.3] },
  },
  onigiri: {
    // 饭团：三个侧面 + 前后两个微鼓的面，平滑地合成一个圆角三角
    label: '饭团',
    F: (() => {
      const N = [0, 1, 2].map((i) => {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / 3;
        return [Math.cos(a), Math.sin(a)];
      });
      return (x, y, z) => {
        const r2 = x * x + y * y;
        return softMax([
          N[0][0] * x + N[0][1] * y - 0.4,
          N[1][0] * x + N[1][1] * y - 0.4,
          N[2][0] * x + N[2][1] * y - 0.4,
          z - 0.31 + 0.42 * r2,
          -z - 0.31 + 0.42 * r2,
        ], 8);
      };
    })(),
    face: { pitch: -0.12, spread: 0.32, size: 0.98, range: [0.5, 0.36] },
  },
  star: {
    // 软星：正面看是五个鼓鼓的软角，侧面像一块蓬松的饼干；中心附近把起伏渐渐收平，保证正脸处也是光滑的
    label: '软星',
    F: (x, y, z) => {
      const rho = Math.hypot(x, y);
      const phi = Math.atan2(x, y);
      const k = 0.15 * smoother(rho / 0.32);
      const r = 0.52 * (1 + k * Math.cos(5 * phi));
      return (rho / r) ** 2 + (z / 0.29) ** 2 - 1;
    },
    face: { pitch: 0.02, spread: 0.32, size: 0.94, range: [0.4, 0.3] },
  },
  drop: {
    // 水滴：底部圆鼓鼓，顶上收成一个很小的圆头（不是尖）
    label: '水滴',
    F: revolve(0.55, (h) => 0.43 ** 2 * ((1 + h) * (1 - h) * (1.12 - h)) / 1.293 * bottomFlat(h, 0.3)),
    face: { pitch: -0.06, spread: 0.3, size: 0.96, range: [0.7, 0.4] },
  },
};

export const SHAPE_KEYS = Object.keys(DEFS);

// 沿方向 d 从中心往外找表面（二分 30 回），返回距离。near 是旁边那一点的距离：从它起步，几下就能把表面夹在 inner 和 outer 之间，
// 二分时落在夹缝外面的那些回，在里在外已经知道，不用再算公式。结果和每回都算一个数也不差（原型/零件/测试/会场画几帧.js 核对），十种全捏一遍少花三分之一多的时间
function radiusAlong(F, dx, dy, dz, near) {
  let inner = 0, outer = 1.8;
  const at = (r) => {
    const f = F(dx * r, dy * r, dz * r);
    if (f < 0) inner = Math.max(inner, r); else outer = Math.min(outer, r);
    return f;
  };
  let a = near, fa = at(a), b = near + (fa < 0 ? 0.01 : -0.01), fb = at(b);
  for (let i = 0; i < 6 && Math.abs(b - a) > 1e-8 && fb !== fa; i++) {
    const c = b - (fb * (b - a)) / (fb - fa); // 两点连一条直线，看它在哪儿穿过表面
    if (!(c > inner && c < outer)) break;
    a = b; fa = fb; b = c; fb = at(c);
  }
  at(fb < 0 ? b + 4e-9 : b - 4e-9); // 现在离表面极近，再往另一边探一下，两边就都夹住了
  let lo = 0, hi = 1.8;
  for (let i = 0; i < 30; i++) {
    const m = (lo + hi) / 2;
    if (m <= inner || (m < outer && F(dx * m, dy * m, dz * m) < 0)) lo = m; else hi = m;
  }
  return lo;
}

function gradient(F, x, y, z, out) {
  const e = 1e-4;
  return out.set(
    F(x + e, y, z) - F(x - e, y, z),
    F(x, y + e, z) - F(x, y - e, z),
    F(x, y, z + e) - F(x, y, z - e),
  ).normalize();
}

let grid = null; // 细分立方体，每种形状都从它的一份拷贝开始
function buildGeometry(F) {
  // 细分立方体投到表面上，网格疏密均匀
  grid ??= new THREE.BoxGeometry(2, 2, 2, 56, 56, 56).deleteAttribute('uv');
  const g = grid.clone();
  const pos = g.attributes.position, nor = g.attributes.normal;
  const v = new THREE.Vector3(), n = new THREE.Vector3();
  let r = 0.5;
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    r = radiusAlong(F, v.x, v.y, v.z, r);
    v.multiplyScalar(r);
    gradient(F, v.x, v.y, v.z, n);
    pos.setXYZ(i, v.x, v.y, v.z);
    nor.setXYZ(i, n.x, n.y, n.z);
  }
  return g;
}

const cache = new Map();
export function getShape(key) {
  if (!cache.has(key)) {
    const def = DEFS[key];
    const geometry = buildGeometry(def.F);
    geometry.computeBoundingBox();
    // 把底部放到地面上：身体坐标里 y=0 是脚底
    const lift = -geometry.boundingBox.min.y;
    geometry.translate(0, lift, 0);
    geometry.computeBoundingBox();
    const F = def.F;
    cache.set(key, {
      key,
      label: def.label,
      face: def.face,
      geometry,
      center: new THREE.Vector3(0, lift, 0),
      top: geometry.boundingBox.max.y,
      field: (p) => F(p.x, p.y - lift, p.z),
    });
  }
  return cache.get(key);
}

// 从身体中心沿某个方向找到表面上的点和朝外的方向（给眼睛用）
const tmp = new THREE.Vector3();
export function surfacePoint(shape, dir, outPoint, outNormal) {
  const c = shape.center;
  let lo = 0, hi = 1.8;
  for (let i = 0; i < 26; i++) {
    const mid = (lo + hi) / 2;
    tmp.copy(dir).multiplyScalar(mid).add(c);
    if (shape.field(tmp) < 0) lo = mid; else hi = mid;
  }
  outPoint.copy(dir).multiplyScalar(lo).add(c);
  const e = 0.002, f = shape.field, p = outPoint;
  outNormal.set(
    f(tmp.set(p.x + e, p.y, p.z)) - f(tmp.set(p.x - e, p.y, p.z)),
    f(tmp.set(p.x, p.y + e, p.z)) - f(tmp.set(p.x, p.y - e, p.z)),
    f(tmp.set(p.x, p.y, p.z + e)) - f(tmp.set(p.x, p.y, p.z - e)),
  ).normalize();
}

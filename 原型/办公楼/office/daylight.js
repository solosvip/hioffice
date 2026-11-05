// 一天里的光：只考虑从落地窗进来的光（楼是剖开的，顶上没有屋顶，但光不从顶上来）。
//   太阳在窗户那一侧：阳光斜着穿过玻璃，窗框的影子落在地上，随太阳的方位左右扫、随高度拉长缩短；
//   太阳转到楼背后：没有直射光，只剩窗外的天光；
//   早晚光偏暖、中午偏白；天黑后屋里的灯亮起来，最低留一层天光，小人的状态始终看得清。
// 对外：setupDaylight({ scene }) → { collect(root), apply(时刻) }；windowLight(太阳位置, 窗户朝向) 单独导出，方便测试
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { sunPosition } from './sun.js';
import { paintSky, paintFacade } from './shell.js';
import { ZONES, X0, Z0 } from './layout.js';

const DEG = Math.PI / 180;
const smooth = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const MAX_ELEV = 43; // 阳光最陡的角度：再陡就像从顶上照下来了，按这个封顶（也是原来调好的「白天」那一档）
const MIN_ELEV = 8;  // 最平的角度：太阳刚升起时影子会拉得无限长，按这个托底

// 窗户往外看朝哪个方位（从正北顺时针的度数）
export const FACINGS = { 南: 180, 西: 270, 北: 0, 东: 90 };

// 太阳位置 → 屋里的光。dir 指向光来的方向；day 天光有多亮（0 夜里 ~ 1 白天）；direct 有多少阳光直射进窗；warm 有多暖（低太阳）
export function windowLight({ azimuth, altitude }, facingDeg) {
  const alt = altitude / DEG;
  const bearing = azimuth / DEG + 180;                               // 换成从正北顺时针
  const rel = ((bearing - facingDeg + 540) % 360) - 180;             // 太阳偏离窗户正前方多少度：左负右正
  const side = 1 - smooth(Math.abs(rel), 65, 95);                    // 转到墙后面就照不进来
  const r = Math.max(-70, Math.min(70, rel)) * DEG;
  const e = Math.max(MIN_ELEV, Math.min(MAX_ELEV, alt)) * DEG;
  return {
    // 场景里窗户在 -z 那一面，往外看时右手是 +x
    dir: new THREE.Vector3(Math.sin(r) * Math.cos(e), Math.sin(e), -Math.cos(r) * Math.cos(e)),
    day: smooth(alt, -8, 10),
    direct: smooth(alt, -1, 8) * side,
    warm: 1 - smooth(alt, 2, 25),
  };
}
// 固定白天：原来调好的那一套
const FIXED = { dir: new THREE.Vector3(-7, 13, -12).normalize(), day: 1, direct: 1, warm: 0 };

// 窗外天空：按太阳高度在几档之间渐变（上、中、下三段）
const SKY = [
  [-12, ['#121a31', '#1b2643', '#283454']],  // 夜
  [-4, ['#34416c', '#8a789c', '#d99b7c']],   // 黎明 / 黄昏
  [3, ['#9db6d6', '#f1c7a4', '#f7dcc2']],    // 日出 / 日落
  [14, ['#cfe3f1', '#e7f1f6', '#f6f3ec']],   // 白天
];
const c1 = new THREE.Color(), c2 = new THREE.Color();
function skyAt(alt) {
  let i = SKY.findIndex(([a]) => alt < a);
  if (i === 0) return SKY[0][1];
  if (i < 0) return SKY[SKY.length - 1][1];
  const [a0, s0] = SKY[i - 1], [a1, s1] = SKY[i], t = (alt - a0) / (a1 - a0);
  return s0.map((c, k) => '#' + c1.set(c).lerp(c2.set(s1[k]), t).getHexString());
}

// 页面背景和下层玻璃也用这套天色：夜里、黎明黄昏照天色走；白天往原来的米白靠，保持清爽
const PAPER = ['#f6f5f2', '#f6f5f2', '#e9e7e2'];
const GLASS_TINT = new THREE.Color(0x6a7890);
function pageStops(sky, day) {
  return sky.map((c, k) => '#' + c1.set(c).lerp(c2.set(PAPER[k]), 0.6 * day).getHexString());
}

const SUN_DAY = new THREE.Color(0xfff0dc), SUN_LOW = new THREE.Color(0xffa867);
const SKY_DAY = new THREE.Color(0xffffff), SKY_NIGHT = new THREE.Color(0x8d9fcc);
const GROUND_DAY = new THREE.Color(0xcfc6b8), GROUND_NIGHT = new THREE.Color(0x5d6174);

export function setupDaylight({ scene, renderer }) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const hemi = new THREE.HemisphereLight(0xffffff, 0xcfc6b8, 0.72);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); // 4096 看不出更清楚，显卡的活是 4 倍
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 12, bottom: -12, near: 1, far: 50 });
  sun.shadow.radius = 6;
  sun.shadow.blurSamples = 16;
  sun.shadow.bias = -0.0003;
  scene.add(sun);
  // 镜头这边补一道不投影的柔光
  const fill = new THREE.DirectionalLight(0xf3f6ff, 0.42);
  fill.position.set(8, 9, 14);
  scene.add(fill);

  // 夜里的灯：长桌上方两盏、组长桌、沙发边的落地灯、茶水台、电梯厅，还有下面的几盏射灯；不投影，白天关着
  const T = ZONES.table, L = ZONES.lead, S = ZONES.lounge;
  const lamps = [
    [T.x - 1.5, 2.5, T.z, 9], [T.x + 1.5, 2.5, T.z, 9], [L.x, 2.4, L.z + 0.2, 8],
    [S.x + 0.8, 1.3, S.z - 1.2, 6], [X0 + 1.3, 2.4, Z0 + 2.2, 5], [X0 + 1.4, 2.4, 3.0, 5],
  ].map(([x, y, z, k]) => {
    const p = new THREE.PointLight(0xffd6a0, 0, 8, 2);
    p.position.set(x, y, z);
    p.userData.k = k;
    scene.add(p);
    return p;
  });
  // 射灯：只有光、不画灯具，往下打，边缘柔和散开；不投影，白天关着。
  // 窗边吧台三盏、站立圆桌一盏、休息区茶几一盏（都从吊顶打下来），两个电话间各一盏（装在亭子里面的顶上）
  const spot = ([x, y, z], [tx, ty, tz], k, angle = 0.55, range = 6) => {
    const s = new THREE.SpotLight(0xffd6a0, 0, range, angle, 0.85, 2);
    s.position.set(x, y, z);
    s.target.position.set(tx, ty, tz);
    s.userData.k = k;
    scene.add(s, s.target);
    lamps.push(s);
  };
  const B = ZONES.bar, bz = (B.z0 + B.z1) / 2, ST = ZONES.stand, BO = ZONES.booths;
  for (const t of [1 / 6, 1 / 2, 5 / 6]) {
    const x = B.x0 + (B.x1 - B.x0) * t;
    spot([x, 2.95, bz + 0.35], [x, 0.6, bz], 7);
  }
  spot([ST.x, 2.95, ST.z], [ST.x, 0, ST.z], 7, 0.5);
  spot([S.x, 2.95, S.z + 0.55], [S.x, 0, S.z + 0.55], 7, 0.5);
  for (const x of BO.xs) spot([x, BO.h - 0.16, BO.z], [x, 0, BO.z], 2.5, 0.55, 3);

  // 楼层里会发光的灯罩、灯带（不含屏幕）：夜里调亮。楼层换主题色重建后重新收一遍
  // 家具自己带的灯（比如组长桌的台灯）：灯上标了 userData.k，跟着家具走，也一起收进来夜里开。
  // 会动的灯（电梯轿厢里那盏）还要按自己的情况再调暗：这里把夜里该有的亮度记在 userData.lit，它乘上自己的 userData.dim
  let glows = [], ownLamps = [];
  function collect(root) {
    const seen = new Set();
    ownLamps = [];
    root.traverse((o) => {
      if (o.isLight && o.userData.k) { ownLamps.push(o); return; }
      const m = o.material;
      // 屏幕（自带发光贴图）不收；标了 userData.night 的（比如楼层号发光字）虽然有发光贴图也收进来
      if (!o.isMesh || !m?.emissive || (m.emissiveMap && !m.userData.night) || !(m.emissiveIntensity > 0) || seen.has(m)) return;
      seen.add(m);
      m.userData.base ??= m.emissiveIntensity;
    });
    glows = [...seen];
    if (last) apply(last);
  }

  let last = null;
  // when：{ fixed: true } 或 { date, lat, lng, facing }；返回这一刻的太阳高度（度）和算出的光
  function apply(when) {
    last = when;
    let L, alt;
    if (when.fixed) { L = FIXED; alt = 40; } else {
      const pos = sunPosition(when.date, when.lat, when.lng);
      alt = pos.altitude / DEG;
      L = windowLight(pos, FACINGS[when.facing] ?? 180);
    }
    const night = 1 - L.day;
    sun.position.copy(L.dir).multiplyScalar(19);
    sun.color.copy(SUN_DAY).lerp(SUN_LOW, L.warm);
    sun.intensity = 2.2 * L.direct;
    hemi.intensity = lerp(0.34, 0.72, L.day);
    hemi.color.copy(SKY_NIGHT).lerp(SKY_DAY, L.day);
    hemi.groundColor.copy(GROUND_NIGHT).lerp(GROUND_DAY, L.day);
    fill.intensity = lerp(0.2, 0.42, L.day);
    scene.environmentIntensity = lerp(0.14, 0.3, L.day);
    for (const p of lamps) p.intensity = p.userData.k * night;
    for (const p of ownLamps) { p.userData.lit = p.userData.k * night; p.intensity = p.userData.lit * (p.userData.dim ?? 1); }
    // 标了 night 的白天全灭、夜里才亮；其余的灯罩白天也微微亮着，夜里更亮
    for (const m of glows) m.emissiveIntensity = m.userData.base * (m.userData.night ? night : 1 + 1.4 * night);
    const sky = when.fixed ? SKY[SKY.length - 1][1] : skyAt(alt);
    const page = pageStops(sky, L.day);
    paintSky(sky);
    paintFacade(c1.set(page[2]).lerp(GLASS_TINT, 0.2).getHex());
    return { alt, page, ...L };
  }

  return { collect, apply };
}

// 家具：员工长桌（六个工位）、组长独立桌（带背柜和汇报位）、休息区、吊灯
import * as THREE from 'three';
import { C, mat, metal, glow, put, box, cyl, ball, group, rboxGeo, cylGeo, capGeo, torGeo, slabGeo, latheGeo, canvasTex, hex, roundRect } from './kit.js';
import { mug, notebook, books, deskLamp, succulent, leafyPlant, snakePlant } from './props.js';
import { proDisplay, macMini, magicKeyboard, magicTrackpad } from './apple.js';
import { ZONES, SEATS, LEAD_SEAT, DESK_H, SEAT_H, STOOL_TOP, RUG_TOP } from './layout.js';

// —— 办公椅：软坐垫、包边靠背、气压杆、五爪脚和五个小轮子 ——
export function chair(parent, x, z, ry, { color, big = false } = {}) {
  const k = big ? 1.18 : 1;
  const g = group(parent, x, RUG_TOP, z, ry); // 办公椅都摆在地毯上
  const frame = mat(C.graphite, { rough: 0.45 });
  const chrome = metal(0xd5d8dc, 0.25);
  const seatMat = mat(color, { rough: 0.85 });
  // 五爪脚：从中间的底座往外逐渐变细的扁脚，末端各一只双轮脚轮
  const L = 0.27 * k, legY = 0.085;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    const leg = group(g, 0, 0, 0, a);
    put(leg, cylGeo(0.013, 0.024, L, 8), frame, 0, legY, L / 2, { rx: Math.PI / 2, s: [1.35, 1, 0.7] });
    ball(leg, 1, frame, 0, legY, L, { s: [0.019, 0.011, 0.02] }); // 脚尖圆头
    caster(leg, L);
  }
  cyl(g, 0.05, 0.068, 0.05, frame, 0, legY - 0.025, 0);               // 底座
  cyl(g, 0.031, 0.034, 0.12 * k, frame, 0, legY + 0.02, 0);            // 气压杆的伸缩护套
  cyl(g, 0.02, 0.02, (SEAT_H - 0.2) * k, chrome, 0, legY + 0.12 * k, 0); // 露出来的一截气压杆
  box(g, 0.2, 0.04, 0.18, frame, 0, SEAT_H * k - 0.11, 0.02, 0.012);   // 坐垫下面的底盘
  // 坐垫：两层，下面一层是壳，上面一层软垫
  const sy = SEAT_H * k - 0.07;
  box(g, 0.5 * k, 0.05, 0.48 * k, frame, 0, sy, 0, 0.022);
  box(g, 0.5 * k, 0.07, 0.48 * k, seatMat, 0, sy + 0.04, 0.0, 0.035);
  // 靠背：在身后（-z），微微后仰
  const back = group(g, 0, sy + 0.08, -0.25 * k);
  back.rotation.x = -0.12;
  box(back, 0.05, 0.32 * k, 0.03, frame, 0, -0.06, -0.01, 0.012);
  if (!big) box(back, 0.48, 0.4, 0.07, seatMat, 0, 0.2, -0.02, 0.035);
  else {
    // 组长椅：高背，靠背是三条横向的软包，外面一层深色壳
    box(back, 0.6, 0.78, 0.05, frame, 0, 0.06, -0.06, 0.025);
    for (let i = 0; i < 3; i++) box(back, 0.54, 0.22, 0.08, seatMat, 0, 0.1 + i * 0.235, -0.01, 0.04);
  }
  return g;
}

// 双轮脚轮：脚尖下一根转轴，一个圆壳罩住两只小轮子
const CASTER = mat(0x1d1f23, { rough: 0.5 });
const WHEEL = mat(0x2c2f35, { rough: 0.35 });
function caster(leg, L) {
  cyl(leg, 0.007, 0.007, 0.03, CASTER, 0, 0.055, L);
  put(leg, rboxGeo(0.034, 0.03, 0.05, 0.012), CASTER, 0, 0.045, L + 0.012);
  for (const sx of [-1, 1]) put(leg, cylGeo(0.026, 0.026, 0.013, 16), WHEEL, sx * 0.022, 0.026, L + 0.014, { rz: Math.PI / 2 });
}

// —— 员工长桌：一整块橡木桌面，两头是包圆的 C 形桌腿；中间一道毛毡隔板，隔板顶上一条种着小植物的长花槽 ——
export function longTable(root, accent) {
  const T = ZONES.table;
  put(root, slabGeo(T.len + 1.6, T.wid + 3.4, 0.3, 0.018), mat(0xbdb8b0, { rough: 1 }), T.x, 0, T.z, { cast: false });
  put(root, slabGeo(T.len + 1.44, T.wid + 3.24, 0.24, 0.02), mat(0xd6d1c9, { rough: 1 }), T.x, RUG_TOP - 0.028, T.z, { cast: false });
  const g = group(root, T.x, 0, T.z);
  const top = mat(C.oak, { rough: 0.55 });
  const leg = mat(C.white, { rough: 0.5, metal: 0.1 });
  box(g, T.len, 0.06, T.wid, top, 0, DESK_H - 0.06, 0, 0.03);
  // 桌面封边一圈稍深的木色，显得有厚度
  box(g, T.len - 0.02, 0.012, T.wid - 0.02, mat(C.walnut, { rough: 0.6 }), 0, DESK_H - 0.072, 0, 0.005, { cast: false });
  for (const sx of [-1, 1]) {
    const lx = sx * (T.len / 2 - 0.3);
    box(g, 0.07, DESK_H - 0.1, T.wid - 0.3, leg, lx, 0.04, 0, 0.03);
    box(g, 0.12, 0.04, T.wid - 0.2, leg, lx, 0, 0, 0.02);
  }
  // 桌下的走线槽
  box(g, T.len - 0.8, 0.06, 0.16, mat(C.putty, { rough: 0.6 }), 0, DESK_H - 0.15, 0, 0.02, { cast: false });
  // 中间隔板 + 花槽
  box(g, T.len - 0.5, 0.3, 0.06, mat(accent.soft, { rough: 0.95 }), 0, DESK_H, 0, 0.025);
  box(g, T.len - 0.5, 0.1, 0.16, mat(C.white, { rough: 0.6 }), 0, DESK_H + 0.3, 0, 0.03);
  // 泥土比花槽顶面低一点，两个面不能叠在同一高度，否则转动时会闪
  box(g, T.len - 0.56, 0.01, 0.12, mat(0x6e5848, { rough: 1 }), 0, DESK_H + 0.37, 0, 0.005, { cast: false });
  // 花槽里一团团圆圆的小灌木，大小错落
  const bush = [mat(C.leaf, { rough: 0.7 }), mat(C.leafLight, { rough: 0.7 }), mat(C.leafDark, { rough: 0.7 })];
  for (let i = 0; i < 26; i++) {
    const px = -T.len / 2 + 0.38 + i * ((T.len - 0.76) / 25);
    const r = 0.05 + ((i * 37) % 5) * 0.008;
    ball(g, r, bush[(i * 7) % 3], px, DESK_H + 0.4 + r * 0.55, ((i * 13) % 3 - 1) * 0.02);
  }

  // 每个工位：XDR 屏、Mac mini、键盘触控板、杯子/本子/小盆栽轮流摆，椅子
  const extras = [
    (w, s) => mug(w, 0.42, DESK_H, 0.42 * s, [C.white, accent.main][s > 0 ? 1 : 0]),
    (w, s) => notebook(w, -0.45, DESK_H, 0.42 * s, accent.soft, 0.2),
    (w, s) => succulent(w, 0.48, DESK_H, 0.48 * s),
  ];
  SEATS.forEach((seat, i) => {
    const s = seat.z > T.z ? 1 : -1; // 1 = 靠镜头这边
    const ws = group(g, seat.x - T.x, 0, 0);
    // 屏幕放在靠隔板那一侧：离人远，面朝镜头那排小人的眼睛能从屏幕上方露出来
    const face = s > 0 ? 0 : Math.PI;
    proDisplay(ws, 0, DESK_H, s * 0.3, face, { kind: ['code', 'board', 'doc', 'chart', 'code', 'doc'][i], accent: accent.main });
    macMini(ws, -0.44, DESK_H, s * 0.2, face - 0.12); // 屏幕左边，不被杯子挡住
    // 触控板放在坐着的人的右手边：背对镜头那排右手是 +x，面朝镜头那排右手是 -x
    magicKeyboard(ws, -0.03 * s, DESK_H, s * 0.64, face);
    magicTrackpad(ws, 0.3 * s, DESK_H, s * 0.64, face);
    extras[i % 3](ws, s);
    if (i % 2 === 0) extras[(i + 1) % 3](ws, s);
    // 桌面上一块浅色桌垫
    box(ws, 1.05, 0.006, 0.42, mat(accent.soft, { rough: 0.95 }), 0, DESK_H, s * 0.66, 0.004, { cast: false });
    chair(root, seat.x, seat.z, seat.ry, { color: accent.main });
  });
  return g;
}

// —— 组长桌：胡桃木大桌面，一头是落地的整块桌腿，另一头是细金属腿；身后一组矮背柜；桌前两把访客椅，中间是汇报位 ——
export function leadArea(root, accent) {
  const L = ZONES.lead;
  // 地毯：圆角大方毯，压住这块区域
  put(root, slabGeo(4.6, 3.9, 0.3, 0.02), mat(accent.main, { rough: 1 }), L.x, 0, L.z + 0.55, { cast: false });
  put(root, slabGeo(4.5, 3.8, 0.26, 0.02), mat(accent.soft, { rough: 1 }), L.x, RUG_TOP - 0.028, L.z + 0.55, { cast: false });

  const g = group(root, L.x, 0, L.z);
  const w = 2.5, d = 1.05, top = DESK_H + 0.04;
  const wood = mat(C.walnut, { rough: 0.5 });
  box(g, w, 0.07, d, wood, 0, top - 0.07, 0, 0.03);
  box(g, 0.1, top - 0.07, d - 0.06, wood, -w / 2 + 0.08, 0, 0, 0.03);            // 整块桌腿
  box(g, w - 0.5, 0.36, 0.04, mat(C.walnutDark, { rough: 0.6 }), 0.1, top - 0.43, d / 2 - 0.18, 0.015); // 前挡板
  for (const sz of [-1, 1]) box(g, 0.045, top - 0.07, 0.045, metal(C.brass, 0.35), w / 2 - 0.1, 0, sz * (d / 2 - 0.1), 0.02);
  // 桌上：两台 XDR、Mac mini、键盘触控板、台灯、一摞书、一杯咖啡、名牌
  // 屏幕朝着坐在桌后的组长；名牌朝着来汇报的人
  proDisplay(g, -0.33, top, 0.2, Math.PI - 0.12, { w: 0.64, kind: 'board', accent: accent.main });
  proDisplay(g, 0.35, top, 0.2, Math.PI + 0.12, { w: 0.64, kind: 'chart', accent: accent.main });
  macMini(g, 0.92, top, 0.22, Math.PI + 0.2);
  magicKeyboard(g, 0.0, top, -0.2, Math.PI);
  magicTrackpad(g, -0.33, top, -0.2, Math.PI); // 组长面朝镜头坐，右手边是 -x
  deskLamp(g, -1.0, top, 0.05, 0.3); // 灯罩朝桌面中间、朝组长那边
  books(g, 0.95, top, -0.2, 3, Math.PI / 2, 9);
  mug(g, 0.62, top, -0.3, accent.main);
  notebook(g, -0.55, top, -0.25, accent.deep, 0.15);
  const plate = group(g, -0.05, top, 0.42);
  box(plate, 0.34, 0.08, 0.06, mat(C.white, { rough: 0.5 }), 0, 0, 0, 0.02, { rx: -0.35 });
  box(plate, 0.2, 0.012, 0.005, mat(accent.deep), 0, 0.045, 0.028, 0.002, { rx: -0.35, cast: false });

  chair(root, LEAD_SEAT.x, LEAD_SEAT.z, LEAD_SEAT.ry, { color: 0xb07a55, big: true });

  // 背柜：靠玻璃，四扇门，柜顶摆书、奖杯、相框和一盆虎尾兰
  const cz = L.z - 2.05;
  const cab = group(root, L.x, 0, cz);
  const cw = 3.4;
  box(cab, cw, 0.08, 0.48, mat(C.charcoal, { rough: 0.6 }), 0, 0, 0, 0.01);
  box(cab, cw, 0.52, 0.5, mat(C.white, { rough: 0.55 }), 0, 0.08, 0, 0.025);
  for (let i = 0; i < 4; i++) {
    const dx = -cw / 2 + cw / 8 + (i * cw) / 4;
    box(cab, cw / 4 - 0.025, 0.48, 0.02, mat(i % 3 ? C.oakLight : accent.soft, { rough: 0.6 }), dx, 0.1, 0.25, 0.012);
    box(cab, 0.02, 0.14, 0.025, metal(C.brass, 0.35), dx + (i % 2 ? -1 : 1) * (cw / 8 - 0.07), 0.3, 0.27, 0.008);
  }
  const cTop = 0.6;
  books(cab, -1.45, cTop, 0, 7, 0, 21);
  // 奖杯
  const cup = group(cab, -0.55, cTop, 0);
  box(cup, 0.14, 0.05, 0.14, mat(C.charcoal, { rough: 0.5 }), 0, 0, 0, 0.01);
  put(cup, latheGeo('trophy', [[0.012, 0], [0.012, 0.09], [0.05, 0.12], [0.075, 0.2], [0.07, 0.22], [0.0, 0.17]]), metal(C.brass, 0.25), 0, 0.05, 0);
  // 相框
  const frame = group(cab, 0.15, cTop, 0.02, 0.25);
  box(frame, 0.3, 0.24, 0.025, mat(C.white, { rough: 0.5 }), 0, 0, 0, 0.01, { rx: -0.15 });
  box(frame, 0.24, 0.18, 0.005, mat(0xa9c4dd, { rough: 0.8 }), 0, 0.03, 0.016, 0.003, { rx: -0.15, cast: false });
  snakePlant(cab, 1.25, cTop, 0, 0.75);

  // 访客椅：圆润的小扶手椅，一左一右；中间空出汇报位
  for (const sx of [-1, 1]) armchair(root, ZONES.report.x + sx * 1.0, ZONES.report.z, Math.PI + sx * 0.25, accent.main, 0.78);
}

// 小扶手椅 / 沙发单元：一整块软坐垫 + 包圆的靠背和扶手
function armchair(parent, x, z, ry, color, k = 1) {
  const g = group(parent, x, RUG_TOP, z, ry); // 访客椅和休息区的扶手椅都摆在地毯上
  const fabric = mat(color, { rough: 0.92 });
  const w = 0.82 * k, d = 0.76 * k;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(g, 0.02, 0.016, 0.1, mat(C.walnut, { rough: 0.5 }), sx * (w / 2 - 0.08), 0, sz * (d / 2 - 0.08));
  box(g, w, 0.18, d, fabric, 0, 0.1, 0, 0.08);
  box(g, w - 0.22, 0.09, d - 0.18, fabric, 0, 0.26, 0.05, 0.045);
  box(g, w, 0.36, 0.17, fabric, 0, 0.24, -d / 2 + 0.085, 0.08);
  for (const sx of [-1, 1]) box(g, 0.14, 0.2, d - 0.05, fabric, sx * (w / 2 - 0.07), 0.26, 0.02, 0.07);
  return g;
}

// —— 休息区：三人沙发、圆茶几、一把扶手椅、落地弧形灯、地毯、大叶绿植 ——
export function lounge(root, accent) {
  const Z = ZONES.lounge;
  put(root, slabGeo(4.6, 3.0, 1.2, 0.02), mat(C.fabric, { rough: 1 }), Z.x, RUG_TOP - 0.028, Z.z, { cast: false });
  // 沙发：靠后摆，面朝前（朝镜头），两边各一把扶手椅围出一个小圈
  const s = group(root, Z.x, RUG_TOP, Z.z - 0.85, 0);
  const fab = mat(C.warmWhite, { rough: 0.95 });
  const w = 2.5, d = 0.92;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(s, 0.025, 0.02, 0.1, mat(C.walnut, { rough: 0.5 }), sx * (w / 2 - 0.12), 0, sz * (d / 2 - 0.12));
  box(s, w, 0.2, d, fab, 0, 0.1, 0, 0.09);
  for (const sx of [-1, 0, 1]) box(s, (w - 0.3) / 3 - 0.02, 0.11, d - 0.2, fab, sx * ((w - 0.3) / 3), 0.28, 0.06, 0.05);
  box(s, w, 0.46, 0.2, fab, 0, 0.26, -d / 2 + 0.1, 0.09);
  for (const sx of [-1, 1]) box(s, 0.16, 0.26, d, fab, sx * (w / 2 - 0.08), 0.26, 0, 0.08);
  // 抱枕
  box(s, 0.34, 0.3, 0.1, mat(accent.main, { rough: 0.95 }), -0.72, 0.4, -0.22, 0.05, { rx: -0.25, rz: 0.12 });
  box(s, 0.3, 0.28, 0.1, mat(C.oakLight, { rough: 0.95 }), 0.75, 0.4, -0.22, 0.05, { rx: -0.25, rz: -0.1 });
  // 圆茶几：两层，上层摆杂志和一个托盘
  const t = group(root, Z.x, RUG_TOP, Z.z + 0.55);
  put(t, latheGeo('ctable', [[0, 0], [0.5, 0], [0.52, 0.02], [0.52, 0.04], [0, 0.04]], 48), mat(C.oak, { rough: 0.55 }), 0, 0.3, 0);
  put(t, cylGeo(0.05, 0.08, 0.3), mat(C.white, { rough: 0.5 }), 0, 0.15, 0);
  put(t, cylGeo(0.28, 0.3, 0.02), mat(C.white, { rough: 0.5 }), 0, 0.01, 0);
  box(t, 0.3, 0.015, 0.22, mat(0xe3a07c, { rough: 0.85 }), -0.15, 0.34, 0.1, 0.005, { ry: 0.3 });
  box(t, 0.28, 0.015, 0.2, mat(0x8fa9c9, { rough: 0.85 }), -0.12, 0.355, 0.08, 0.005, { ry: -0.15 });
  put(t, cylGeo(0.12, 0.11, 0.03), mat(C.charcoal, { rough: 0.5 }), 0.2, 0.355, -0.12);
  mug(t, 0.18, 0.385, -0.12, C.white);
  // 位置和 routes.js 里的“能坐的地方”对应（都按 ZONES.lounge 算），改相对位置要一起改
  armchair(root, Z.x - 1.65, Z.z + 0.55, Math.PI / 2, accent.main);
  armchair(root, Z.x + 1.65, Z.z + 0.55, -Math.PI / 2, C.oakLight);
  floorLamp(root, Z.x + 1.75, Z.z - 1.25);
  leafyPlant(root, Z.x + 2.85, 0, Z.z - 1.9, 0.85, 7);
}

function floorLamp(parent, x, z) {
  const g = group(parent, x, RUG_TOP, z); // 立在休息区地毯上
  put(g, cylGeo(0.16, 0.18, 0.04), mat(C.charcoal, { rough: 0.4 }), 0, 0.02, 0);
  // 灯杆：先直上，再用一段圆弧弯过去，灯罩垂在弧的末端
  const brass = metal(C.brass, 0.3);
  put(g, capGeo(0.016, 1.25), brass, 0, 0.68, 0);
  const R = 0.55, a = Math.PI * 0.78;
  put(g, torGeo(R, 0.016, a), brass, -R, 1.3, 0);
  const ex = -R + R * Math.cos(a), ey = 1.3 + R * Math.sin(a);
  put(g, capGeo(0.008, 0.12), brass, ex, ey - 0.06, 0);
  put(g, latheGeo('fshade', [[0.0, 0.2], [0.06, 0.19], [0.2, 0.05], [0.22, 0]]), mat(C.white, { rough: 0.5, side: THREE.DoubleSide }), ex, ey - 0.32, 0);
  put(g, cylGeo(0.16, 0.16, 0.004), glow(0xfff1d6, 1.1), ex, ey - 0.315, 0, { cast: false });
}

// —— 茶水台：沿核心筒的一排白色地柜、石材台面、咖啡机、热水壶、一排杯子、吊柜改成开放木搁板；尽头一台高冰箱 ——
export function pantry(root, accent, X0) {
  const P = ZONES.pantry;
  const len = P.z1 - P.z0, zc = (P.z0 + P.z1) / 2;
  const g = group(root, X0 + 0.33, 0, zc, Math.PI / 2); // 局部 +z 朝屋里
  const H = 0.92;
  box(g, len, 0.08, 0.6, mat(C.charcoal, { rough: 0.6 }), 0, 0, -0.02, 0.01);
  box(g, len, H - 0.12, 0.62, mat(C.white, { rough: 0.5 }), 0, 0.08, 0, 0.02);
  const n = 5;
  for (let i = 0; i < n; i++) {
    const dx = -len / 2 + (len / n) * (i + 0.5);
    box(g, len / n - 0.025, H - 0.2, 0.02, mat(C.white, { rough: 0.45 }), dx, 0.12, 0.31, 0.01);
    box(g, len / n - 0.3, 0.02, 0.02, metal(C.brass, 0.35), dx, H - 0.16, 0.33, 0.008);
  }
  box(g, len + 0.04, 0.05, 0.66, mat(C.stone, { rough: 0.3 }), 0, H - 0.04, 0.01, 0.012); // 台面
  // 背墙：一片竖向小砖
  const tile = canvasTex(256, 128, (c, W, Hh) => {
    c.fillStyle = '#dfe3e0'; c.fillRect(0, 0, W, Hh);
    c.fillStyle = hex(accent.soft);
    for (let x = 0; x < W; x += 16) for (let y = 0; y < Hh; y += 64) { roundRect(c, x + 1, y + 1, 14, 62, 3); c.fill(); }
  }, { repeat: [len / 0.8, 1] });
  const bs = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.7), new THREE.MeshStandardMaterial({ map: tile, roughness: 0.4 }));
  bs.position.set(0, H + 0.35, -0.3);
  bs.receiveShadow = true;
  g.add(bs);
  // 开放搁板：两层，摆罐子和杯子
  for (const [y, items] of [[H + 0.85, 'jar'], [H + 1.25, 'cup']]) {
    box(g, len - 0.2, 0.045, 0.26, mat(C.oak, { rough: 0.55 }), 0, y, -0.18, 0.012);
    for (let i = 0; i < 9; i++) {
      const x = -len / 2 + 0.35 + i * ((len - 0.7) / 8);
      if (items === 'jar') {
        put(g, cylGeo(0.06, 0.06, 0.16), new THREE.MeshPhysicalMaterial({ color: 0xeef4f2, roughness: 0.1, transparent: true, opacity: 0.5 }), x, y + 0.125, -0.18, { cast: false });
        put(g, cylGeo(0.05, 0.05, 0.08), mat([0x7a5236, 0xe9dcc0, 0xc59a63][i % 3], { rough: 0.9 }), x, y + 0.085, -0.18, { cast: false });
        put(g, cylGeo(0.064, 0.064, 0.025), mat(C.oak), x, y + 0.215, -0.18);
      } else mug(g, x, y + 0.022, -0.18, [C.white, accent.main, C.white, C.putty][i % 4]);
    }
  }
  // 台面上：咖啡机、热水壶、水槽、果盘
  const top = H;
  const cm = group(g, -len / 2 + 0.55, top, -0.05);
  box(cm, 0.42, 0.5, 0.4, mat(C.charcoal, { rough: 0.4 }), 0, 0, 0, 0.05);
  box(cm, 0.36, 0.06, 0.06, metal(0xd5d8dc, 0.25), 0, 0.36, 0.2, 0.02);
  box(cm, 0.3, 0.03, 0.18, metal(0xd5d8dc, 0.3), 0, 0.04, 0.16, 0.01);
  put(cm, rboxGeo(0.12, 0.05, 0.01, 0.01), glow(0x8fd3ff, 0.8), 0.08, 0.44, 0.205);
  for (let i = 0; i < 3; i++) put(cm, cylGeo(0.018, 0.018, 0.012), mat(C.white, { rough: 0.3 }), -0.1 + i * 0.05, 0.44, 0.205, { rx: Math.PI / 2 });
  mug(cm, 0, 0.055, 0.15, C.white);
  const kettle = group(g, -len / 2 + 1.1, top, -0.05);
  put(kettle, cylGeo(0.1, 0.11, 0.02), mat(C.charcoal), 0, 0.01, 0);
  put(kettle, latheGeo('kettle', [[0, 0], [0.1, 0], [0.105, 0.03], [0.09, 0.2], [0.05, 0.23], [0, 0.23]]), mat(C.white, { rough: 0.35 }), 0, 0.02, 0);
  put(kettle, torGeo(0.07, 0.014, Math.PI), mat(C.charcoal), -0.06, 0.14, 0, { rz: Math.PI / 2 });
  // 水槽和龙头
  const sinkX = len / 2 - 0.9;
  box(g, 0.6, 0.012, 0.4, metal(0xcfd2d6, 0.3), sinkX, top, 0.02, 0.05, { cast: false });
  const tap = group(g, sinkX, top, -0.22);
  put(tap, capGeo(0.018, 0.32), metal(0xdfe2e6, 0.2), 0, 0.17, 0);
  put(tap, torGeo(0.1, 0.018, Math.PI), metal(0xdfe2e6, 0.2), 0, 0.33, 0.1, { ry: Math.PI / 2 });
  const bowl = group(g, len / 2 - 0.28, top, 0.02);
  put(bowl, latheGeo('bowl', [[0, 0], [0.08, 0], [0.16, 0.06], [0.17, 0.08], [0.15, 0.08], [0.07, 0.02], [0, 0.02]]), mat(C.white, { rough: 0.4 }), 0, 0, 0);
  [[0xf1c347, 0.05, 0], [0xec7d52, -0.05, 0.03], [0x9cc25c, 0, -0.06]].forEach(([c, x, z]) => ball(bowl, 0.055, mat(c, { rough: 0.5 }), x, 0.09, z));

  // 冰箱：高柜，整面不锈钢，一条竖拉手
  const F = ZONES.fridge;
  const fr = group(root, X0 + 0.38, 0, F.z, Math.PI / 2);
  box(fr, 0.8, 2.1, 0.7, mat(0xe9eaec, { metal: 0.35, rough: 0.35 }), 0, 0, 0, 0.04);
  box(fr, 0.025, 0.9, 0.04, metal(0xa7abb1, 0.25), 0.3, 0.9, 0.36, 0.012);
  box(fr, 0.79, 0.006, 0.01, mat(0x9fa3a9), 0, 1.25, 0.351, 0.002, { cast: false });
}

// —— 电话间：写字楼里给人单独打电话、开小会的玻璃小亭子。四面玻璃，顶上一块发光的顶板，里面一张高凳和一条小台面 ——
export function phoneBooth(root, accent, x, z, ry = 0) {
  const g = group(root, x, 0, z, ry);
  const w = 1.25, d = 1.15, h = ZONES.booths.h;
  const frame = mat(C.graphite, { rough: 0.45 });
  box(g, w, 0.08, d, frame, 0, 0, 0, 0.03);                 // 底座
  box(g, w, 0.1, d, mat(C.white, { rough: 0.5 }), 0, h - 0.1, 0, 0.03); // 顶盖
  box(g, w + 0.004, 0.02, d + 0.004, frame, 0, h - 0.12, 0, 0.006);
  put(g, rboxGeo(w - 0.12, 0.01, d - 0.12, 0.004), glow(0xfff6e6, 0.9), 0, h - 0.125, 0, { cast: false });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.035, h - 0.18, 0.035, frame, sx * (w / 2 - 0.018), 0.08, sz * (d / 2 - 0.018), 0.012);
  // 背墙：一整块毛毡吸音板
  box(g, w - 0.06, h - 0.2, 0.05, mat(accent.soft, { rough: 1 }), 0, 0.08, -d / 2 + 0.04, 0.02);
  // 三面玻璃（正面是门，带一根竖拉手）
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xeaf4f6, roughness: 0.05, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.5 });
  const gh = h - 0.2;
  const front = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.12, gh), glassMat);
  front.position.set(0, 0.08 + gh / 2, d / 2 - 0.03);
  g.add(front);
  for (const sx of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.PlaneGeometry(d - 0.12, gh), glassMat);
    side.position.set(sx * (w / 2 - 0.03), 0.08 + gh / 2, 0);
    side.rotation.y = Math.PI / 2;
    g.add(side);
  }
  box(g, 0.025, 0.5, 0.03, metal(C.brass, 0.3), w / 2 - 0.2, 0.85, d / 2 - 0.0, 0.01);
  // 门上一条磨砂腰线，写字楼玻璃门的防撞标识
  box(g, w - 0.14, 0.06, 0.004, mat(0xffffff, { rough: 0.9, transparent: true, opacity: 0.7 }), 0, 1.1, d / 2 - 0.025, 0.002, { cast: false });
  // 台面、高凳、一盏小灯
  box(g, w - 0.2, 0.04, 0.3, mat(C.oak, { rough: 0.55 }), 0, 0.92, -d / 2 + 0.22, 0.012);
  const stool = group(g, 0, 0, 0.12);
  put(stool, cylGeo(0.17, 0.2, 0.02), mat(C.charcoal), 0, 0.01, 0);
  cyl(stool, 0.02, 0.02, 0.5, metal(0xd5d8dc, 0.25), 0, 0.02, 0);
  put(stool, latheGeo('stool', [[0, 0], [0.18, 0], [0.2, 0.03], [0.19, 0.07], [0, 0.08]]), mat(accent.main, { rough: 0.85 }), 0, 0.5, 0);
  mug(g, 0.35, 0.96, -d / 2 + 0.22, C.white);
  return g;
}

// —— 站立小圆桌：一根细腿的高桌，三把高凳，给小人站着聊两句 ——
export function standTable(root, accent) {
  const S = ZONES.stand;
  const g = group(root, S.x, 0, S.z);
  put(g, cylGeo(0.24, 0.26, 0.025), mat(C.charcoal, { rough: 0.5 }), 0, 0.012, 0);
  cyl(g, 0.03, 0.03, 0.95, metal(0xd5d8dc, 0.25), 0, 0.02, 0);
  const R = S.top;
  put(g, latheGeo('stable', [[0, 0], [R - 0.02, 0], [R, 0.02], [R, 0.045], [0, 0.045]], 48), mat(C.white, { rough: 0.4 }), 0, 0.97, 0);
  mug(g, 0.1, 1.015, -0.08, accent.main);
  S.angles.forEach((a) => {
    const x = Math.cos(a) * S.r, z = Math.sin(a) * S.r;
    stool(g, x, z, accent.main, Math.atan2(-x, -z)); // 面朝桌子
  });
}

// 高脚凳：浅碗形软座、后面一圈矮靠背，四根往外微斜的橡木细腿，腿间一圈木横档；坐垫顶面在 STOOL_TOP。
// ry 是坐的人面朝的方向，靠背在身后
const LEG_WOOD = mat(C.oak, { rough: 0.55 }); // 和员工长桌桌面同一种木头
export function stool(parent, x, z, color, ry = 0) {
  const st = group(parent, x, 0, z, ry);
  const seatMat = mat(color, { rough: 0.88 });
  const under = STOOL_TOP - 0.085;               // 座壳底面
  // 四根腿：上端收在座下（离中心 0.11），下端张开到 0.19
  const rIn = 0.11, rOut = 0.19, tilt = Math.atan2(rOut - rIn, under), len = Math.hypot(rOut - rIn, under);
  for (let i = 0; i < 4; i++) {
    const leg = group(st, 0, 0, 0, Math.PI / 4 + (i * Math.PI) / 2);
    put(leg, cylGeo(0.016, 0.012, len, 10), LEG_WOOD, 0, under / 2, (rIn + rOut) / 2, { rx: -tilt }); // 上端往里收
  }
  // 腿间横档：离地 0.24 一圈方框，正好搭在四根腿上
  const hy = 0.24, rr = rOut - (rOut - rIn) * (hy / under), side = rr * Math.SQRT2, off = rr / Math.SQRT2;
  for (const [bx, bz, w, d] of [[0, off, side, 0.016], [0, -off, side, 0.016], [off, 0, 0.016, side], [-off, 0, 0.016, side]]) box(st, w, 0.016, d, LEG_WOOD, bx, hy, bz, 0.006);
  // 座壳和软垫
  put(st, cylGeo(0.17, 0.15, 0.025, 32), LEG_WOOD, 0, under + 0.012, 0);
  put(st, latheGeo('stoolSeat', [[0, 0], [0.18, 0], [0.205, 0.025], [0.2, 0.06], [0.17, 0.062], [0, 0.055]]), seatMat, 0, under + 0.022, 0);
  // 矮靠背：沿座垫后沿一段包圆的软边，绕身后大半圈。转角是算过的：圆环弧放平后弧中点朝 +z，再转 A/2+90° 正好落到人身后（-z）
  const A = Math.PI * 0.95, back = group(st, 0, STOOL_TOP + 0.03, 0, A / 2 + Math.PI / 2);
  put(back, torGeo(0.175, 0.03, A), seatMat, 0, 0, 0, { rx: Math.PI / 2, s: [1, 1, 1.9] });
  return st;
}

// —— 窗边观景吧台：一整块厚橡木台面（和员工长桌同一种木头），两头木板直接折到地面，中间一块往里缩的木板撑着；
//      夜里吊顶有三盏射灯往下打（灯光在 daylight.js，不画灯具）；四张高脚凳面朝窗外 ——
export function windowBar(root, accent) {
  const B = ZONES.bar;
  const len = B.x1 - B.x0, cx = (B.x0 + B.x1) / 2, d = B.z1 - B.z0, cz = (B.z0 + B.z1) / 2;
  const top = 1.02, th = 0.06;                                    // 台面顶面高度、台面厚度
  const wood = mat(C.oak, { rough: 0.55 });
  box(root, len, th, d, wood, cx, top - th, cz, 0.015);
  for (const sx of [-1, 1]) box(root, th, top - th, d, wood, cx + sx * (len / 2 - th / 2), 0, cz, 0.012); // 两头折下来的侧板
  box(root, 0.05, top - th, d * 0.45, wood, cx, 0, B.z0 + d * 0.25, 0.01);                                // 中间往里缩的撑板
  // 台面上：两个杯子、一盆小多肉、一本摊开的本子
  mug(root, B.x0 + 0.55, top, cz + 0.05, accent.main);
  mug(root, B.x1 - 1.3, top, cz - 0.02, C.white, 0.8);
  succulent(root, cx + 0.2, top, cz - 0.05, 7);
  notebook(root, B.x1 - 0.5, top, cz + 0.02, accent.soft, -0.25);
  B.seats.forEach((x) => stool(root, x, B.seatZ, accent.main, Math.PI)); // 面朝窗外
}

// 马蹄形里，分类圆牌离台多远按屏幕上看着的摆（用户 11-07：台后那块看着贴着台边，和两边那两块不协调）。
// 圆牌在屏幕上一直是那么大，可地上往外一步，在台后（镜头斜着看、离镜头远）看着比两边短得多，
// 所以每块都往外放到：从台边到圆牌中心，屏幕上看着和正左、正右一样长；挨到名字牌就往回收（不碰名字牌更要紧）。
// 窗口小、好几类又各只有一两个项目时，挨着的两块会叠上（v0.1.28）。照这个先后躲开，原来就不叠的一像素不动：
//   1. 照先后一块块放，撞上前面的就往外挪开，外面有名字牌挡着才往里，错成一前一后；
//   2. 还差几像素：两块各往自己那边让一点（离开自己那片的正中线，最多 SIDE 像素）；
//   3. 还不够：几块一起小一号，从头再来。
// 对外：placeBadges([{ phi, was }], { px, sizes, now, rIn, rSide, rMax, rStage, tags, wide, deep }) → { size, spots: [{ r, phi }] }
//   size   圆牌在屏幕上多大（直径，像素）；spots 每块离台中心多远（地上的距离）、在哪个方向
//   phi    自己那片的正中线在哪个方向（0 是台后）；was 上回放在多远（没有就不写）：往里躲过的不急着挪出去，不来回跳
//   sizes  圆牌能有多大，从大到小；now 眼下多大（没有就不写）：小一号的要多空出几像素才变回大的
//   px(v)  地上一点在画面里的像素 [x, y]；rIn 台边（分区的里沿）；rStage 台子光圈的外沿
//   rSide  正左、正右那样离台多远；rMax 最远放到哪；tags 名字牌在画面里的框
import * as THREE from 'three';
import { onGround } from './摆法.js';

const _v = new THREE.Vector3();
const STEP = 0.02, TURN = 0.01, TURNS = 12; // 一次试多远、多大的角度；往旁边最多让几回（夹在中间的会被两边来回推，不能推到停不下来）
const TAG_ROOM = 6, GAP = 8, SIDE = 10; // 离名字牌至少多远；两块圆牌之间想空出多远；往旁边最多让多远（像素）
const STEADY = 3; // 往里躲过的、小一号的，要多空出这么多像素才挪出去、才变回大的
const far = ([ax, ay], [bx, by]) => Math.hypot(bx - ax, by - ay);
const hit = ([x, y], tags, room) => tags.some((t) => far([Math.max(t.left - x, 0, x - t.right), Math.max(t.top - y, 0, y - t.bottom)], [0, 0]) < room);

export function placeBadges(badges, { sizes, now, ...opts }) {
  let got;
  for (const size of sizes) {
    const radius = size / 2 + TAG_ROOM, spots = [];
    for (const b of badges) spots.push({ phi: b.phi, r: along(b, spots, { ...opts, radius, apart: size + GAP }) });
    const need = size + (now < size ? STEADY : 1);
    got = { size, spots };
    if (aside(spots, { ...opts, radius, need })) break;
  }
  return got; // 最小的也躲不开：就用最小的
}

// 一块圆牌在自己那片的正中线上放多远。put 放好了的几块；radius 圆牌的半径（连离名字牌的那点空）；apart 两块的圆心想隔多远
function along({ phi, was }, put, { px, rIn, rSide, rMax, rStage, radius, apart, tags, wide, deep }) {
  const at = (r, p = phi) => px(onGround(_v, p, r, wide, deep));
  // 从台边往外到 r，屏幕上看着多长
  const len = (p, r) => far(at(rIn, p), at(r, p));
  const want = (len(Math.PI / 2, rSide) + len(-Math.PI / 2, rSide)) / 2;
  let lo = rIn, hi = rMax;
  for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (len(phi, m) < want) lo = m; else hi = m; }
  // 挨到名字牌：一点点往台子那边收
  let r = lo;
  while (r > rIn && hit(at(r), tags, radius)) r -= STEP;
  // 离放好了的那几块最近多远
  const others = put.map((s) => at(s.r, s.phi)), gap = (q) => { const c = at(q); return Math.min(Infinity, ...others.map((o) => far(o, c))); };
  if (gap(r) >= apart) return r;
  let best = r, room = gap(r);
  const better = (q) => { const g = gap(q); if (g > room) { best = q; room = g; } return room >= apart; };
  const free = radius + (was != null && was < r ? STEADY : 0);
  for (let q = r + STEP; q <= rMax && !hit(at(q), tags, free); q += STEP) if (better(q)) return best;
  // 往里最多到挨着台子的光圈，不盖住它
  const mid = px(_v.set(0, 0, 0)), rim = far(mid, px(onGround(_v, phi, rStage, 1, 1))) + apart / 2;
  for (let q = r - STEP; q >= rIn && far(mid, at(q)) >= rim; q -= STEP) if (better(q)) return best;
  return best; // 哪儿都不够：挑隔得最开的
}

// 圆心隔不到 need 像素的两块，各往自己那边让一点（直接改 spots 的 phi）；都够了才回 true
function aside(spots, { px, need, radius, tags, wide, deep }) {
  const at = ({ r, phi }) => px(onGround(_v, phi, r, wide, deep)), home = spots.map(at);
  const move = (i, by) => {
    const to = { ...spots[i], phi: spots[i].phi + by }, c = at(to);
    if (far(c, home[i]) > SIDE || (hit(c, tags, radius) && !hit(at(spots[i]), tags, radius))) return false;
    spots[i].phi = to.phi;
    return true;
  };
  const close = () => spots.flatMap((b, j) => spots.slice(0, j).flatMap((a, i) => (far(at(a), at(b)) < need ? [[i, j]] : [])));
  for (let k = 0; k < TURNS; k++) for (const [i, j] of close()) { move(i, -TURN); move(j, TURN); }
  return !close().length;
}

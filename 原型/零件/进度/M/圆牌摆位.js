// 马蹄形里，分类圆牌离台多远按屏幕上看着的摆（用户 11-07：台后那块看着贴着台边，和两边那两块不协调）。
// 圆牌在屏幕上一直是那么大，可地上往外一步，在台后（镜头斜着看、离镜头远）看着比两边短得多，
// 所以每块都往外放到：从台边到圆牌中心，屏幕上看着和正左、正右一样长；挨到名字牌就往回收（不碰名字牌更要紧）。
// 对外：badgeR({ px, phi, rIn, rSide, rMax, radius, tags, wide, deep }) → 这块圆牌离台中心多远（地上的距离）
//   px(v)  地上一点在画面里的像素 [x, y]；phi 圆牌在哪个方向（0 是台后）；rIn 台边（分区的里沿）
//   rSide  正左、正右那样离台多远；rMax 最远放到哪；radius 圆牌在屏幕上的半径（连留白）；tags 名字牌在画面里的框
import * as THREE from 'three';
import { onGround } from './摆法.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3();

export function badgeR({ px, phi, rIn, rSide, rMax, radius, tags, wide, deep }) {
  // 从台边往外到 r，屏幕上看着多长
  const len = (p, r) => {
    const [ax, ay] = px(onGround(_a, p, rIn, wide, deep)), [bx, by] = px(onGround(_b, p, r, wide, deep));
    return Math.hypot(bx - ax, by - ay);
  };
  const want = (len(Math.PI / 2, rSide) + len(-Math.PI / 2, rSide)) / 2;
  let lo = rIn, hi = rMax;
  for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (len(phi, m) < want) lo = m; else hi = m; }
  // 挨到名字牌：一点点往台子那边收
  const hits = (r) => {
    const [x, y] = px(onGround(_a, phi, r, wide, deep));
    return tags.some((t) => { const dx = Math.max(t.left - x, 0, x - t.right), dy = Math.max(t.top - y, 0, y - t.bottom); return dx * dx + dy * dy < radius * radius; });
  };
  let r = lo;
  while (r > rIn && hits(r)) r -= 0.02;
  return r;
}

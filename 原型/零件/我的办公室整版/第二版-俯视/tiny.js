// 俯视里的一个小人：胶囊身体、头顶前沿两只眼睛（从上往下看得出朝哪边）、脚下一圈状态色。
//   坐着：在自己桌前，干活时身子轻轻晃
//   溜达：空闲的人在屋里过道上走来走去
//   走路：沿着给的一串点走（屋外小路上的行人用）
// 对外：tiny(parent, { color, status }) → { g, ring, status, sit(x, z, ry), stroll(x0, x1, z), walkLoop(pts, speed), tick(dt, t) }
import * as THREE from 'three';
import { C, mat, glow, capGeo, sphGeo, torGeo, put } from '../../../办公楼/office/kit.js';

export const ST = { working: 0x23b26d, waiting: 0xf4a21f, done: 0x2f7cf6, idle: 0xb8bdc6, error: 0xef4d4d };
const R = 0.2, LEN = 0.22;     // 身体半径、中间直的那段
const SIT_Y = 0.3, STAND_Y = 0.12;
const WALK = 0.7;              // 走路多快（每秒）

export function tiny(parent, { color, status = null }) {
  const g = new THREE.Group(); parent.add(g);
  const body = new THREE.Group(); g.add(body);
  put(body, capGeo(R, LEN), mat(color, { rough: 0.62 }), 0, R + LEN / 2, 0);
  // 眼睛放在头顶靠前的地方：从正上方看是两个小黑点，看得出脸朝哪
  const top = R * 2 + LEN;
  for (const s of [-1, 1]) put(body, sphGeo(10), mat(C.charcoal), s * 0.07, top - 0.06, 0.13, { s: 0.032, cast: false });
  let ring = null;
  if (status) {
    ring = put(g, torGeo(0.34, 0.045), glow(ST[status], 1.0), 0, 0.09, 0, { rx: Math.PI / 2, cast: false });
  }
  const me = { g, body, ring, status, phase: Math.random() * 6.28, mode: 'still' };

  me.sit = (x, z, ry) => { me.mode = 'sit'; g.position.set(x, 0, z); g.rotation.y = ry; body.position.y = SIT_Y; };
  me.stroll = (x0, x1, z) => {
    me.mode = 'stroll'; Object.assign(me, { x0, x1, z, wait: Math.random() * 2, to: null });
    g.position.set(x0 + Math.random() * (x1 - x0), 0, z); body.position.y = STAND_Y;
  };
  me.walkLoop = (pts, speed = WALK) => {
    me.mode = 'loop'; Object.assign(me, { pts, speed, seg: 0, k: Math.random() });
    body.position.y = STAND_Y;
  };

  const face = (dx, dz) => { if (dx || dz) g.rotation.y = Math.atan2(dx, dz); };
  me.tick = (dt, t) => {
    if (me.mode === 'sit' && status === 'working') {
      body.position.y = SIT_Y + Math.abs(Math.sin(t * 5 + me.phase)) * 0.025;
      body.rotation.y = Math.sin(t * 0.9 + me.phase) * 0.12;
    }
    if (me.mode === 'stroll') {
      if (me.wait > 0) { me.wait -= dt; if (me.wait <= 0) me.to = me.x0 + Math.random() * (me.x1 - me.x0); }
      else if (me.to !== null) {
        const d = me.to - g.position.x, step = Math.sign(d) * Math.min(Math.abs(d), WALK * 0.7 * dt);
        g.position.x += step; face(step, 0);
        body.position.y = STAND_Y + Math.abs(Math.sin(t * 9)) * 0.03;
        if (Math.abs(d) < 0.01) { me.to = null; me.wait = 1.5 + Math.random() * 3; face(0, 1); }
      }
    }
    if (me.mode === 'loop') {
      const { pts } = me;
      const a = pts[me.seg], b = pts[(me.seg + 1) % pts.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      me.k += (me.speed * dt) / len;
      if (me.k >= 1) { me.k = 0; me.seg = (me.seg + 1) % pts.length; }
      g.position.set(a[0] + (b[0] - a[0]) * me.k, 0, a[1] + (b[1] - a[1]) * me.k);
      face(b[0] - a[0], b[1] - a[1]);
      body.position.y = STAND_Y + Math.abs(Math.sin(t * 9 + me.phase)) * 0.03;
    }
    // 等你的那圈一张一缩，出错的闪得快一点
    if (ring && (status === 'waiting' || status === 'error')) {
      const k = 1 + 0.18 * Math.sin(t * (status === 'error' ? 7 : 4) + me.phase);
      ring.scale.set(k, k, 1);
    }
  };
  g.userData.noMerge = true; // 会动，不拼进不动的大网格
  return me;
}

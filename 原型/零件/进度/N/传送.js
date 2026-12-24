// 传送：小人不走路，从脚下的门沉下去、从那头的门冒出来（用户 2026-12-24：点了不要跑过去，要传送门那种质感）。
// 一趟大约一秒：脚下的门转开 → 他轻轻一蹲、掉进去 → 一串光贴着地窜到那头 → 那头的门转开 → 他弹出来、落地压扁一下，门在他脚下合上，荡开一圈。
// 半路改主意（连着点了别人）：正往下掉的，直接从新的那头出来；刚冒头的，原地掉回去再走。不排队，也不会乱飞。
// 对外：造传送(THREE, stage, { 仰 }) → {
//   认(f)                 小人造好以后叫一次
//   地方({ 名, x, z, 朝, 大, 圈, 色 })   造一个能站人的地方（座位、舞台），x、z、大 随时能改，站在上面的人跟着挪；开 是它的门现在开到几成
//   站(f, 地方)           直接站好，没有动作
//   去(f, 地方)           传送过去
//   来(f, 地方, 等几秒)   头一回出场：从那儿的门里冒出来
//   走掉(f, 完了)         沉下去，不再出来
//   热身(地方)            门和流光先造好、编好着色，头一回传送才不卡
//   在(f)、要(f)          现在站在哪、要去哪；门里的时候 在 是空的
//   走(dt, 每米)          每帧，小人自己动完以后叫
//   动着 }
import { LEAD } from '../M/stage.js';
import { girth } from './身量.js';
import { 造门 } from './门.js';
import { 造流光 } from './流光.js';
import { 能穿门 } from './切身.js';

const 夹 = (v, a, b) => Math.min(b, Math.max(a, v)), 缓 = (k) => { k = 夹(k, 0, 1); return k * k * (3 - 2 * k); };
// 都按他自己多大算（乘上身高），大的小的看着一样快
const 蹲多久 = 0.1, 重 = 34, 起跳 = 2.1, 沉多深 = 1.85;   // 秒；米每秒每秒；掉进去之前轻轻一蹦的速度；沉到多深算没影了
const 冒重 = 30, 冒多高 = 0.4;                          // 冒出来时的重力、蹦到多高
const 光多久 = 0.17, 门隙 = 0.05;                       // 那串光走多久；门比他身子宽出多少（米）
const 弹硬 = 420, 弹阻 = 27;                            // 门开合的弹簧：开的时候冲过头一点点

export function 造传送(THREE, stage, { 仰 }) {
  const { scene } = stage, 人们 = new Map(), 地们 = new Set(), 流 = 造流光(THREE, scene);
  const 看 = new THREE.Vector3(0, -Math.sin(仰), -Math.cos(仰)), 静 = matchMedia('(prefers-reduced-motion: reduce)');

  function 认(f) {
    const { 参, 放掉 } = 能穿门(THREE, f);
    参.uSee.value.copy(看);
    人们.set(f, { f, 参, 放掉, 在: null, 要: null, 相: '站', t: 0, y: 0, vy: 0, 旋: 0, 拉: 0, 缩: 1, 等: 0, 完了: null });
  }
  function 地方(样) {
    const 地 = { 朝: 0, 大: 1, 圈: 0.46, 色: '#888', ...样, 开: 0, 开速: 0, 要开: false, 门: null, 门色: new THREE.Color(样.色), 半径: 样.圈 ?? 0.46 };
    地们.add(地);
    return 地;
  }
  const 拆 = (地) => { 地.门?.dispose(); 地们.delete(地); };
  const 宽 = (f, 地) => girth(f)[0] * 地.大 * (f.lead ? LEAD : 1);
  function 开门(地, f, 色) {
    地.门 ??= 造门(THREE, scene, { 仰 });
    地.要开 = true; 地.半径 = Math.max(地.圈, 宽(f, 地) + 门隙); 地.想色 = new THREE.Color(色);
    if (地.开 < 0.02) 地.门色.copy(地.想色);
  }
  const 关门 = (地) => { if (地?.要开) 地.要开 = false; };
  // 这扇门还有别人在用吗
  const 有人用 = (地, 不算) => [...人们.values()].some((p) => p !== 不算
    && ((p.在 === 地 && (p.相 === '蹲' || p.相 === '沉')) || (p.相 === '冒' && p.要 === 地 && p.y < 0.02 && p.vy > 0)));

  function 放(p, 地) { // 他就在这儿了：大小、朝向、位置都是这儿的
    const { f } = p;
    p.在 = 地; f.size = 地.大; f.baseYaw = f.yaw = 地.朝; f.home.set(地.x, 0, 地.z); f.root.position.set(地.x, p.y, 地.z);
  }
  const 色of = (p) => p.色 ?? p.要?.色 ?? p.在?.色 ?? '#888';
  function 站(f, 地) { const p = 人们.get(f); Object.assign(p, { 相: '站', y: 0, vy: 0, 旋: 0, 拉: 0, 缩: 1, 要: 地, 完了: null }); f.root.visible = true; 放(p, 地); }
  function 去(f, 地) {
    const p = 人们.get(f);
    if (p.要 === 地 && p.相 !== '走掉') return;
    if (静.matches) return 站(f, 地);
    p.要 = 地;
    if (p.相 === '站') { if (p.在 === 地) return; 起(p); }
    else if (p.相 === '冒') { p.相 = '沉'; 开门(p.在, f, 色of(p)); } // 刚冒头：原地掉回去
  }
  function 起(p) { const { f } = p; f.jump = null; f.path = null; f.hopper.position.y = 0; Object.assign(p, { 相: '蹲', t: 0 }); 开门(p.在, f, 色of(p)); }
  function 来(f, 地, 等 = 0) {
    const p = 人们.get(f);
    if (静.matches) return 站(f, 地);
    Object.assign(p, { 要: 地, 在: null, 相: '路上', 等, t: 0 }); f.root.visible = false; f.size = 地.大;
    f.home.set(地.x, 0, 地.z); f.root.position.set(地.x, -9, 地.z);
  }
  function 忘(f) { 人们.get(f)?.放掉(); 人们.delete(f); }
  function 走掉(f, 完了) {
    const p = 人们.get(f);
    p.完了 = 完了; p.要 = null;
    if (静.matches || !p.在) { f.root.visible = false; 忘(f); 完了?.(); return; }
    if (p.相 === '站') 起(p); else if (p.相 === '冒') { p.相 = '沉'; 开门(p.在, f, 色of(p)); }
  }

  function 走一个(p, dt) {
    const { f } = p, 身 = f.size * (f.lead ? LEAD : 1);
    p.t += dt;
    if (p.相 === '站') {
      p.拉 += (0 - p.拉) * (1 - Math.exp(-14 * dt));
      return;
    }
    if (p.相 === '蹲') { // 一蹲：门同时在脚下转开
      p.拉 = -0.2 * Math.sin((Math.PI / 2) * 夹(p.t / 蹲多久, 0, 1));
      if (p.t >= 蹲多久 && p.在.开 > 0.55) { p.相 = '沉'; p.vy = 起跳 * 身; p.在.门.溅(0.55, true); p.落地过 = false; }
      return;
    }
    if (p.相 === '沉') {
      const 原 = p.y;
      p.vy -= 重 * 身 * dt; p.y += p.vy * dt;
      const 深 = 夹(-p.y / (沉多深 * 身), 0, 1);
      p.拉 += (夹(-p.vy / 身 * 0.05, -0.1, 0.34) - p.拉) * (1 - Math.exp(-22 * dt));
      p.缩 = 1 - 0.34 * 缓(深); p.旋 += dt * (3 + 15 * 深);
      if (原 > -0.12 * 身 && p.y <= -0.12 * 身) p.在.门.溅(0.5, false);
      if (深 >= 1) {
        const 从 = p.在;
        关门(从); f.root.visible = false; p.在 = null;
        if (!p.要) { 忘(f); p.完了?.(); return; }
        const 秒 = 光多久 * 夹(Math.hypot(p.要.x - 从.x, p.要.z - 从.z) / 5, 0.7, 1.5);
        流.发({ 从, 到: p.要, 色: 色of(p), 秒 });
        Object.assign(p, { 相: '路上', t: 0, 等: 秒 * 0.8 });
      }
      return;
    }
    if (p.相 === '路上') {
      const 地 = p.要;
      if (p.t < p.等 || 有人用(地, p)) return;
      if (!地.要开 || p.开给 !== 地) { 开门(地, f, 色of(p)); p.开给 = 地; }
      if (地.开 < 0.62) return;
      p.开给 = null; f.root.visible = true; f.size = 地.大;
      const 大 = 地.大 * (f.lead ? LEAD : 1);
      p.y = -1.5 * 大; p.vy = Math.sqrt(2 * 冒重 * (1.5 + 冒多高)) * 大; p.相 = '冒'; p.旋 = -Math.PI * 1.5; p.缩 = 0.72; p.拉 = 0.3; p.出过 = false;
      放(p, 地);
      f.attentionUntil = f.t + 1.4;
      return;
    }
    // 冒：往上弹，出了地面门就准备合，落地压扁
    p.vy -= 冒重 * 身 * dt; p.y += p.vy * dt;
    p.缩 += (1 - p.缩) * (1 - Math.exp(-13 * dt));
    p.旋 += (0 - p.旋) * (1 - Math.exp(-9 * dt));
    p.拉 += (夹(p.vy / 身 * 0.034, -0.06, 0.3) - p.拉) * (1 - Math.exp(-24 * dt));
    if (!p.出过 && p.y > -0.35 * 身) { p.出过 = true; p.在.门.溅(1, false); }
    if (p.vy < 1.2 * 身 && p.y > 0) 关门(p.在);
    if (p.vy < 0 && p.y <= 0) {
      Object.assign(p, { 相: '站', y: 0, vy: 0, 缩: 1, 旋: 0 }); 关门(p.在);
      f.sqV -= 3.6; f.wobV += 0.9; p.在.门?.荡();
    }
  }

  function 开合(地, dt) {
    if (!地.门) return;
    const 目 = 地.要开 ? 1 : 0;
    if (地.要开 || 地.开 > 0) {
      地.开速 += (-弹硬 * (地.开 - 目) - 弹阻 * 地.开速) * dt; 地.开 += 地.开速 * dt;
      if (!地.要开 && 地.开 <= 0.02) { 地.开 = 0; 地.开速 = 0; }
    }
    if (地.想色) 地.门色.lerp(地.想色, 1 - Math.exp(-16 * dt));
    地.门.设({ x: 地.x, z: 地.z, 半径: 地.半径, 开: Math.max(0, 地.开), 色: 地.门色, 每米: 米 });
    地.门.走(dt);
  }

  let 米 = 84;
  function 走(dt, 每米) {
    米 = 每米;
    let 剩 = dt; // 一帧太长就拆成几小步，弹簧和抛物线才不会炸
    while (剩 > 1e-5) {
      const h = Math.min(剩, 1 / 90); 剩 -= h;
      for (const p of [...人们.values()]) 走一个(p, h);
      for (const 地 of 地们) 开合(地, h);
    }
    流.走(dt, 每米);
    for (const p of 人们.values()) 摆(p);
  }
  // 把这一刻的样子放到小人身上：在小人自己动完以后做，压在他原来的动作上面
  function 摆(p) {
    const { f, 参 } = p, 地 = p.在;
    if (!地) return;
    const 在动 = p.相 !== '站';
    f.root.position.set(地.x, p.y, 地.z);
    f.home.set(地.x, 0, 地.z); f.baseYaw = 地.朝;
    if (p.相 === '站') f.size = 地.大;
    f.root.scale.setScalar(地.大 * (f.lead ? LEAD : 1) * p.缩);
    if (p.旋) f.root.rotation.y += p.旋;
    if (Math.abs(p.拉) > 0.001) { const s = f.squash.scale, 细 = 1 / Math.sqrt(1 + p.拉); s.set(s.x * 细, s.y * (1 + p.拉), s.z * 细); }
    // 影子留在地上，门一开就没了
    const 大 = f.root.scale.x || 1;
    f.shadow.position.y = (0.003 - p.y) / 大;
    f.shadow.material.opacity *= 夹(1 - 地.开 * 1.4, 0, 1) * 夹(1 - Math.max(0, p.y) * 0.9, 0.2, 1);
    参.uCut.value.x = 在动 || 地.开 > 0.02 ? 1 : 0;
    参.uHole.value.set(地.x, 地.z, 地.半径 * Math.max(0, 地.开), 沉多深 * 大 * 0.8);
    if (地.门) 参.uGlow.value.copy(地.门.光);
  }
  return {
    认, 地方, 拆, 站, 去, 来, 走掉, 走,
    热身(地) { 地.门 ??= 造门(THREE, scene, { 仰 }); 流.备好(); stage.renderer.compile(scene, stage.camera); },
    在: (f) => 人们.get(f)?.在 ?? null, 要: (f) => 人们.get(f)?.要 ?? null, 相: (f) => 人们.get(f)?.相,
    设色(f, 色) { const p = 人们.get(f); if (p) p.色 = 色; },
    get 动着() { return 流.动着 || [...人们.values()].some((p) => p.相 !== '站' || Math.abs(p.拉) > 0.002) || [...地们].some((d) => d.门?.动着 || d.开 > 0); },
    dispose() { 流.dispose(); for (const d of 地们) d.门?.dispose(); for (const p of 人们.values()) p.放掉(); },
  };
}

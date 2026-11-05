// 拍完了：舞台上那个人怎么离开（打磨中，三种在「调一调」里挑）。每种都先高兴地跳一下、头顶冒出「✓ 你选的」。
//   back  开心回去干活：转身往远处跳走，越走越小
//   out   蹦出画面：几大步蹦出画面左边
//   pop   变成彩纸：压扁一下，「砰」地散成一把自己颜色的彩纸，落下来淡掉
// 对外：createLeave(stage) → leave(kind, f, label) → Promise（人已经从舞台上拿走）
import { CSS2DObject } from 'three/addons/CSS2DRenderer.js';

export function createLeave(stage) {
  const { THREE, scene } = stage;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // 头顶冒出「✓ 你选的」，往上飘、淡掉
  function bubble(f, label) {
    // 外层给 CSS2D 定位用（它会改外层的 transform），动画放在里层
    const el = document.createElement('div'), inner = document.createElement('span');
    inner.className = 'done-bubble';
    inner.textContent = `✓ ${label}`;
    el.append(inner);
    const o = new CSS2DObject(el);
    o.center.set(0.5, 1);
    o.position.set(f.root.position.x, f.shape.top * f.root.scale.y + 0.35, f.root.position.z);
    scene.add(o);
    setTimeout(() => { scene.remove(o); el.remove(); }, 1700);
  }

  // 彩纸：一把小方片，往外往上炸开，带重力、会翻转，慢慢淡掉
  const bits = new Set();
  const geo = new THREE.BoxGeometry(0.07, 0.07, 0.015);
  stage.onFrame((dt) => {
    for (const b of bits) {
      b.t += dt; b.v.y -= 7 * dt;
      b.m.position.addScaledVector(b.v, dt);
      if (b.m.position.y < 0.02) { b.m.position.y = 0.02; b.v.multiplyScalar(0.4); }
      b.m.rotation.x += b.spin * dt; b.m.rotation.z += b.spin * 0.7 * dt;
      b.m.material.opacity = Math.max(0, 1 - Math.max(0, b.t - 0.6) / 0.8);
      if (b.t > 1.4) { scene.remove(b.m); b.m.material.dispose(); bits.delete(b); }
    }
  });
  function confetti(at, hex, h) {
    const cols = [new THREE.Color(hex), new THREE.Color(hex).lerp(new THREE.Color(0xffffff), 0.5), new THREE.Color(0xffffff)];
    for (let i = 0; i < 46; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: cols[i % 3], transparent: true }));
      m.position.set(at.x, h * (0.3 + Math.random() * 0.6), at.z);
      const a = Math.random() * Math.PI * 2, s = 1.6 + Math.random() * 2.2;
      scene.add(m);
      bits.add({ m, t: 0, spin: 6 + Math.random() * 10, v: new THREE.Vector3(Math.cos(a) * s, 2.5 + Math.random() * 3, Math.sin(a) * s * 0.6) });
    }
  }

  return async function leave(kind, f, label) {
    f.far = null; // 不再按离舞台远近定大小
    f.labelObj.element.style.opacity = 0;
    f.react();
    bubble(f, label);
    await wait(560);
    f.path = null;
    if (kind === 'out') {
      stage.walkVia(f, [new THREE.Vector3(f.root.position.x - 7, 0, f.root.position.z + 0.6)], { step: 1.5, face: -Math.PI / 2 });
      await wait(2600);
    } else if (kind === 'pop') {
      f.sqV -= 4;
      await wait(160);
      confetti(f.root.position, f.body.material.color.getHex(), f.shape.top * f.root.scale.y);
      await stage.grow(f, 0.01, 110);
    } else {
      // 往左后方走，让开舞台和走上来的下一个人
      stage.walkVia(f, [new THREE.Vector3(f.root.position.x - 2.4, 0, f.root.position.z - 1.2), new THREE.Vector3(f.root.position.x - 6, 0, f.root.position.z - 4.5)], { step: 0.95, face: Math.PI });
      stage.grow(f, f.size * 0.4, 2000);
      await wait(2300);
      await stage.grow(f, 0.01, 260);
    }
    stage.remove(f);
  };
}

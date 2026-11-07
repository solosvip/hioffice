// 拍完了：舞台上那个人怎么离开（用户 2026-11-05 挑的「蹦出画面」）：
//   先高兴地跳一下、头顶冒出「✓ 你选的」，再几大步蹦出画面左边
// 对外：createLeave(stage) → leave(f, label) → Promise（人已经从舞台上拿走）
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

  return async function leave(f, label) {
    f.far = null; // 不再按离舞台远近定大小
    f.labelObj.element.style.opacity = 0;
    f.react();
    bubble(f, label);
    await wait(560);
    stage.walkVia(f, [new THREE.Vector3(f.root.position.x - 7, 0, f.root.position.z + 0.6)], { step: 1.5, face: -Math.PI / 2 });
    await wait(2600);
    stage.remove(f);
  };
}

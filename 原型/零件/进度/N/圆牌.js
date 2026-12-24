// 分类圆牌：一圈是这一类做到哪（和侧栏卡片的环同色同算法：做完的实心绿、正在做的淡绿、没做的灰），中间写类名（最多 4 个字）。
// 现在没人从它前面走过，不用再画进 3D，就是一个网页元素：字清楚，读屏读得到，停上去下面冒出精确的几成。
// 对外：造圆牌(名) → { el, 大（直径，像素）, 摆(x, y 圆心), 设({ 做完, 连在做 0～1, 说 }), 走(dt) 每帧 }
import { esc } from '../M/shell.js';

const 半 = 36.5, 周 = 2 * Math.PI * 半; // 按直径 84 画：环粗 7，外沿离边 2
export function 造圆牌(名) {
  const el = document.createElement('div');
  el.className = 'medal'; el.setAttribute('role', 'img');
  el.innerHTML = `<svg viewBox="0 0 84 84" aria-hidden="true"><circle class="m-0"/><circle class="m-1"/><circle class="m-2"/></svg>
    <b>${esc(名)}</b><span class="tip"></span>`;
  const [底, 淡, 亮] = el.querySelectorAll('circle');
  for (const c of [底, 淡, 亮]) for (const [k, v] of [['cx', 42], ['cy', 42], ['r', 半]]) c.setAttribute(k, v);
  let 现 = [0, 0], 要 = [0, 0], 大 = 0;
  const 画 = (c, k) => { c.style.strokeDasharray = `${周 * Math.min(1, k)} ${周}`; c.style.opacity = k > 0.001 ? 1 : 0; };
  画(淡, 0); 画(亮, 0);
  return {
    el,
    set 大(n) { if (n !== 大) { 大 = n; el.style.setProperty('--d', `${n}px`); el.style.setProperty('--k', n / 84); } },
    摆(x, y) { el.style.transform = `translate(${x - 大 / 2}px, ${y - 大 / 2}px)`; },
    设({ 做完, 连在做, 说 }) {
      要 = [做完, 连在做];
      el.setAttribute('aria-label', `${名}：${说}`); el.querySelector('.tip').textContent = 说;
    },
    走(dt) {
      if (Math.abs(现[0] - 要[0]) + Math.abs(现[1] - 要[1]) < 0.0005) return;
      const e = 1 - Math.exp(-2.5 * dt);
      现 = 现.map((v, i) => (Math.abs(要[i] - v) < 0.001 ? 要[i] : v + (要[i] - v) * e));
      画(亮, 现[0]); 画(淡, 现[1]);
    },
  };
}

// 底下冒一句，过一会儿自己走。能撤的跟一颗「撤销」，多留一会儿；手停在上面就不走。
// 冒一句(说, 撤) → (话, { 能撤, 秒 })   说：放这句话的那块（样子在 冒一句.css）；撤()：点了「撤销」
import { esc } from '../../共用/写法.js';

export function 冒一句(说, 撤) {
  let 走 = 0;
  const 收 = () => { 说.dataset.on = ''; }, 等 = (秒) => { clearTimeout(走); 走 = setTimeout(收, 秒 * 1000); };
  说.onpointerenter = () => clearTimeout(走);
  说.onpointerleave = () => 等(2);
  说.onclick = (e) => { if (e.target.closest('button')) 撤(); };
  return (话, { 能撤 = false, 秒 = 能撤 ? 6 : 2.4 } = {}) => {
    说.innerHTML = `<span>${esc(话)}</span>${能撤 ? '<button>撤销</button>' : ''}`;
    说.dataset.on = '1';
    说.style.animation = 'none'; void 说.offsetWidth; 说.style.animation = ''; // 又冒一句：重新弹一下
    等(秒);
  };
}

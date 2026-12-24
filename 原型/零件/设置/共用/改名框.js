// 在写着名字的地方当场改名：原来的字收起来，换成一个框。回车、点别处都算定，Esc 不改；起得不行，当场在底下说一句，框还开着。
//   改名框({ 牌, 原, 类, 局, 定 })
//     牌 装着名字的那块（不行的话写在它里头）；原 写着名字的那个元素；类 现在叫什么；局() 现在的局；定(新名字, 是不是按回车定的) 起好了
//   起个名(局) → 新开一类先叫什么（拖一个人过去就要开，等不及起名字）
import { esc } from '../../共用/写法.js';
import { 造 } from '../../共用/造.js';
import { 名字行 } from './楼类.js';

export function 改名框({ 牌, 原, 类, 局, 定 }) {
  if (!原 || 牌.querySelector('input')) return;
  const 框 = 造(`<input data-nodrag value="${esc(类)}" aria-label="这一类叫什么">`), 说 = 造('<p class="no-good" role="alert"></p>');
  let 完了 = false;
  const 量 = () => { 框.style.width = `calc(${Math.max(2, [...框.value].length)}em + 20px)`; }; // 间距例外：框跟着字数变宽
  const 收 = () => { 完了 = true; 框.remove(); 说.remove(); 原.hidden = false; };
  const 试 = (回车) => {
    let 新;
    try { 新 = 名字行(局(), 框.value, 类); } catch (e) { 说.textContent = e.message; 牌.append(说); 框.focus(); return; }
    收();
    if (新 !== 类) 定(新, 回车); else if (回车) 原.focus();
  };
  原.hidden = true; 原.after(框); 量();
  框.addEventListener('input', () => { 量(); 说.remove(); });
  框.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'Enter') { e.preventDefault(); 试(true); } // 不拦的话，焦点一交给招牌，同一下回车又把它点开了
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); 收(); 原.focus(); }
  });
  框.addEventListener('blur', () => {
    if (完了 || !框.isConnected) return; // 这一类被别处删了：框跟着没的
    try { 名字行(局(), 框.value, 类); 试(false); } catch { 收(); } // 点别处时名字不行：算了，不拦着
  });
  框.focus(); 框.select();
}

export function 起个名({ 类们 }) {
  let 名 = '新的一类';
  for (let i = 2; 类们.includes(名); i++) 名 = i < 10 ? `新一类${i}` : `新类${i}`;
  return 名;
}

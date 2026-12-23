// 一块小样从原地长大成完整的样子，再收回去。大块先和小样一模一样、叠在它上面，边长大边把里面换成完整的；小样一直在原处。
// 长大({ 小样们, 摆法, 变 }) → { 开(号), 收(), 开着(), 重摆(), 备好(号) }
//   小样们 { 号: 元素 }；摆法() 给现在的 摆()；变(号, 旧) 开着哪块变了就叫一声（没有是 null）
import { 五块, 装块 } from '../../../../我的办公室/五块.js';
import { 位 } from './摆.js';

const 顶 = 4, 底 = 16; // 上面多空一点，关闭叉不挨着字；它自己底下空 32，收掉一半，和左右一样是 16
const 开时 = 400, 收时 = 320, 猜高 = 520; // 猜高：还没报过多高时先照这个长
const 走 = 'cubic-bezier(0.2, 0.9, 0.3, 1)';       // 和令牌 --ease-move 一样；动画里引用不了令牌
const 不动 = matchMedia('(prefers-reduced-motion: reduce)');
const 叉 = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>';

export function 长大({ 小样们, 摆法, 变 }) {
  const 块们 = {};
  let 现 = null;

  function 造(号) {
    if (块们[号]) return 块们[号];
    const el = document.createElement('section'), 名 = 五块.find((x) => x.号 === 号).名;
    el.className = 'big'; el.dataset.id = 号; el.id = `big-${号}`; el.setAttribute('aria-label', 名);
    el.inert = true; el.style.visibility = 'hidden';
    el.innerHTML = `<div class="was" aria-hidden="true"></div><div class="whole"></div><button class="x" aria-label="收起${名}">${叉}</button>`;
    小样们[号].after(el); // 紧跟着它的小样：Tab 从小样接着走进大块里
    const 块 = 块们[号] = { 号, el, was: el.children[0], whole: el.children[1], x: el.children[2], 装: null, 淡着: new Map(), 到: null };
    量(块);
    块.x.onclick = 收;
    块.装 = 装块(块.whole, 号, { 最小: 块.到.最小, 报高() {
      const 前 = 块.到, 头一回 = !块.好了;
      块.好了 = true;
      量(块);
      if (现 === 号 && 头一回) 对换(块, 块.was, 块.whole);
      if (现 === 号 && 前.高 !== 块.到.高) 去(块, 块.到, 开时);
    } });
    return 块;
  }

  // 长大以后该在哪、多高：高度跟着里面走
  function 量(块) {
    const { 台, 站 } = 摆法(), 框高 = 块.好了 ? 块.装.框.getBoundingClientRect().height + 顶 - 底 : 猜高;
    const 到 = 块.到 = 位(台, 站, 小样们[块.号].getBoundingClientRect(), 框高);
    Object.assign(块.whole.style, { width: `${到.宽 / 到.比}px`, height: `${(到.最高 - 顶) / 到.比}px`, transform: 到.比 === 1 ? '' : `scale(${到.比})` });
    return 到;
  }

  // 在哪、多大、多圆都写成 样子.css 里登记过的几个数，那边每一步取整像素
  const 写 = ({ 左, 上, 宽, 高, 圆 = 24 }) => ({ '--bl': `${左}px`, '--bt': `${上}px`, '--bw': `${宽}px`, '--bh': `${高}px`, '--br': `${圆}px` });
  const 定在 = (el, 到) => { for (const [名, 值] of Object.entries(写(到))) el.style.setProperty(名, 值); };
  const 在哪 = (el) => { const r = el.getBoundingClientRect(); return { 左: r.left, 上: r.top, 宽: r.width, 高: r.height }; };

  // 从现在的样子走到「到」。正走到一半又变主意的，从半路接着走，不跳回去
  function 去(块, 到, 时, 从 = 在哪(块.el)) {
    const 圆 = 从.圆 ?? parseFloat(getComputedStyle(块.el).borderRadius);
    块.走着?.cancel();
    定在(块.el, 到);
    if (不动.matches) return Promise.resolve(true);
    const 这趟 = 块.走着 = 块.el.animate([写({ ...从, 圆 }), 写(到)], { duration: 时, easing: 走 });
    块.el.dataset.go = '';
    return 这趟.finished.then(() => { if (块.走着 === 这趟) 块.el.removeAttribute('data-go'); return true; }, () => false);
  }
  // 深浅也一样：从现在多深接着走
  function 淡(块, el, 到, 时, { 等 = 0, 怎么 = 'linear' } = {}) {
    const 从 = getComputedStyle(el).opacity;
    块.淡着.get(el)?.cancel();
    el.style.opacity = 到;
    if (!不动.matches) 块.淡着.set(el, el.animate([{ opacity: 从 }, { opacity: 到 }], { duration: 时, delay: 等, easing: 怎么, fill: 'backwards' }));
  }
  // 小样的样子和完整的样子对着换：一层出去、一层同时进来，加起来一直是满的。接着换的话中间会空一下，像闪了一下白
  function 对换(块, 出, 进) {
    淡(块, 出, 0, 120);
    淡(块, 进, 1, 160, { 怎么: 'ease-out' });
  }

  // 大块里先垫一份小样的样子，长大的头一下还是它
  function 垫(块) {
    const 原 = 小样们[块.号], 份 = 原.cloneNode(true), r = 原.getBoundingClientRect();
    份.querySelector('.hit').remove();
    份.classList.add('still');
    for (const x of 份.querySelectorAll('[id]')) x.removeAttribute('id');
    Object.assign(份.style, { width: `${r.width}px`, height: `${r.height}px` });
    块.was.replaceChildren(份);
    块.was.dataset.at = 摆法().站;
  }

  function 长(号) {
    const 块 = 造(号), 原 = 小样们[号], 藏着 = 块.el.style.visibility === 'hidden';
    const 到 = 量(块), 从 = 藏着 ? { ...在哪(原), 圆: 20 } : undefined;
    if (藏着) { 垫(块); 块.was.style.opacity = 1; 块.whole.style.opacity = 0; 块.x.style.opacity = 0; }
    去(块, 到, 开时, 从);
    Object.assign(块.el.style, { visibility: '', zIndex: 5 });
    块.el.inert = false;
    if (块.好了) 对换(块, 块.was, 块.whole); // 还没备好就先留着小样的样子，备好了再换
    淡(块, 块.x, 1, 200, { 等: 藏着 ? 160 : 0 });
  }

  async function 缩(号) {
    const 块 = 块们[号], 原 = 小样们[号];
    块.el.inert = true;
    块.el.style.zIndex = 4;
    if (getComputedStyle(块.was).opacity === '0') 垫(块); // 里面的字这会儿可能变了，照现在的再垫一份
    const 完 = 去(块, { ...在哪(原), 圆: 20 }, 收时);
    对换(块, 块.whole, 块.was);
    淡(块, 块.x, 0, 80);
    if (await 完 && 现 !== 号) 块.el.style.visibility = 'hidden'; // 半路又点开了就不藏
  }

  function 开(号) {
    if (现 === 号) return;
    const 旧 = 现;
    现 = 号;
    if (旧) 缩(旧);
    长(号);
    变(号, 旧);
  }
  function 收() {
    if (!现) return;
    const 旧 = 现;
    现 = null;
    缩(旧);
    变(null, 旧);
  }
  function 重摆() { // 窗口变了：开着的直接到位，藏着的先量好
    for (const 块 of Object.values(块们)) {
      量(块);
      if (现 === 块.号) { 块.走着?.cancel(); 块.el.removeAttribute('data-go'); 定在(块.el, 块.到); }
    }
  }
  return { 开, 收, 开着: () => 现, 重摆, 备好: 造 };
}

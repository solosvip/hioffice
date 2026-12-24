// 右下角的齿轮，和它叫出来的那一层（用户 2026-12-23 挑的 B「一栋楼」）。那一页自己在 零件/设置/B/，这里只管装、露、叫它亮相、收。
// 设置层({ 齿, 层, 开关 }) → { 开着(要) }。开关：点齿轮时叫它；开还是关、关了回哪一页，由 main.js 定。
// 和那一页怎么说话：它黑着灯画好了发 { 设置: '好了' }；露出来的那一刻给它发 { 设置: '亮相' }，它才从下往上一层层亮。
import { 装设置 } from './五块.js';

const 收多久 = 420;       // 淡掉 280、同时往下落 16 用 420（设置.css），走完才把框拿掉
const 路过多久拿掉 = 1000; // 手只是路过齿轮：装好的那张过一会儿拿掉，不空占着

const 齿轮图 = (() => { // 八个齿：外沿、内沿轮着走一圈
  const 点 = (r, a) => `${(12 + r * Math.cos(a)).toFixed(2)} ${(12 + r * Math.sin(a)).toFixed(2)}`, 步 = Math.PI / 4;
  const 边 = Array.from({ length: 8 }, (_, i) => [[6.9, -0.27], [9.4, -0.17], [9.4, 0.17], [6.9, 0.27]].map(([r, d]) => 点(r, i * 步 + d))).flat();
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M${边.join('L')}Z"/><circle cx="12" cy="12" r="2.8"/></svg>`;
})();

export function 设置层({ 齿, 层, 开关 }) {
  let 框 = null, 开 = false, 好了 = false, 拿掉 = 0, 还焦 = false, 键开 = false;
  const 静 = matchMedia('(prefers-reduced-motion: reduce)');
  齿.innerHTML = `${齿轮图}<span class="tip"><strong>设置</strong><small>哪个项目归哪一类、住几楼</small><kbd>⌘,</kbd></span>`;

  function 装() {
    if (还焦) return; // 刚关上，焦点回到齿轮：不是要再开
    clearTimeout(拿掉);
    if (框) return;
    好了 = false;
    框 = 装设置(层);
  }
  function 卸() {
    clearTimeout(拿掉);
    框?.remove(); // 整个框拿掉，里面那一套 3D 占的显卡跟着还回去
    框 = null;
    层.classList.remove('out');
  }
  function 露() {
    层.classList.add('ready');
    框.contentWindow.postMessage({ 设置: '亮相' }, '*');
    if (document.activeElement === 齿 && 齿.matches(':focus-visible')) 框.focus(); // 用键盘开的：接着按 Tab 就在楼里
  }
  // 手停上齿轮就先装（藏着），点下去才快；没点就走开了，过一会儿拿掉
  function 走开() {
    if (还焦 || 开 || !框 || 层.classList.contains('out')) return;
    clearTimeout(拿掉);
    拿掉 = setTimeout(卸, 路过多久拿掉);
  }
  addEventListener('message', (e) => {
    if (!框 || e.source !== 框.contentWindow || e.data?.设置 !== '好了' || 好了) return;
    好了 = true;
    if (开) 露();
  });
  齿.addEventListener('pointerenter', 装);
  齿.addEventListener('focus', 装);
  齿.addEventListener('pointerleave', 走开);
  齿.addEventListener('blur', 走开);
  齿.addEventListener('click', 开关);

  return {
    开着(要) {
      if (要 === 开) return;
      开 = 要;
      齿.setAttribute('aria-pressed', 要);
      层.classList.toggle('on', 要);
      if (要) {
        键开 = 齿.matches(':focus-visible');
        if (层.classList.contains('out')) 卸(); // 还没收完又点开：重新装一张
        装();
        if (好了) 露();
        return;
      }
      层.classList.remove('ready');
      还焦 = true;
      if (document.activeElement === 框) 齿.focus({ preventScroll: true }); // 从楼里关上的：手回到齿轮上
      if (!键开) 齿.blur(); // 用鼠标开的：不在齿轮上留一圈蓝、一张提示卡
      还焦 = false;
      if (静.matches) return 卸();
      层.classList.add('out');
      拿掉 = setTimeout(卸, 收多久);
    },
  };
}

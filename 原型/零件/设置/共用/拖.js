// 拖一块东西：按下去挪过 5 个像素才算拖（没挪过的是点），影子跟着手走、随快慢歪一点，松手飞到该去的地方；Esc 或松在没地方的地方，飞回原处。
// 能拖(根, { 选, 拿, 移, 放, 完, 滚 })
//   选       哪些能拖（选择器）；里面带 data-nodrag 的不算
//   拿(el, 点) → { 影: 跟着手走的元素, 框: 它从哪起（DOMRect） }；给 null 就不让拖
//   移(点, el)   手到哪了 { x, y }（屏幕上的），高亮落点用
//   放(点, el)   松手了：改东西，返回影子该飞去的框 { left, top }；返回 null 就飞回原处。要等一等才知道的回 Promise，影子先停在手边
//   完(el)       飞到了，影子收走之后
//   滚           手挨着它上下边时自己滚的那个框（可不给）
// → { 拖着, 再看() 手没动、底下的东西动了：照手停的地方再 移 一次；算了() 不拖了，飞回原处 }
const 起步 = 5, 飞 = 260;
const 静 = matchMedia('(prefers-reduced-motion: reduce)');

export function 能拖(根, { 选, 拿, 移, 放, 完, 滚 }) {
  let 手 = null, 帧 = 0;
  const 画 = () => {
    if (!手?.影) return;
    const 要歪 = 静.matches ? 0 : Math.max(-7, Math.min(7, (手.x - 手.上x) * 0.7));
    手.歪 += (要歪 - 手.歪) * 0.18; 手.上x += (手.x - 手.上x) * 0.5;
    手.影.style.transform = `translate(${手.x - 手.差[0]}px, ${手.y - 手.差[1]}px) rotate(${手.歪.toFixed(2)}deg) scale(1.04)`;
    if (滚) {
      const r = 滚.getBoundingClientRect(), 近 = 44, 上 = r.top + 近 - 手.y, 下 = 手.y - (r.bottom - 近);
      if (手.x > r.left && 手.x < r.right && (上 > 0 || 下 > 0)) {
        滚.scrollTop += 上 > 0 ? -Math.min(14, 上 / 3) : Math.min(14, 下 / 3);
        移?.({ x: 手.x, y: 手.y }, 手.el);
      }
    }
    帧 = requestAnimationFrame(画);
  };
  function 起(e) {
    const 拿到 = 拿(手.el, { x: 手.x, y: 手.y });
    if (!拿到) { 手 = null; return; }
    const { 影, 框 } = 拿到;
    Object.assign(手, { 影, 框, 差: [手.起[0] - 框.left, 手.起[1] - 框.top], 歪: 0, 上x: e.clientX });
    影.style.cssText += ';position:fixed;left:0;top:0;z-index:20;margin:0;pointer-events:none;will-change:transform';
    Object.assign(影.style, { width: `${框.width}px`, height: `${框.height}px` });
    影.classList.add('lifted');
    document.body.append(影);
    手.el.classList.add('taken');
    document.documentElement.classList.add('dragging');
    画();
  }
  function 落(到) {
    const { 影, el, 框 } = 手, 去 = 到 ?? 框;
    cancelAnimationFrame(帧);
    document.documentElement.classList.remove('dragging');
    手 = null;
    const 收 = () => { 影.remove(); el.classList.remove('taken'); 完?.(el); };
    if (静.matches) return 收();
    影.animate([{ transform: 影.style.transform }, { transform: `translate(${去.left}px, ${去.top}px)` }],
      { duration: 飞, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' }).finished.then(收, 收);
  }
  根.addEventListener('pointerdown', (e) => {
    const el = e.target.closest?.(选);
    if (手 || e.button || !e.isPrimary || !el || !根.contains(el) || e.target.closest('[data-nodrag]')) return;
    手 = { el, id: e.pointerId, 起: [e.clientX, e.clientY], x: e.clientX, y: e.clientY };
  });
  addEventListener('pointermove', (e) => {
    if (!手 || 手.松了 || e.pointerId !== 手.id) return;
    手.x = e.clientX; 手.y = e.clientY;
    if (!手.影 && Math.hypot(手.x - 手.起[0], 手.y - 手.起[1]) >= 起步) { 根.setPointerCapture?.(e.pointerId); 起(e); }
    if (手?.影) 移?.({ x: 手.x, y: 手.y }, 手.el);
  });
  addEventListener('pointerup', async (e) => {
    if (!手 || 手.松了 || e.pointerId !== 手.id) return;
    if (!手.影) { 手 = null; return; }
    // 拖完那一下不算点。东西换了地方浏览器就不发那一下：过了这一刻就撤，不留着吃掉下一次真点
    const 不算 = (c) => { c.stopPropagation(); c.preventDefault(); };
    addEventListener('click', 不算, { capture: true, once: true });
    setTimeout(() => removeEventListener('click', 不算, true));
    手.松了 = true;
    let 到 = null;
    try { 到 = await 放({ x: 手.x, y: 手.y }, 手.el); } finally { 落(到); } // 没改成：飞回原处，为什么由外面说
  });
  const 算了 = () => { if (手?.松了) return; if (手?.影) 落(null); else 手 = null; };
  addEventListener('pointercancel', 算了);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && 手?.影 && !手.松了) { e.preventDefault(); e.stopImmediatePropagation(); 算了(); } }, true);
  根.addEventListener('dragstart', (e) => e.preventDefault()); // 图片自带的那种拖不要
  return { 算了, 再看() { if (手?.影 && !手.松了) 移?.({ x: 手.x, y: 手.y }, 手.el); }, get 拖着() { return !!手?.影; } };
}

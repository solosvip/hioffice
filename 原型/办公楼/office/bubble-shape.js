// 气泡的外形：圆角卡片和指向小人的小尖角画成同一个轮廓，玻璃（模糊和底色）和白色亮边都沿这个轮廓走，
// 尖角和卡片之间没有接缝、没有色差。
// 对外：shapeVars(w, h, tail, radius, rimColor) → 写到气泡上的几个 CSS 变量；tail 是 'down'（尖角在下）、'up' 或 null
// 玻璃按轮廓裁出来；阴影和亮边画成一张图垫在玻璃下面、盖在玻璃边上
const T = 8, HALF = 9; // 尖角伸出多高、底边一半多宽
const P = 40;          // 亮边图层四周多留出的地方，给阴影用

function outline(w, h, tail, r) {
  const y0 = tail === 'up' ? T : 0, y1 = y0 + h, c = w / 2;
  const p = [`M ${r} ${y0}`];
  if (tail === 'up') p.push(`L ${c - HALF} ${y0} L ${c - 1.6} 1.2 Q ${c} 0 ${c + 1.6} 1.2 L ${c + HALF} ${y0}`);
  p.push(`L ${w - r} ${y0} A ${r} ${r} 0 0 1 ${w} ${y0 + r} L ${w} ${y1 - r} A ${r} ${r} 0 0 1 ${w - r} ${y1}`);
  if (tail === 'down') p.push(`L ${c + HALF} ${y1} L ${c + 1.6} ${y1 + T - 1.2} Q ${c} ${y1 + T} ${c - 1.6} ${y1 + T - 1.2} L ${c - HALF} ${y1}`);
  p.push(`L ${r} ${y1} A ${r} ${r} 0 0 1 0 ${y1 - r} L 0 ${y0 + r} A ${r} ${r} 0 0 1 ${r} ${y0} Z`);
  return p.join(' ');
}

// 阴影：两层（贴身的一层、散开的一层），和 base.css 的 --glass-shadow 同样的深浅；只画在轮廓外面，不透进半透明的玻璃里
const SHADOW = `<filter id="s" x="-50%" y="-50%" width="200%" height="200%">
  <feGaussianBlur in="SourceAlpha" stdDeviation="3" result="a"/><feOffset in="a" dy="2" result="a"/><feComponentTransfer in="a" result="a"><feFuncA type="linear" slope="0.08"/></feComponentTransfer>
  <feGaussianBlur in="SourceAlpha" stdDeviation="18" result="b"/><feOffset in="b" dy="14" result="b"/><feComponentTransfer in="b" result="b"><feFuncA type="linear" slope="0.12"/></feComponentTransfer>
  <feMerge result="m"><feMergeNode in="b"/><feMergeNode in="a"/></feMerge><feComposite in="m" in2="SourceAlpha" operator="out"/></filter>`;

export function shapeVars(w, h, tail, r, rim) {
  const d = outline(w, h, tail, r), H = h + (tail ? T : 0);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w + 2 * P}" height="${H + 2 * P}" viewBox="${-P} ${-P} ${w + 2 * P} ${H + 2 * P}">`
    + `<defs>${SHADOW}</defs><path d="${d}" fill="rgb(24,26,32)" filter="url(#s)"/>`
    + `<path d="${d}" fill="none" stroke="${rim}" stroke-width="1"/></svg>`;
  return {
    '--layer-top': `${tail === 'up' ? -T : 0}px`,
    '--layer-h': `${H}px`,
    '--shape': `path('${d}')`,
    '--rim-pad': `${P}px`,
    '--rim': `url("data:image/svg+xml,${encodeURIComponent(svg)}")`,
  };
}

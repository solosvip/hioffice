// 长河里收走一条、放回一条时怎么动：别的河滑到新的位置，收走的淡掉，回来的淡进来。
// 中间那一下由浏览器补（view transition），这里只告诉它前后谁是谁：起了一样的名字就是同一条。「现在」那条线也起一个，不然动的时候会被河盖住
const 减动 = matchMedia('(prefers-reduced-motion: reduce)');
let 次 = 0;

function 起名(河, 要) {
  for (const x of 河.querySelectorAll('.lane, .now')) x.style.viewTransitionName = 要 ? CSS.escape(x.dataset.name ? `河-${x.dataset.name}` : '线') : '';
}

// 画() 把河重画成新的样子
export function 挪(河, 画) {
  if (减动.matches || !document.startViewTransition) { 画(); return; }
  const 这次 = ++次;
  起名(河, true);
  document.startViewTransition(() => { 画(); 起名(河, true); }).finished.catch(() => {}).then(() => { if (这次 === 次) 起名(河, false); });
}

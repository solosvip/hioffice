// 换了地方、换了高矮的都从老地方滑过去，不跳：先记下每一个现在在哪，改完页面，把差出来的那一段补成动画。
// 滑(根, 改, 要落) → 要落 这块改完以后在屏幕上的框（不给就没有）。根里带 data-slide="box"（盒子）、"tag"（牌子）的才滑
const 静 = matchMedia('(prefers-reduced-motion: reduce)');
const 时长 = 360;

export const 缩放 = (根) => 根.getBoundingClientRect().width / 根.offsetWidth || 1; // 窗口窄时整页缩小过一点

export function 滑(根, 改, 要落) {
  const 全 = () => [...根.querySelectorAll('[data-slide]')];
  const 老 = new Map(全().map((el) => [el, el.getBoundingClientRect()]));
  for (const el of 老.keys()) for (const a of el.getAnimations()) if (a.id === '滑') a.cancel();
  改();
  const 落 = 要落?.getBoundingClientRect();
  if (静.matches) return 落;
  const 比 = 缩放(根), 缓 = getComputedStyle(根).getPropertyValue('--ease-move').trim() || 'ease-out';
  const 时 = { duration: 时长, easing: 缓, id: '滑' };
  const 盒们 = 全().filter((el) => el.dataset.slide === 'box'), 牌们 = 全().filter((el) => el.dataset.slide === 'tag');
  // 先让盒子从老高矮长到新高矮（下面的跟着被推），再量还差多少挪法。刚冒出来的盒子从零展开，不然下面的滑下来会压在它身上
  for (const el of 盒们) {
    const r = 老.get(el), h1 = el.offsetHeight;
    if (r && Math.abs(r.height / 比 - h1) < 0.5) continue;
    const 缝 = parseFloat(getComputedStyle(el.parentElement).rowGap) || 0;
    const 从 = r ? { height: `${r.height / 比}px` }
      : { height: '0px', paddingTop: '0px', paddingBottom: '0px', marginBottom: `${-缝}px` }; // 不动透明度：一动，飞进来的牌子会钻到下一盒底下
    el.animate([从, { height: `${h1}px` }], 时);
  }
  for (const el of [...盒们, ...牌们]) {
    const r = 老.get(el);
    if (el.classList.contains('taken')) continue; // 正拿在手上的那块：它怎么走由手里的影子演，原处的虚线框直接到位
    if (!r) { if (el.dataset.slide === 'tag') el.animate([{ opacity: 0, scale: '0.96' }, { opacity: 1, scale: '1' }], 时); continue; }
    const 现 = el.getBoundingClientRect(), dx = (r.left - 现.left) / 比, dy = (r.top - 现.top) / 比;
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
    el.animate([{ translate: `${dx}px ${dy}px`, zIndex: 1 }, { translate: '0px 0px', zIndex: 1 }], 时); // 在路上的压着原地不动的走
  }
  return 落;
}

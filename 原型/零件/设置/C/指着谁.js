// 指着谁（他这个人，或者他那块名字牌；键盘停在牌子上也算）：换了一个就说一声，右边那一行跟着亮；名字截短了的当场写全。
// 写全只是画宽一点，牌子占多大没变：会场照原来的排，别人的牌子不会跟着让来让去。
// 指着谁(台, { 行, 变 }) → { 让了(牌), 算了() }
//   行() 这会儿管不管；变(名 | null) 换了一个
//   让了：右边快伸到玻璃底下时，这块牌子往左让了几像素（问牌子在哪的要加回去）；算了：收起写全的那一块
export function 指着谁(台, { 行, 变 }) {
  let 现 = null;
  function 写全(牌) {
    台.querySelectorAll('.seat[data-full]').forEach((x) => { if (x !== 牌) x.removeAttribute('data-full'); });
    const 字 = 牌?.querySelector('b'), 多 = 字 ? 字.scrollWidth - 字.clientWidth : 0;
    if (多 <= 0 || 牌.hasAttribute('data-full')) return;
    const 出去 = 牌.getBoundingClientRect().right + 多 - (台.getBoundingClientRect().right - 12);
    牌.style.setProperty('--more', `${多}px`); 牌.style.setProperty('--back', `${Math.max(0, Math.ceil(出去))}px`);
    牌.setAttribute('data-full', '');
  }
  function 认() {
    if (!行()) return;
    const 牌 = 台.querySelector('.seat:is(.hover, :hover)') ?? 台.querySelector('.seat:focus-visible'), 名 = 牌?.dataset.id ?? null; // 指着人时，会场自己给他的牌子标 hover
    写全(牌);
    if (名 !== 现) { 现 = 名; 变(名); }
  }
  new MutationObserver(认).observe(台, { subtree: true, attributes: true, attributeFilter: ['class'] });
  for (const 事 of ['pointerover', 'pointerleave', 'focusin', 'focusout']) 台.addEventListener(事, 认);
  return {
    让了: (牌) => (牌.hasAttribute('data-full') ? parseFloat(牌.style.getPropertyValue('--back')) : 0),
    算了() { 写全(null); 现 = null; },
  };
}

// 一页里嵌着另一页时，焦点和鼠标多半在里面那一页，外面那一页收不到按键和两指横滑。里外两头都在这一个文件：
//   捎出去()  里面那一页调：自己没用掉的几个键、横着的滚轮，捎给外面
//   接住()    外面那一页调：捎来的当成自己收到的再发一遍，原来怎么听键盘和滚轮就还怎么听
//   递进去(框, 键)  外面那一页调：自己用不着的键交给里面那一页，当它自己收到的；它也用不着就算了，不再捎回来
// 在问答台里看方案时里外两页互相读不到，只有这样捎得出去。
const 要捎的键 = new Set(['1', '2', '3', '4', '5', 'ArrowLeft', 'ArrowRight', 'Escape', '/']);
const 在打字 = (e) => e.isComposing || e.target.closest?.('input, textarea, select, [contenteditable]');

// 点着的地方自己还能往这边横着滚，就先让它滚
export function 自己能滚(el, dx) {
  for (; el?.nodeType === 1; el = el.parentElement) {
    if (el.scrollWidth <= el.clientWidth + 1 || !/auto|scroll/.test(getComputedStyle(el).overflowX)) continue;
    if (dx > 0 ? el.scrollLeft + el.clientWidth < el.scrollWidth - 1 : el.scrollLeft > 0) return true;
  }
  return false;
}

export function 捎出去() {
  if (window.self === window.top) return;
  const 捎 = (话) => { window.parent.postMessage(话, '*'); }, 递来的 = new WeakSet();
  addEventListener('keydown', (e) => {
    if (递来的.has(e) || !要捎的键.has(e.key) || e.metaKey || e.ctrlKey || e.altKey || 在打字(e)) return;
    setTimeout(() => { if (!e.defaultPrevented) 捎({ 键: e.key, 连: e.repeat }); }); // 等这一页自己的都听完：它用掉了（preventDefault）的不捎
  });
  addEventListener('wheel', (e) => {
    if (e.ctrlKey || Math.abs(e.deltaX) <= Math.abs(e.deltaY) || 自己能滚(e.target, e.deltaX)) return;
    捎({ 滑: e.deltaX * (e.deltaMode === 1 ? 16 : 1) });
  }, { passive: true });
  addEventListener('message', (e) => {
    if (e.source !== window.parent || !要捎的键.has(e.data?.递键)) return;
    const 键 = new KeyboardEvent('keydown', { key: e.data.递键, bubbles: true, cancelable: true });
    递来的.add(键);
    document.body.dispatchEvent(键);
  });
}

export const 递进去 = (框, 键) => { 框.contentWindow?.postMessage({ 递键: 键 }, '*'); };

export function 接住() {
  addEventListener('message', (e) => {
    const { 键, 连, 滑 } = e.data ?? {}, 样 = { bubbles: true, cancelable: true };
    if (![...document.querySelectorAll('iframe')].some((框) => 框.contentWindow === e.source)) return;
    if (要捎的键.has(键)) document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 键, repeat: !!连, ...样 }));
    else if (Number.isFinite(滑)) document.body.dispatchEvent(new WheelEvent('wheel', { deltaX: 滑, ...样 }));
  });
}

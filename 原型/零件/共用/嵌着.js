// 嵌进别的页面时用：?embed 收掉自己的边距和滚动，?clear 底色透明、浮在外面那一页的底上。
// 报高(el)：把自己多高告诉外面那一页。在问答台里看方案时内外两页互相读不到，只能这样捎话。
const 参 = new URLSearchParams(location.search);
document.documentElement.classList.toggle('embed', 参.has('embed'));
if (参.has('clear')) document.documentElement.style.background = document.body.style.background = 'transparent';

export function 报高(el) {
  if (window.self === window.top) return;
  const 说 = () => window.parent.postMessage({ 高: Math.ceil(el.getBoundingClientRect().bottom + scrollY) }, '*');
  new ResizeObserver(说).observe(el);
}

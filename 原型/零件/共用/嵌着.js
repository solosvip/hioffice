// 嵌进别的页面时用：?embed 收掉自己的边距和滚动，?clear 底色透明、浮在外面那一页的底上。
// 报高(el)：把自己多高告诉外面那一页。按键和两指横滑也捎出去（捎话.js）。
import { 捎出去 } from './捎话.js';

const 参 = new URLSearchParams(location.search);
document.documentElement.classList.toggle('embed', 参.has('embed'));
if (参.has('clear')) document.documentElement.style.background = document.body.style.background = 'transparent';
捎出去();

export function 报高(el) {
  if (window.self === window.top) return;
  const 说 = () => { window.parent.postMessage({ 高: Math.ceil(el.getBoundingClientRect().bottom + scrollY) }, '*'); }; // 花括号不能省，见 工具/测试/test_发消息的写法.py
  new ResizeObserver(说).observe(el);
}

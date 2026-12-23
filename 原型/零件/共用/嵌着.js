// 嵌进别的页面时用：?embed 收掉自己的边距和滚动，?clear 底色透明、浮在外面那一页的底上。
// 外面还能给一个「至少多高」（?least=538，之后发 { 最矮 }）：记成 --least，内容矮的那一块自己把行距匀开到这么高，底下不空一截。
// 报高(el)：把自己多高告诉外面那一页。按键和两指横滑也捎出去（捎话.js）。
import { 捎出去 } from './捎话.js';

const 参 = new URLSearchParams(location.search);
document.documentElement.classList.toggle('embed', 参.has('embed'));
if (参.has('clear')) document.documentElement.style.background = document.body.style.background = 'transparent';
捎出去();

const 至少 = (高) => { if (高 > 0) document.documentElement.style.setProperty('--least', `${Math.floor(高)}px`); };
至少(Number(参.get('least')));
if (window.self !== window.top) addEventListener('message', (e) => { if (e.source === window.parent) 至少(Number(e.data?.最矮)); });

export function 报高(el) {
  if (window.self === window.top) return;
  const 说 = () => { window.parent.postMessage({ 高: Math.ceil(el.getBoundingClientRect().bottom + scrollY) }, '*'); }; // 花括号不能省，见 工具/测试/test_发消息的写法.py
  new ResizeObserver(说).observe(el);
}

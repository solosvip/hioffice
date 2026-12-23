// 嵌进别的页面时用：?embed 收掉自己的边距和滚动，?clear 底色透明、浮在外面那一页的底上。
// 外面还能给一个「至少多高」（?least=538，之后发 { 最矮 }）：记成 --least，内容矮的那一块自己把行距匀开到这么高，底下不空一截。
// ?fill 铺满给它的整块地方，不留两边（极简版左边的长河）；?plain 不画小人头像（极简版，之后发 { 素 } 换）。
// 报高(el)：把自己多高告诉外面那一页。听外面(fn)：外面说话了（上面两样这里自己收）。按键和两指横滑也捎出去（捎话.js）。
import { 捎出去 } from './捎话.js';

const 参 = new URLSearchParams(location.search);
const 根 = document.documentElement;
for (const x of ['embed', 'fill', 'plain']) 根.classList.toggle(x, 参.has(x));
if (参.has('clear')) 根.style.background = document.body.style.background = 'transparent';
捎出去();

const 至少 = (高) => { if (高 > 0) 根.style.setProperty('--least', `${Math.floor(高)}px`); };
至少(Number(参.get('least')));

export function 听外面(fn) {
  if (window.self !== window.top) addEventListener('message', (e) => { if (e.source === window.parent && e.data) fn(e.data); });
}
听外面(({ 最矮, 素 }) => {
  至少(Number(最矮));
  if (typeof 素 === 'boolean') 根.classList.toggle('plain', 素);
});

export function 报高(el) {
  if (window.self === window.top) return;
  const 说 = () => { window.parent.postMessage({ 高: Math.ceil(el.getBoundingClientRect().bottom + scrollY) }, '*'); }; // 花括号不能省，见 工具/测试/test_发消息的写法.py
  new ResizeObserver(说).observe(el);
}

// A 体检表：左边把一直看着的每一样都画成小方块，绿的是查过、好着；红的坏了，橙的要留神。右边只摆出了毛病的，最要紧的在最上面
import { 类们, 现在 } from '../共用/样例.js';
import { 开, 复制钮 } from '../共用/壳.js';
import { 大概多久, esc } from '../../共用/写法.js';
import { 头像 } from '../../共用/头像.js';

const 图 = {
  定时脚本: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  你答了的事: '<path d="M5 6h14v10h-8l-4 3v-3H5z"/><path d="M9 11h6"/>',
  'AI 额度': '<path d="M6 18a8 8 0 1 1 12 0"/><path d="M12 13l3-4"/>',
  看板自己: '<path d="M9 4v5M15 4v5M7 9h10v2a5 5 0 0 1-10 0zM12 16v4"/>',
};
const 标 = (类) => `<span class="ico"><svg viewBox="0 0 24 24" aria-hidden="true">${图[类]}</svg></span>`;
开(({ 毛病, 都好的 }) => {
  const 一类 = (类) => {
    const 坏 = 毛病.map((x, i) => ({ ...x, i })).filter((x) => x.类 === 类), 好 = 都好的.filter((x) => x.类 === 类);
    return `<li><div><h3>${类}</h3><span class="kind">${坏.length ? `${好.length} / ${坏.length + 好.length} 好着` : '都好着'}</span></div>
      <p class="dots">${[...坏, ...好].map((x) => `<i data-t="${x.态}" title="${esc(x.名)}"></i>`).join('')}</p></li>`;
  };
  const 右 = 毛病.length ? `<ul class="list">${毛病.map((x, i) => `<li class="card" data-s="${x.态}">${标(x.类)}
      <div class="txt"><h3>${esc(x.名)}<b>${esc(x.怎样)}</b></h3><p class="what">${esc(x.话)}</p><p class="kind">${esc(x.拖)}</p></div>
      <span class="age">${大概多久(现在 - x.从)}</span>${复制钮(i)}</li>`).join('')}</ul>`
    : `<div class="card calm"><img src="${头像(['dango', 'matcha'], { px: 120, 状态: 'done', 转: 0.2 })}" width="120" height="120" alt="">
      <h3>没有要你管的</h3><p class="kind">一分钟看一遍，出了问题才会在这里冒出来</p></div>`;
  return `<div class="two"><ul class="card board">${类们.map(一类).join('')}</ul>${右}</div>`;
});

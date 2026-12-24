// 项目的名字牌：和会场里那种一家（胶囊、黑圆里写楼层、项目名），牌子前头坐着这个项目的小人。
// 造牌(项目) → 元素；写牌(元素, 项目) 照最新的楼层、有没有人改上面的字
import { 头像 } from '../../共用/头像.js';
import { 坐稳 } from '../共用/坐稳.js';

export function 写牌(el, x) {
  el.querySelector('small').textContent = `${x.楼}F`;
  el.querySelector('b').textContent = x.名;
  el.classList.toggle('away', !x.在);
  el.dataset.floor = x.楼;
  el.setAttribute('aria-label', `${x.名}，${x.楼} 楼${x.在 ? '' : '，今天没人'}。按回车改归哪一类、住几楼`);
}

export function 造牌(x) {
  const el = document.createElement('button');
  el.className = 'tag';
  el.dataset.name = x.名;
  el.dataset.slide = 'tag';
  el.innerHTML = '<span class="who"><img class="bed" alt=""><img alt=""></span><small></small><b></b>';
  const 图 = 头像(x.样, { px: 48 });
  for (const img of el.querySelectorAll('img')) { img.src = 图; 坐稳(img); } // 前一张垫底：没人在时小人压淡，底下垫个同形状的白影
  写牌(el, x);
  return el;
}

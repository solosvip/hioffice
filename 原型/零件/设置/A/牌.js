// 项目的名字牌：和会场里那种一家（胶囊、黑圆里写楼层、项目名），牌子前头坐着这个项目的小人。
// 造牌(项目) → 元素；写牌(元素, 项目) 照最新的楼层、有没有人改上面的字
import { 头像 } from '../../共用/头像.js';

// 小人照片四周留着白边，扁的高的留得还不一样；量出实在画着东西的那一块，让每个都脚踩在同一条线上、大小差不多
const 量过 = new Map();
function 量边(img) {
  const n = img.naturalWidth, c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, n, n).data;
  let 左 = n, 右 = -1, 上 = n, 下 = -1;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (d[(y * n + x) * 4 + 3] < 128) continue;
    左 = Math.min(左, x); 右 = Math.max(右, x); 上 = Math.min(上, y); 下 = Math.max(下, y);
  }
  return 右 < 0 ? null : { 宽: (右 - 左 + 1) / n, 高: (下 - 上 + 1) / n, 中: (左 + 右 + 1) / 2 / n, 底: (下 + 1) / n };
}
function 坐稳(img) {
  img.decode().then(() => {
    if (!量过.has(img.src)) 量过.set(img.src, 量边(img));
    const r = 量过.get(img.src);
    if (!r) return;
    const 大 = 100 / Math.max(r.宽, r.高); // 按座位的百分之几
    Object.assign(img.style, { width: `${大}%`, height: `${大}%`, left: `${50 - r.中 * 大}%`, top: `${100 - r.底 * 大}%` });
  }, () => {});
}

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

// 步子的名字写在自己那一段线底下。有一个写不全，这一行就换成一行话（甲、乙、丙），名字不截、不叠。
// 对外：摆步名(纸, 线多长)；线多长由外面算好给进来，这里一次页面也不量——翻页时每一帧都要叫它
const 画 = document.createElement('canvas').getContext('2d'), 量过 = new Map();
let 字体 = '';
function 字宽(字) {
  if (!量过.has(字)) {
    字体 ||= getComputedStyle(document.body).fontFamily;
    画.font = `600 12px ${字体}`; // 和 样子.css 里 .pl-way b 一样大
    量过.set(字, 画.measureText(字).width);
  }
  return 量过.get(字);
}

const 空 = 8; // 两个名字之间至少空多少
export function 摆步名(纸, 长) {
  for (const 路 of 纸.querySelectorAll('.pl-way')) {
    const 步们 = [...路.querySelectorAll('li')], 每 = (长 + 4) / 步们.length; // 段和段之间空 4
    const 步 = 步们.map((li, i) => { const 左 = i * 每; return { li, 态: li.dataset.s, 左, 右: 左 + 字宽(li.querySelector('b').textContent) }; });
    const 在 = 步.filter((x) => x.态 === 'doing'), 写 = 在.filter((x, i) => x.右 <= (在[i + 1] ? 在[i + 1].左 - 空 : 长));
    const 话 = 写.length < 在.length || !在.length; // 一步都不在做（都做完了、还没开始）也写成一行话
    // 还没轮到的：前后都空得下才写
    if (!话) for (const x of 步) if (x.态 === 'todo' && x.右 <= 长 && !写.some((y) => x.左 < y.右 + 空 && x.右 + 空 > y.左)) 写.push(x);
    路.toggleAttribute('data-text', 话);
    for (const x of 步) x.li.toggleAttribute('data-name', !话 && 写.includes(x));
  }
}

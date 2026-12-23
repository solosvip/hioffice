// 左边一列（窄了是底下一排）四张小样：外壳和点按归这里，里面怎么画在 画/ 里，一块一个文件。
// 小样(host, { 点 }) → { 们: { 号: 元素 }, 画(摆法), 开(号) }：点(号, 键盘) 点了哪张、是不是用键盘点的；画(摆法) 照 摆() 给的大小重画；开(号) 把那张标成开着
import { 头像 } from '../../../共用/头像.js';
import { 五块 } from '../../../../我的办公室/五块.js';
import { 要紧 } from '../共用/要紧.js';
import { 毛病, 都好的, 现在 as 出事时 } from '../../../出问题/共用/样例.js';
import { 们 as 班们, 现在 as 班时 } from '../../../定时/D/样例.js';
import { 家们, 现在 as 用量时 } from '../../../用量/共用/样例.js';
import { 样例料 } from '../../../动态日记/D/样例料.js';
import * as 出 from './画/出问题.js';
import * as 定 from './画/定时.js';
import * as 量 from './画/用量.js';
import * as 动 from './画/动态.js';

export const 顺序 = ['出问题', '定时', '用量', '动态']; // 要你管的在上；键盘 2～5 也照这个
const 头 = (样子, px) => `<img class="face" src="${头像(样子, { px, 状态: 'idle', 转: 0.24 })}" width="${px}" height="${px}" alt="">`;
const 名 = (号) => 五块.find((x) => x.号 === 号).名;

const 做 = { // 料：和完整那块要的一样；边：标题右边那句
  出问题: { ...出, 料: { 行们: 毛病.map((x) => ({ ...x, 急: x.态 === 'bad' })), 好着: 都好的.length, 现在: 出事时 }, 边: 毛病.length && 都好的.length ? `${都好的.length} 样好着` : '' },
  定时: { ...定, 料: { 们: 班们, 现在: 班时 }, 边: 定.今天几班(班们) },
  用量: { ...量, 料: { 家们, 现在: 用量时 }, 边: 家们.length > 量.画几家 ? `还有 ${家们.length - 量.画几家} 家` : '今天还能用' },
  动态: { ...动, 料: 样例料, 边: '今天' },
};

// 前三张里写多少。站一列时窗口越高写得越多，剩下的高都给动态那张，它的水道粗一点才看得清；排在底下时四张一样高，用量照着高排
function 写多少({ 式, 大, 长 }, 宽, 高) {
  if (式 === '排') return { 出问题: { 最多: 3 }, 定时: { 几行: 大 === '大' ? 3 : 1 }, 用量: { 宽, 高, 一行: 2 } };
  if (大 === '中') return { 出问题: { 最多: 3 }, 定时: { 几行: 1 }, 用量: { 宽, 一行: 4 } };
  return { 出问题: { 最多: 长 >= 1080 ? 4 : 3 }, 定时: { 几行: 长 >= 1220 ? 5 : 3 }, 用量: { 宽, 一行: 长 >= 1140 ? 2 : 4 } };
}

export function 小样(host, { 点 }) {
  host.innerHTML = 顺序.map((号, i) => {
    const { 句, 补, 数, 色 } = 要紧[号], { 料, 小图, 边 } = 做[号];
    return `<section class="tile" data-id="${号}" data-c="${色}" style="--n:${i}">
      <button class="hit" aria-expanded="false" aria-label="${名(号)}：${句}${补 ? `，${补}` : ''}"></button>
      <div class="pic" aria-hidden="true">${小图(料, 头)}</div>
      <header><h2>${名(号)}</h2>${数 ? `<b class="n">${数}</b>` : ''}<p class="aside">${边}</p></header>
      <p class="line">${句}</p><div class="art"></div></section>`;
  }).join('');
  const 们 = Object.fromEntries([...host.querySelectorAll('.tile')].map((el) => [el.dataset.id, el]));
  host.addEventListener('click', (e) => { const el = e.target.closest('.hit')?.parentNode; if (el) 点(el.dataset.id, e.detail === 0); });

  const 画布 = (号) => 们[号].querySelector('.art'), 上回 = {};
  function 重画(号, 参) {
    const 记 = JSON.stringify(参);
    if (记 !== 上回[号]) 画布(号).innerHTML = 做[号].画(做[号].料, 参, 头);
    上回[号] = 记;
  }
  return {
    们,
    画(摆法) {
      if (摆法.大 === '小') return; // 只剩小图、名字和一句话
      const 布 = 画布('动态'), 宽 = 布.clientWidth;
      for (const [号, 参] of Object.entries(写多少(摆法, 宽, 画布('用量').clientHeight))) 重画(号, 参);
      if (布.querySelector('.calm, [data-short]')) { 布.innerHTML = ''; 上回.动态 = ''; } // 东西少时它是矮的，量之前先让它撑满
      重画('动态', { 宽, 高: 布.clientHeight }); // 前三张画完，才知道剩给它多高
    },
    开(号) {
      for (const [x, el] of Object.entries(们)) {
        el.toggleAttribute('data-on', x === 号);
        el.querySelector('.hit').setAttribute('aria-expanded', x === 号);
      }
    },
  };
}

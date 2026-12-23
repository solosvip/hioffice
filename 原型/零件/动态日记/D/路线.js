// 一个项目的路线图：上面小方块按段堆起来，中间一条路线说走到哪段，下面是段名和图例（画法照问答台的「进度」）
import { esc } from '../../共用/写法.js';

export const 态名 = { done: '做完', today: '今天做完', now: '正在做', wait: '等你', open: '还没开始', vague: '还没说清', no: '不做' };
const 态 = { 做完: 'done', 在做: 'now', 等你: 'wait', 可做: 'open', 没说清: 'vague', 不做: 'no' };
const 哪态 = (x) => (x.完 === 0 ? 'today' : 态[x.态]);

export const 方块 = (x) => `<i class="tile" data-t="${哪态(x)}" data-n="${esc(x.名)}" data-s="${esc(x.段)}"${x.完 != null && x.完 < 14 ? ` data-d="${x.完}"` : ''}></i>`;

const 勾 = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 8.5l2.8 2.8L12 5.6"/></svg>';

function 一段(s) {
  const 等 = s.件.filter((x) => x.态 === '等你').length, 完 = s.件.filter((x) => x.态 === '做完').length, 共 = s.件.filter((x) => x.态 !== '不做').length;
  const 几列 = (最高) => Math.max(Math.min(4, s.件.length), Math.ceil(s.件.length / 最高)); // 不到四个就有几个占几列，正对着圆圈
  const 站 = { 做完: 勾, 等你: `<b class="num">${等}</b>`, 在做: '<u></u>', 没开始: '' }[s.态];
  const 话 = { 做完: '做好了', 等你: `等你 ${等} 件`, 在做: `${完} / ${共} 件`, 没开始: '还没开始' }[s.态];
  return `<li data-s="${s.态}"><div class="pile" style="--n:${几列(8)};--m:${几列(14)}">${s.件.map(方块).join('')}</div>
    <div class="stop">${站}</div><div class="name"><b>${esc(s.名)}</b><small>${话}</small></div></li>`;
}

export function 路线图(g, p, 脸) { // p 是空的：这个项目没开进度，只说一句
  const 头 = (话) => `<header><img class="face" src="${脸}" width="40" height="40" alt=""><h3>${esc(g.项目)}<small>${话}</small></h3>`;
  if (!p) return `${头('没开进度，看不到走到哪了')}</header>`;
  const 数 = Object.keys(态名).map((t) => [t, p.件.filter((x) => 哪态(x) === t).length]).filter(([, n]) => n);
  return `${头('走到哪了')}
      <ul class="key">${数.map(([t, n]) => `<li><i class="tile" data-t="${t}"></i>${态名[t]}<b class="num">${n}</b></li>`).join('')}</ul></header>
    <ol>${p.段.map(一段).join('')}</ol>`;
}

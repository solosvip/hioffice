// 一个项目的路线图：上面小方块按段堆起来，中间一条路线说走到哪段，下面是段名和图例（画法照问答台的「进度」）
import { esc, 时分 } from '../../共用/写法.js';

export const 态名 = { done: '做完', today: '今天做完', now: '正在做', wait: '等你试或定', open: '还没开始', vague: '还没说清', no: '不做' };
const 态 = { 做完: 'done', 在做: 'now', 等你: 'wait', 可做: 'open', 没说清: 'vague', 不做: 'no' };
const 哪态 = (x) => (x.完 === 0 ? 'today' : 态[x.态]);

export const 方块 = (x) => `<i class="tile" data-t="${哪态(x)}" data-n="${esc(x.名)}" data-s="${esc(x.段)}"${x.完 != null && x.完 < 14 ? ` data-d="${x.完}"` : ''}></i>`;

const 勾 = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 8.5l2.8 2.8L12 5.6"/></svg>';

// 一段走到哪，照问答台的「进度」按事说（不按工单）：它那几种状态 → 圆点的样子、底下那行字
export const 段样 = { 好了: '做完', 在做: '在做', 等你: '等你', 一半: '一半', 没开始: '没开始' };
const 段话 = { 好了: () => '做好了', 在做: () => '正在做', 等你: (n) => `等你 ${n.等} 件`, 一半: (n) => `${n.好} / ${n.共} 件`, 没开始: () => '还没开始' };

// 一段按事的数：真数据由看板照问答台的数法给好了；示例数据没有「事」这一层，一张单当一件事数
export function 按事(s) {
  if (s.按事) return s.按事;
  const 数 = (态) => s.件.filter((x) => x.态 === 态).length, 好 = 数('做完'), 共 = s.件.filter((x) => x.态 !== '不做').length;
  return { 态: { 做完: '好了', 等你: '等你', 没开始: '没开始' }[s.态] ?? (好 ? '一半' : '在做'), 好, 等: 数('等你'), 共 };
}

function 一段(s) {
  const n = 按事(s), 样 = 段样[n.态] ?? '在做', 比 = n.共 ? Math.round((n.好 / n.共) * 100) : 0;
  const 几列 = (最高) => Math.max(Math.min(4, s.件.length), Math.ceil(s.件.length / 最高)); // 不到四个就有几个占几列，正对着圆圈
  const 站 = { 做完: 勾, 等你: `<b class="num">${n.等}</b>`, 在做: '<u></u>', 一半: '', 没开始: '' }[样];
  return `<li data-s="${样}"${样 === '一半' ? ` style="--p:${比}%"` : ''}><div class="pile" style="--n:${几列(8)};--m:${几列(14)}">${s.件.map(方块).join('')}</div>
    <div class="stop">${站}</div><div class="name"><b>${esc(s.名)}</b><small>${(段话[n.态] ?? 段话.在做)(n)}</small></div></li>`;
}

// 一件一行。卡片多高早就定了，放得下几行露几行（路线.css）；最高的卡片也放不下十二行，再多的不用写
const 一行 = (x) => `<li>${方块(x)}<small>${x.哪天}</small><time class="num">${时分(x.做完于)}</time><p>${esc(x.名)}</p></li>`;
const 做成的 = (件们) => `<div class="did"><ul>${件们.slice(0, 12).map(一行).join('')}</ul></div>`;

export function 路线图(g, p, 脸, 做成 = []) { // p 是空的：这个项目没开进度，说一句，下面列最近做成的；一件都没有就只剩那句
  const 头 = (话) => `<header><img class="face" src="${脸}" width="40" height="40" alt=""><h3>${esc(g.项目)}<small>${话}</small></h3>`;
  if (!p) { // 列不全的时候，从那句话里看得出一共几件
    const 共 = 做成.length ? `；最近两周做成 ${做成.length} 件` : '';
    return `${头(`没开进度，看不到走到哪了${共}`)}</header>${做成.length ? 做成的(做成) : ''}`;
  }
  const 数 = Object.keys(态名).map((t) => [t, p.件.filter((x) => 哪态(x) === t).length]).filter(([, n]) => n);
  return `${头('走到哪了')}
      <ul class="key"><li class="unit">工单</li>${数.map(([t, n]) => `<li><i class="tile" data-t="${t}"></i>${态名[t]}<b class="num">${n}</b></li>`)
        .join('')}</ul></header>
    <ol>${p.段.map(一段).join('')}</ol>`;
}

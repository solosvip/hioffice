// C 今天的河：和「长河」一样，左边是前几天、中间是今天、右边是下一次。一天一个小方块，绿的成了、红的没成；今天的画在钟点上，没到点的空心
import { 定点, 常跑, 一直, 开机, 现在, 今天 } from '../共用/样例.js';
import { 几时, 哪天, 还有, 在今天, 顶 } from '../共用/说.js';
import { esc } from '../../共用/写法.js';
import { 头像 } from '../../共用/头像.js';
import { beijing } from '../../../办公楼/office/feed.js';

const 日 = 864e5, 几天 = 6, 位 = (t) => ((t - 今天) / 日) * 100, 前几天 = Array.from({ length: 几天 }, (_, i) => 今天 - (几天 - i) * 日);
const 那天 = (x, 零点) => { // 那天跑了没有、成没成；不该跑的是空
  if (!x.上) return 一直.includes(x) ? x.好 : null;
  if (!x.说法 || x.说法.startsWith('每天')) return true;
  return beijing(零点).周 === beijing(x.上.时).周 ? x.上.成 : null;
};
const 方块 = (x) => 前几天.map((t) => { const 成 = 那天(x, t); return `<i data-s="${成 === null ? 'off' : 成 ? 'ok' : 'bad'}"></i>`; }).join('');
const 点 = (t, 态) => `<i class="run" data-s="${态}" style="left:${位(t)}%"><small>${几时(t)}</small></i>`;
const 河 = (x) => {
  if (x.隔) return `<i class="flow" data-beat style="width:${位(现在)}%"></i><i class="flow later" style="left:${位(现在)}%"></i>`;
  if (开机.includes(x)) return '';
  if (!x.下) return `<i class="flow" style="width:${位(现在)}%"></i>`;
  return (在今天(x.上.时) ? 点(x.上.时, x.上.成 ? 'ok' : 'bad') : '') + (在今天(x.下) ? 点(x.下, 'wait') : '');
};
const 行 = (x, 说, 下) => `<li class="row">
    <div class="who"><img src="${头像(x.样子, { px: 32, 状态: x.上?.成 === false ? 'error' : 'done' })}" width="32" height="32" alt="">
      <div><h3>${esc(x.名)}</h3><p class="kind">${说}</p></div></div>
    <div class="past">${方块(x)}</div><div class="day">${河(x)}</div><p class="next">${下}</p></li>`;
const 今天的 = (x) => 在今天(x.上.时) || 在今天(x.下), 钟点 = (t) => (t + 8 * 36e5) % 日;
const 排 = [...定点].sort((a, b) => 今天的(b) - 今天的(a) || (今天的(a) ? 钟点(a.下) - 钟点(b.下) : a.下 - b.下)); // 今天有班的按几点排，点就斜着往下走
const 行们 = [...排.map((x) => 行(x, x.说法, `<b>${还有(x.下)}后</b>${哪天(x.下)} ${几时(x.下)}`)),
  ...常跑.map((x) => 行(x, `每 ${x.隔} 分钟`, `<b>${还有(x.上.时 + x.隔 * 6e4)}后</b>跑个不停`)),
  ...一直.map((x) => 行(x, '一直开着', '<b>开着</b>没断过')), ...开机.map((x) => 行(x, '开机跑一次', '<b>下次开机</b>上回成了'))];
document.getElementById('root').innerHTML = `${顶()}
  <div class="card river"><div class="row head"><span></span>
      <div class="past">${前几天.map((t) => `<span><b>${beijing(t).日}</b>${beijing(t).周}</span>`).join('')}</div>
      <div class="day"><b class="today">今天</b>${[0, 6, 12, 18].map((h) => `<span style="left:${(h / 24) * 100}%">${h}</span>`).join('')}
        <em style="left:${位(现在)}%">现在</em></div><p class="next">下一次</p></div>
    <ol style="--now:${位(现在)}%">${行们.join('')}</ol></div>`;

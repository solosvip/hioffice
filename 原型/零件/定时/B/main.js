// B 值班钟：一圈是今天的 24 小时，小人坐在自己上班的钟点上：跑完的醒着，没到点的还睡着；常跑的几个一直在钟面中间
import { 定点, 开机, 现在, 今天 } from '../共用/样例.js';
import { 几时, 哪天, 还有, 在今天, 都在跑, 顶 } from '../共用/说.js';
import { esc } from '../../共用/写法.js';
import { 头像 } from '../../共用/头像.js';

const 日 = 864e5, 圈 = (t) => ((t - 今天) / 日) * 2 * Math.PI, 半 = 36, 周长 = 2 * Math.PI * 半;
const 在 = (角, r) => `left:${50 + Math.sin(角) * r}%;top:${50 - Math.cos(角) * r}%`;
const 当班 = 定点.map((x) => ({ ...x, 时: 在今天(x.上.时) ? x.上.时 : x.下, 完: 在今天(x.上.时) })).filter((x) => 在今天(x.时));
const 不当班 = 定点.filter((x) => !当班.some((y) => y.名 === x.名));
const 脸 = (x, px, 状态) => `<img src="${头像(x.样子, { px, 状态, 转: 0 })}" width="${px}" height="${px}" alt="">`;
const 线 = (角, 里, 外, 类 = '') => `<line${类} x1="${50 + Math.sin(角) * 里}" y1="${50 - Math.cos(角) * 里}"
  x2="${50 + Math.sin(角) * 外}" y2="${50 - Math.cos(角) * 外}"/>`;
const 钟点 = (h) => (h / 24) * 2 * Math.PI;
const 座态 = (x) => (!x.完 ? 'wait' : x.上.成 ? 'ok' : 'bad');
const 座 = (x, i) => `<div class="seat" style="${在(圈(x.时), 半)};--i:${i}" data-s="${座态(x)}">${脸(x, 48, x.完 ? 'done' : 'idle')}</div>
  <p class="tag" style="${在(圈(x.时), 47)}"><b>${esc(x.名)}</b>${几时(x.时)}</p>`;
const 一条 = (x, 状态, 小, 右, 右小, 坏) => `<li>${脸(x, 32, 状态)}<span>${esc(x.名)}<small>${esc(小)}</small></span>
  <em${坏 ? ' class="bad"' : ''}>${右}<small>${右小}</small></em></li>`;
const 接下来 = [...定点].sort((a, b) => a.下 - b.下).slice(0, 4).map((x) => 一条(x, 'idle', x.干什么, `${还有(x.下)}后`, `${哪天(x.下)} ${几时(x.下)}`));
const 歇着 = 不当班.map((x) => 一条(x, x.上.成 ? 'idle' : 'error', x.说法, x.上.成 ? '上回成了' : '上回没成', `${还有(x.下)}后再跑`, !x.上.成));
const 不看钟 = [...都在跑, ...开机.map((x) => ({ ...x, 说法: '开机跑一次' }))].map((x) => `<span>${esc(x.名)} ${x.说法}</span>`);
document.getElementById('root').innerHTML = `${顶()}
  <div class="card duty"><div class="clock">
    <svg viewBox="0 0 100 100" aria-hidden="true"><circle class="rim" cx="50" cy="50" r="${半}"/>
      <circle class="gone" cx="50" cy="50" r="${半}" stroke-dasharray="${((现在 - 今天) / 日) * 周长} ${周长}" transform="rotate(-90 50 50)"/>
      ${Array.from({ length: 24 }, (_, h) => 线(钟点(h), h % 6 ? 30 : 29, 31)).join('')}${线(圈(现在), 21, 39, ' class="hand"')}</svg>
    ${[0, 6, 12, 18].map((h) => `<b class="hour" style="${在(钟点(h), 26)}">${h}</b>`).join('')}${当班.map(座).join('')}
    <div class="mid"><time>${几时(现在)}</time><p class="kind">一直在跑</p><div class="crew">${都在跑.map((x) => 脸(x, 24, 'done')).join('')}</div></div></div>
  <div class="side"><h3>接下来</h3><ol>${接下来.join('')}</ol><h3>今天不当班</h3><ol>${歇着.join('')}</ol>
    <h3>不看钟点的</h3><p class="kind any">${不看钟.join('')}</p></div></div>`;

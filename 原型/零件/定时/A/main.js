// A 发车牌：像车站的大牌子，下一班最早的在最上面；常跑的、一直开着的是班车，放在牌子下面
import { 定点, 开机 } from '../共用/样例.js';
import { 几时, 哪天, 还有, 都在跑, 顶 } from '../共用/说.js';
import { esc } from '../../共用/写法.js';
import { 头像 } from '../../共用/头像.js';

const 翻 = (t) => 几时(t).padStart(5, '0').split(':').map((x) => `<i>${x}</i>`).join('<s>:</s>');
const 上 = (x) => (x.上.成 ? `<span class="last">${哪天(x.上.时)} ${几时(x.上.时)} 准点</span>` : `<span class="last miss">${哪天(x.上.时)} ${几时(x.上.时)} 没成</span>`);
const 小人 = (x, px) => `<img src="${头像(x.样子, { px, 状态: x.好 === false ? 'error' : 'done' })}" width="${px}" height="${px}" alt="">`;
const 一班 = (x, i) => `<div class="line" style="--i:${i}"${i ? '' : ' data-next'}><span class="day">${哪天(x.下)}</span><time class="flap">${翻(x.下)}</time>
    <div class="job"><h3>${esc(x.名)}</h3><p>${esc(x.干什么)}</p></div><span class="how">${x.说法}</span>${上(x)}<span class="left">${还有(x.下)}</span></div>`;
const 班车 = (x) => `<li class="card">${小人(x, 40)}<div><h3>${esc(x.名)}</h3><p class="kind">${x.说法}</p></div><i class="dot" title="好着"></i></li>`;
const 牌头 = ['下一班', '', '干什么', '多久一班', '上一班', '还有'].map((x) => `<span>${x}</span>`).join('');
document.getElementById('root').innerHTML = `${顶()}
  <div class="board"><div class="line head">${牌头}</div>${[...定点].sort((a, b) => a.下 - b.下).map(一班).join('')}</div>
  <ul class="bus">${[...都在跑, ...开机.map((x) => ({ ...x, 说法: '开机跑一次' }))].map(班车).join('')}</ul>`;

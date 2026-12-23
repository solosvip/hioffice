// 看板服务发的网页走真数据，别处打开的还是示例
import { live } from '../../../办公楼/office/feed.js';
import { 头像 } from '../../共用/头像.js';
import { 图标 } from '../../共用/图标.js';
import { 认样子 } from '../../共用/认样子.js';
import { 坏多久 } from './坏多久.js';

const 小人 = (样) => `<img class="face" src="${头像(样, { px: 40, 状态: 'idle' })}" width="40" height="40" alt="">`;
// AI 额度用那家自己的图标；你答了的事是当时问你的那个小人；别的按名字认一个，每次都一样
const 画图 = (x, 快照) => (x.类 === 'AI 额度' ? 图标(x) : 小人(认样子(快照)(x.项目 ?? '', x.窗口 ?? x.名)));

document.documentElement.classList.toggle('embed', new URLSearchParams(location.search).has('embed'));
const 图 = 坏多久(document.getElementById('root'));
if (live) (await import('./真数据.js')).接上(图, 画图);
else {
  const { 毛病, 都好的, 现在 } = await import('../共用/样例.js'), 看着 = {};
  for (const x of [...毛病, ...都好的]) 看着[x.类] = (看着[x.类] ?? 0) + 1;
  图.换({ 行们: 毛病.map((x) => ({ ...x, 急: x.态 === 'bad', 图: x.类 === 'AI 额度' ? 图标(x) : 小人(x.样子) })), 看着, 现在 });
}

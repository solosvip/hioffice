// 看板服务发的网页走真数据，别处打开的还是示例
import { live } from '../../../办公楼/office/feed.js';
import { 报高 } from '../../共用/嵌着.js';
import { 头像 } from '../../共用/头像.js';
import { 认样子 } from '../../共用/认样子.js';
import { 班次 } from './班次.js';

const 小人 = (样, x) => `<img class="face" src="${头像(样, { px: 40, 状态: x.态 === '好' ? 'done' : 'error' })}" width="40" height="40" alt="">`;

// 样例那三句点了以后交给外面那一页：它放进话筒，不替你发（我的办公室/main.js 认）
const 说一句 = (句) => { window.parent.postMessage({ 说一句: 句 }, '*'); };
报高(document.getElementById('root'));
const 图 = 班次(document.getElementById('root'), { 说一句 });
if (live) (await import('./真数据.js')).接上(图, (x, 快照) => 小人(认样子(快照)('', x.名), x));
else {
  const { 们, 天, 现在 } = await import('./样例.js');
  图.换({ 们: 们.map((x) => ({ ...x, 图: 小人(x.样子, x) })), 天, 现在 });
}

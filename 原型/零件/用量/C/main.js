// 看板服务发的网页走真数据，别处打开的还是示例
import { live } from '../../../办公楼/office/feed.js';
import { 小方块 } from './小方块.js';

document.documentElement.classList.toggle('embed', new URLSearchParams(location.search).has('embed'));
const 图 = 小方块(document.getElementById('root'));
if (live) (await import('./真数据.js')).接上(图);
else { const { 家们, 现在 } = await import('../共用/样例.js'); 图.换({ 家们, 现在 }); }

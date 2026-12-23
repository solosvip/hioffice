// 看板服务发的网页走真数据，别处打开的还是示例
import { live } from '../../../办公楼/office/feed.js';
import { 长河 } from './长河.js';

document.documentElement.classList.toggle('embed', new URLSearchParams(location.search).has('embed'));
const 河 = 长河(document.getElementById('root'));
if (live) (await import('./真数据.js')).接上(河); else 河.换((await import('./样例料.js')).样例料);

// 看板服务发的网页走真数据，别处打开的还是示例
import { live } from '../../../办公楼/office/feed.js';
import { 报高, 听外面 } from '../../共用/嵌着.js';
import { 长河 } from './长河.js';

报高(document.getElementById('root'));
// 铺在极简版的左边时：点了哪个项目告诉外面；外面说看哪个、指着哪个，这里跟着（极简/长河铺开/铺开.js）
const 河 = 长河(document.getElementById('root'), { 点了(名) { window.parent.postMessage({ 点了: 名 }, '*'); } });
听外面(({ 看项目, 指着, 最矮 }) => {
  if (看项目) 河.看项目(看项目);
  if (指着 !== undefined) 河.指着(指着);
  if (最矮) 河.匀开();
});
if (live) (await import('./真数据.js')).接上(河); else 河.换((await import('./样例料.js')).样例料);

// 长河接真数据：快照里的「日记印」变了就去取一份新的；时间一直在走，每分钟重画一次
// 对外：接上(河)；订日记(fn) → 退订：手上有日记就马上叫 fn(日记)，以后每换一份都叫
import { live, subscribe } from '../../../办公楼/office/feed.js';
import { 真料 } from './真料.js';

const 订的 = new Set();
let 印 = null, 手上的 = null, 取着 = false, 跟着 = false; // 印：最新的快照说日记是哪一份；跟着：已经在跟着快照走

// 日记整页只取一份：嵌在别的页面里就从外层那儿拿，和 feed.js 收推送一个办法。极简版里长河和最外那页隔着早会，早会不管日记，
// 就一层层接着往外找。哪一层都没有，才自己取
function 外层() {
  try {
    for (let 窗 = window; 窗 !== 窗.parent; ) {
      窗 = 窗.parent;
      if (窗.__订日记) return 窗.__订日记;
    }
  } catch { /* 外层是别家的网页，读不到 */ }
  return null;
}

async function 取() {
  if (取着) return;
  取着 = true;
  let 换了 = false;
  try {
    while (印 !== 手上的?.印) { // 取的时候又变了就再取一次
      const 回 = await fetch('/api/diary', { cache: 'no-store' });
      if (!回.ok) throw new Error(回.status);
      const 新 = await 回.json(), 一样 = 新.印 === 手上的?.印;
      手上的 = 新;
      换了 = true;
      if (一样) break;                 // 快照还没跟上来，等它下次推
    }
  } catch { setTimeout(取, 3000); }
  取着 = false;
  if (换了) for (const fn of 订的) try { fn(手上的); } catch (e) { reportError(e); } // 一处出错不连累别处
}

export function 订日记(fn) {
  const 订 = 外层();
  if (订) {
    const 退 = 订(fn);
    addEventListener('pagehide', 退); // 这一页被拿掉时退订
    return 退;
  }
  订的.add(fn);
  if (手上的) fn(手上的);
  if (!跟着) {
    跟着 = true;
    subscribe((新) => { if (新.断了) return; 印 = 新.日记印; if (印 !== 手上的?.印) 取(); });
  }
  return () => 订的.delete(fn);
}
if (live) globalThis.__订日记 = 订日记;

export function 接上(河) {
  let 快照 = null, 日记 = null;
  const 画 = () => { if (快照 && 日记) 河.换(真料(日记, 快照, Date.now())); };
  河.说('正在接上看板…');
  subscribe((新) => { 快照 = 新; if (新.断了 || 新.日记印 === 日记?.印) 画(); }); // 日记也换了：等新的那份到了一起画
  订日记((新) => { 日记 = 新; 画(); });
  setInterval(画, 60000);
}

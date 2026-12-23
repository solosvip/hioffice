// 长河接真数据：快照里的「日记印」变了就去取一份新的；时间一直在走，每分钟重画一次
import { subscribe } from '../../../办公楼/office/feed.js';
import { 真料 } from './真料.js';

export function 接上(河) {
  let 快照 = null, 日记 = null, 取着 = false;
  const 画 = () => { if (快照 && 日记) 河.换(真料(日记, 快照, Date.now())); };
  async function 取() {
    if (取着) return;
    取着 = true;
    try {
      while (快照.日记印 !== 日记?.印) { // 取的时候又变了就再取一次
        const 回 = await fetch('/api/diary', { cache: 'no-store' });
        if (!回.ok) throw new Error(回.status);
        const 新 = await 回.json(), 一样 = 新.印 === 日记?.印;
        日记 = 新;
        if (一样) break;                 // 快照还没跟上来，等它下次推
      }
    } catch { setTimeout(取, 3000); }
    取着 = false;
    画();
  }
  河.说('正在接上看板…');
  subscribe((新) => { 快照 = 新; if (!新.断了 && 新.日记印 !== 日记?.印) 取(); else 画(); });
  setInterval(画, 60000);
}

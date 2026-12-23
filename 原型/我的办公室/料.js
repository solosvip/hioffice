// 标签上的件数和那句话，料从哪来。料们的样子见 算要紧.js 开头。
// 跟着料(收)：一上来给一次；以后快照变了、过了一分钟都重算，写出来的和上回不一样才再给。
//   看板服务发的网页：每块用它自己的 真料()，和点进去看到的是同一份；还没到的是 null，不拿示例顶
//   别处打开（零件库、问答台里的小样）：给 示例料()，和右边几页自己的示例是同一份
import { beijing, live, subscribe } from '../办公楼/office/feed.js';
import { createLiveModel } from '../零件/进度/M/真数据.js';
import { 订日记 } from '../零件/动态日记/D/真数据.js';
import { 真料 as 动态料 } from '../零件/动态日记/D/真料.js';
import { 真料 as 用量料 } from '../零件/用量/C/真数据.js';
import { 真料 as 出问题料 } from '../零件/出问题/C/真数据.js';
import { 真料 as 定时料 } from '../零件/定时/D/真数据.js';
import { 算要紧 } from './算要紧.js';
import { createModel } from '../零件/进度/M/model.js';
import { 样例料 } from '../零件/动态日记/D/样例料.js';
import { 家们, 现在 as 用量时 } from '../零件/用量/共用/样例.js';
import { 毛病, 现在 as 出事时 } from '../零件/出问题/共用/样例.js';
import { 们 as 班们, 现在 as 定时时 } from '../零件/定时/D/样例.js';

export const 示例料 = () => ({
  早会: { 等你: createModel().groups.filter((g) => g.need).length },
  动态: 样例料,
  用量: { 家们, 现在: 用量时 },
  出问题: { 行们: 毛病.map((x) => ({ ...x, 急: x.态 === 'bad' })), 现在: 出事时, 说: '' }, // 真数据的行写的是「急」
  定时: { 们: 班们, 现在: 定时时, 说: '' },
});

const 断 = { lost: '和看板断开了', down: '连不上问答台' };

function 跟着真的(收) {
  const 会 = createLiveModel(); // 几件在等你，照早会自己的算法：刚答掉的先藏着，断开时不留旧的
  let 快照 = null, 日记 = null, 上回 = '', 算过 = {};
  // 「动态」算一遍要十几毫秒，又只跟日记、通不通、今天是哪天走：别的变了不重算
  function 动态(现在) {
    const 印 = [快照.连上, 快照.断了, beijing(现在).日序].join();
    if (算过.日记 !== 日记 || 算过.印 !== 印) 算过 = { 日记, 印, 料: 动态料(日记, 快照, 现在) };
    return 算过.料;
  }
  const 各块 = {
    早会: () => { 会.load(快照); return { 等你: 会.today.need, 说: 断[会.link] }; },
    动态: (现在) => 日记 && 动态(现在),
    用量: (现在) => 用量料(快照, 现在),
    出问题: (现在) => 出问题料(快照, 现在),
    定时: (现在) => 定时料(快照, 现在),
  };
  function 给() {
    const 料们 = {}, 写的 = [], 现在 = Date.now();
    for (const [号, 做] of Object.entries(各块)) {
      try {
        const 料 = 快照 && 做(现在);
        写的.push(算要紧({ [号]: 料 })[号]);
        料们[号] = 料;
      } catch (e) { 料们[号] = null; reportError(e); } // 一块的料坏了，另外四块照写
    }
    const 这回 = JSON.stringify(写的);
    if (这回 === 上回) return;
    上回 = 这回;
    收(料们);
  }
  给();
  subscribe((新) => { 快照 = 新; 给(); });
  订日记((新) => { 日记 = 新; 给(); });
  // 早会里刚答掉一件：它当场就藏了，快照要晚几秒才跟上，标签跟着它减
  addEventListener('message', (e) => { if (e.origin === location.origin && e.data?.早会 === '答掉') { 会.sent(e.data.件); 给(); } });
  addEventListener('storage', 给); // 左边长河里刚藏起来、放回来一个项目（动态日记/D/藏着谁.js）：那句「今天做完几件」当场跟着改
  setInterval(给, 60000);
}

export const 跟着料 = (收) => (live ? 跟着真的(收) : 收(示例料()));

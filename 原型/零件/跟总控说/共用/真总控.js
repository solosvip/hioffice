// 真的总控：它的样子由看板服务推来（feed.js 的 subscribeBoss），你说的、点的发给服务（约定见 .scratch/看板第一版/真数据接口.md「跟总控说话」）。
// 真总控() 对外和 假总控.js 一样 → { 看() → 现在, 变(fn), 说(字, 替), 叫它来(), 去看(), 换({ 工具, 模型 }), 没说完的, 记着(字) }
//   后面四个都回一个 Promise：{ 错 } 没成，给你看的一句；{ 话 } 成了，另有一句要告诉你。替：这句是「再说一遍」，顶掉那条没送到的
//   没说完的：{ 字, 按过 } 上回留在框里、还没说出去的；按过：已经按了回车，碰上 hioffice 重开没送成。记着(字)：框里现在的字，存在这台电脑上，应用关了再开还在
// 你说的那句先摆上，不等服务回。每句的号由这一页编，服务照着用：推过来的那份里有这个号了，先摆的那条就撤掉，不会出现两条。
import { subscribe, subscribeBoss } from '../../../办公楼/office/feed.js';
import { 认样子 } from '../../共用/认样子.js';

const 存着 = '总控-没说完的';
function 取回() { try { return JSON.parse(localStorage.getItem(存着)) ?? {}; } catch { return {}; } }
function 存(x) { try { if (x.字 || x.刷过) localStorage.setItem(存着, JSON.stringify(x)); else localStorage.removeItem(存着); } catch { /* 存不下就算了，不耽误说话 */ } }

const 编号 = () => `页-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export function 真总控() {
  const 听 = new Set(), 上回 = 取回();
  let 来的 = { 态: '连着', 等什么: '', 可看: false, 由谁: null, 能选: [], 件们: [] }, 先摆的 = [], 认 = 认样子({ 组: [] });
  // 派出去的人照早会上的样子画
  const 配 = (件) => (件.窗?.length ? { ...件, 窗: 件.窗.map((w) => ({ ...w, 样: 认(w.项目, w.全名) })) } : 件);
  const 现在 = () => {
    const 件们 = [...来的.件们, ...先摆的].map(配), 头 = 件们.findIndex((x) => x.态 !== '做完' && x.态 !== '没送到');
    // 它闲着、前头又没有别的，这一句就不是在排队，是正在交给它
    if (['闲', '连着'].includes(来的.态) && 件们[头]?.态 === '排着') 件们[头] = { ...件们[头], 态: '送着' };
    return { ...来的, 态: 来的.断了 ? '断了' : 来的.态, 件们 };
  };
  const 报 = () => { const x = 现在(); for (const fn of 听) fn(x); };
  subscribeBoss((x) => {
    const 有 = new Set(x.件们.map((y) => y.号));
    来的 = x; 先摆的 = 先摆的.filter((y) => !有.has(y.号)); 报();
  });
  subscribe((快照) => { 认 = 认样子(快照); if (来的.件们.some((x) => x.窗?.length)) 报(); });

  async function 发(路, 身, 字 = '') {
    let 回;
    try {
      回 = await fetch(`/api/boss/${路}`, { method: 'POST', body: JSON.stringify(身),
        headers: { 'Content-Type': 'application/json', 'X-Hioffice-Key': globalThis.__总控口令 ?? '' } });
    } catch { return { 错: '没连上 hioffice，它可能刚关掉' }; }
    if (回.status === 401 && !(Date.now() - 上回.刷过 < 60e3)) { // hioffice 重开过，口令换了：刷新一下就好，要说的那句带过去。刚刷过还不对就别一直刷
      存({ 字: 字 || 取回().字, 按过: !!字, 刷过: Date.now() });
      location.reload();
      return new Promise(() => {});
    }
    return 回.json().catch(() => ({ 错: 'hioffice 没说清成没成，看看下面有没有这句' }));
  }

  return {
    看: 现在, 没说完的: { 字: 上回.字 ?? '', 按过: !!上回.按过 }, 记着: (字) => 存({ 字 }),
    变(fn) { 听.add(fn); fn(现在()); },
    async 说(字, 替) {
      const 件 = { 号: 编号(), 说: 字.trim(), 几时: Date.now(), 态: '排着', 步: [], 答: '', 用秒: 0, 窗: [] };
      const 顶 = 替 === undefined ? null : 来的.件们.find((x) => x.号 === 替);
      if (顶) 来的 = { ...来的, 件们: 来的.件们.filter((x) => x !== 顶) };
      先摆的.push(件); 报();
      const 果 = await 发('say', { 说: 件.说, 号: 件.号, ...(顶 && { 替 }) }, 件.说);
      if (果.错) { // 没收下：先摆的撤掉，顶掉的那条放回来
        先摆的 = 先摆的.filter((x) => x !== 件);
        if (顶 && !来的.件们.some((x) => x.号 === 替)) 来的 = { ...来的, 件们: [...来的.件们, 顶].sort((a, b) => a.几时 - b.几时) };
        报();
      }
      return 果;
    },
    叫它来: () => 发('call', {}), 去看: () => 发('show', {}), 换: (由谁) => 发('role', 由谁),
  };
}

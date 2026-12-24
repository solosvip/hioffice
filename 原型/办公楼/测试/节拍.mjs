// 画面的钟由测试一拍一拍推，一拍就是屏幕刷新一下：数一秒画几帧，机器忙不忙都一样；小人走三秒的路，几百毫秒就推完。
// 用法：await 页.addInitScript(节拍)；页面开好以后在页面里 await __接拍()，再 await __走拍(推几下, 屏幕一秒刷新几下)。
//   __接拍({ 连定时: true })  往后新定的 setTimeout、setInterval 也归这只钟（隔一会儿看一眼、过半秒收走这类），不写就照真时间走
//   __真帧()                  等屏幕真的刷新完一下：窗口变了大小，要真刷新过页面才收到通知。一下要几十毫秒，能推钟就别等它
// 接手以后别再用 playwright 的 page.clock 钉时钟，两边会打架；也别用它的 waitForFunction 等，那个靠画面循环来看，钟不推就一直不看。
export function 节拍() {
  const 帧 = window.requestAnimationFrame.bind(window), 撤帧 = window.cancelAnimationFrame.bind(window), 几点 = performance.now.bind(performance);
  const 真等 = window.setTimeout.bind(window);
  let 钟 = null, 等着 = new Map(), 这批 = new Map(), 闹钟 = null, 号 = 0; // 号往负里数，和浏览器自己发的不重
  performance.now = () => 钟 ?? 几点();
  window.requestAnimationFrame = (f) => {
    if (钟 === null) return 帧(f);
    等着.set(--号, f);
    return 号;
  };
  window.cancelAnimationFrame = (n) => { if (!等着.delete(n) && !这批.delete(n)) 撤帧(n); };
  for (const [定, 撤, 反复] of [['setTimeout', 'clearTimeout', false], ['setInterval', 'clearInterval', true]]) {
    const 真定 = window[定].bind(window), 真撤 = window[撤].bind(window);
    window[定] = (f, 多久 = 0, ...参) => {
      if (!闹钟) return 真定(f, 多久, ...参);
      闹钟.set(--号, { 到: 钟 + 多久, 隔: 反复 ? Math.max(1, 多久) : 0, 叫: () => f(...参) });
      return 号;
    };
    window[撤] = (n) => { if (!闹钟?.delete(n)) 真撤(n); };
  }
  window.__真帧 = () => new Promise((好) => 帧(() => 真等(好, 0))); // 刷新时先叫这些，再排版、再说谁变了大小：等到下一件事，这一下才算完
  // 接过来以后要的帧都先记着。手头已经要出去的那一帧得等它真的走完（机器忙时可能好几秒）：它排在前面，等到我们这一下它就走完了。
  // 那一帧带的是真时间，画面拿它当「上次画的时刻」：钟得跟着对一回，不然要推到追上它才有下一笔
  window.__接拍 = async ({ 连定时 = false } = {}) => {
    钟 = 几点();
    if (连定时) 闹钟 = new Map();
    await window.__真帧();
    钟 = 几点();
  };
  window.__走拍 = async (几下, 每秒 = 60) => {
    for (let i = 0; i < 几下; i++) {
      钟 += 1000 / 每秒;
      for (const [n, x] of [...(闹钟 ?? [])].sort(([, a], [, b]) => a.到 - b.到)) {
        if (x.到 > 钟 || !闹钟.has(n)) continue; // 没到点，或者刚被前一个撤掉
        if (x.隔) x.到 += x.隔; else 闹钟.delete(n);
        x.叫();
        await null;
      }
      这批 = 等着;
      等着 = new Map();
      for (const f of 这批.values()) f(钟);
      await null; // 走完一段、落了地才接着做的事，在两拍之间做
    }
  };
}

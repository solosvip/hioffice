// 数画面一秒画几帧的走查共用的：画面的钟由测试一拍一拍推，一拍就是屏幕刷新一下，机器忙不忙数出来都一样。
// 用法：await 页.addInitScript(节拍)；页面开好以后在页面里 await __接拍()，再 await __走拍(推几下, 屏幕一秒刷新几下)。
// 接手以后别再用 playwright 的 page.clock 钉时钟，两边会打架。
export function 节拍() {
  const 帧 = window.requestAnimationFrame.bind(window), 几点 = performance.now.bind(performance);
  let 钟 = null, 等着 = [];
  performance.now = () => 钟 ?? 几点();
  window.requestAnimationFrame = (f) => (钟 === null ? 帧(f) : 等着.push(f));
  // 接过来以后要的帧都先记着。手头已经要出去的那一帧得等它真的走完（机器忙时可能好几秒），所以等两个真帧
  window.__接拍 = () => new Promise((好) => { 钟 = 几点(); 帧(() => 帧(好)); });
  window.__走拍 = async (几下, 每秒 = 60) => {
    for (let i = 0; i < 几下; i++) {
      钟 += 1000 / 每秒;
      const 这批 = 等着;
      等着 = [];
      for (const f of 这批) f(钟);
      await null; // 走完一段、落了地才接着做的事，在两拍之间做
    }
  };
}

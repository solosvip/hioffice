// 极简版的左边 · 长河铺开：「动态和日记」那一页（动态日记/D）铺满左边，一个项目一条河：前几天、今天到现在、前面还剩什么；不放小人。
// 在等你的、正在做什么写在侧栏里，两边不重样；右边第二张标签这时写「会场」，点了小人回来。
// 对外和 进度/N/会场.js 的 createMeeting 一个样，早会那一页不用知道左边画的是什么：
//   铺开(host, model, { onPick(组 id) }) → { 好了, speaker, setSpeaker(id|null), eager(id|null), frame(), dispose() }；好了：河画出来了（换过来之前先等它）
//   组变了、做完一件这些，河自己收数据自己画，不用这里管。底下站着话筒时，河在它上面就收住（--foot，shell.js 记的），一行都不压在它底下
import { 接住 } from '../../共用/捎话.js';

const 河页 = new URL('../../动态日记/D/index.html?embed&clear&nopolish&fill&plain', import.meta.url).href;
const 顶上 = 28; // 拖窗口的那条带子，左上角还有三个系统按钮：河从它底下开始
const 淡多长 = 32; // 哪一头还有没看到的，那一头最后这一截慢慢淡掉：看得出还有，也不硬切一刀
const 最窄 = 448; // 再窄，「前面」那一摞就画到河外头去了：手机那么窄时照这么宽画，横着滑

接住(); // 河那一页的按键，早会当自己收到的

export function 铺开(host, model, { onPick }) {
  const 卷 = document.createElement('div'), 框 = document.createElement('iframe');
  let 高 = 0, 选中 = null, 画好 = null;
  const 好了 = new Promise((好) => { 画好 = 好; });
  const 说 = (话) => { 框.contentWindow?.postMessage(话, '*'); };
  const 名 = (id) => model.byId(id)?.name ?? null;
  卷.style.cssText = `position:absolute;inset:${顶上}px 0 var(--foot,0px);overflow:auto;scrollbar-width:none;` // 比窗口高时在这里滚
    + 'mask-image:linear-gradient(transparent,var(--ink) var(--up,0px),var(--ink) calc(100% - var(--down,0px)),transparent)';
  框.style.cssText = `display:block;width:max(100%, ${最窄}px);border:0`;
  框.title = '每个项目走到哪了';
  const 淡 = () => { // 快滚到头时跟着变短，到头就全露出来
    const 上 = 卷.scrollTop, 下 = 卷.scrollHeight - 卷.clientHeight - 上;
    for (const [哪头, 剩] of [['--up', 上], ['--down', 下]]) 卷.style.setProperty(哪头, `${Math.min(淡多长, Math.max(0, 剩))}px`);
  };
  const 摆 = () => { 框.style.height = `${Math.max(高, 卷.clientHeight)}px`; 淡(); };
  const 听 = (e) => {
    if (e.source !== 框.contentWindow) return;
    if (e.data?.高 > 0) { if (!高) 说({ 看项目: 名(选中) }); 高 = e.data.高; 摆(); } // 头一回报高：它听得见了
    if (e.data?.画好了) requestAnimationFrame(画好); // 这时高矮也报过来了，框摆好再露出来
    const 组 = e.data?.点了 && model.groups.find((g) => g.name === e.data.点了);
    if (组) onPick?.(组.id);
  };
  const 量 = new ResizeObserver(() => { 说({ 最矮: 卷.clientHeight }); 摆(); });
  卷.addEventListener('scroll', 淡, { passive: true });
  addEventListener('message', 听);
  host.append(卷);
  框.src = `${河页}&least=${卷.clientHeight}`; // 放进页面才量得到能用多高
  卷.append(框);
  量.observe(卷);
  摆();
  return {
    好了,
    get speaker() { return 选中; },
    setSpeaker(id) { 选中 = id ?? null; if (选中) 说({ 看项目: 名(选中) }); },
    eager: (id) => 说({ 指着: 名(id) }),
    frame() {},
    dispose() { removeEventListener('message', 听); 量.disconnect(); 卷.remove(); },
  };
}

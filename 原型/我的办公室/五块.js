// 「我的办公室」有哪五块，和把一块嵌进来的办法。没选中的几种摆法（零件/我的办公室整版/一屏/）也从这里拿。
// 打包时照这里的 src 决定装哪几块（外壳/查包.py）。
import { 接住 } from '../零件/共用/捎话.js';

const 根 = new URL('../零件/', import.meta.url).href;

接住(); // 里面那几页的按键和横滑，这一页当自己收到的

export const 五块 = [
  { 号: '早会', 名: '早会', src: '进度/M/index.html' },
  { 号: '动态', 名: '动态和日记', src: '动态日记/D/index.html' },
  { 号: '用量', 名: 'AI 用量', src: '用量/C/index.html' },
  { 号: '出问题', 名: '出问题了', src: '出问题/C/index.html' },
  { 号: '定时', 名: '定时任务', src: '定时/D/index.html' },
];

function 框子(号, 参) {
  const 块 = 五块.find((x) => x.号 === 号), 框 = document.createElement('iframe');
  框.src = `${根}${块.src}?embed&nopolish&${参}`;
  框.title = 块.名;
  框.style.cssText = 'position:absolute;top:0;left:0;display:block;border:0;transform-origin:0 0';
  return 框;
}

// 早会铺满 host（host 要有定位）。inset 是四边各让出多少 [上, 右, 下, 左]，底色照样铺满；side 是要不要它自己的侧栏；
// mic 是窗口底下正中有没有浮着随身话筒，有的话它的飘字冒在话筒上面。
// lay 是左右排还是上下排（进度/M/版式.js 的写法），不写就由它自己量。look 是会场那块画什么（进度/M/画法.js）。
// esc 是按 Esc 归不归它：外面右边翻着别的页时写 false，这一下就捎给外面。
// 之后要变就调 让({ inset, side, lay, look, esc })，只写要变的那样；镜头自己重新取景
export function 嵌早会(host, { inset = [0, 0, 0, 0], side = true, mic = false, lay = '', look = '会场', esc = true } = {}) {
  const 框 = 框子('早会', `inset=${inset.join()}&side=${side ? 1 : 0}&mic=${mic ? 1 : 0}&lay=${lay}&look=${look}`);
  let 现 = { inset, side, mic, lay, look, esc };
  const 发 = () => {
    try { if (框.contentWindow.__让) return void 框.contentWindow.__让(现); } catch { /* 隔离框里读不到，发消息 */ }
    框.contentWindow?.postMessage({ 早会: 现 }, '*');
  };
  // 它说一声「在」才听得见；在那之前改过的，这时补给它
  addEventListener('message', (e) => { if (e.source === 框.contentWindow && e.data?.早会 === '在') 发(); });
  框.style.width = 框.style.height = '100%';
  host.append(框);
  return { 框, 让: (话) => { 现 = { ...现, ...话 }; 发(); } };
}

// 另外四块：最宽照 1200 排，底色透明。host 矮了就整块等比缩一点（不低于 最小，再小字就看不清），还放不下才在 host 里滚。
// host 要有定位和 overflow: auto。撑满：内容矮于 host 时框也和 host 一样高，里面那块看得到有多高能用（用量窗口高时把格子放大）。
// 报高(高)：那一块说了自己多高、框也摆好以后叫一声。至少：那一块自己最矮多高（没缩之前的），矮了它把行距匀开；素：不画小人头像（极简版）。
// 返回 { 框, 放不下(), 改({ 至少, 素 }) }；改：只写要变的那样
export function 装块(host, 号, { 最宽 = 1200, 最小 = 0.86, 撑满 = false, 至少 = 0, 素 = false, 报高 } = {}) {
  const 框 = 框子(号, `clear&least=${至少}${素 ? '&plain' : ''}`);
  let 比 = 1, 高 = 0, 现 = { 最矮: 至少, 素 };
  const 说 = () => { 框.contentWindow?.postMessage(现, '*'); };
  const 摆 = () => {
    const W = host.clientWidth, H = host.clientHeight;
    if (!W || !H) return;
    if (高 * 比 > H) 比 = Math.max(最小, H / 高); // 只往小里收：一缩就能排得更宽、变矮，来回调会抖
    const 宽 = Math.round(Math.min(最宽, W / 比));
    框.style.width = `${宽}px`;
    框.style.height = `${撑满 ? Math.max(高, Math.floor(H / 比)) : 高 || H}px`;
    框.style.transform = `scale(${比})`;
    框.style.left = `${Math.max(0, Math.round((W - 宽 * 比) / 2))}px`;
  };
  addEventListener('message', (e) => {
    if (e.source !== 框.contentWindow || !(e.data?.高 > 0)) return;
    if (!高) 说(); // 头一回报高：它听得见了，装的时候改过的补给它
    高 = e.data.高;
    摆();
    报高?.(高);
  });
  new ResizeObserver(() => { 比 = 1; 摆(); }).observe(host);
  host.append(框);
  function 改({ 至少 = 现.最矮, 素 = 现.素 }) {
    if (至少 === 现.最矮 && 素 === 现.素) return;
    现 = { 最矮: 至少, 素 };
    说();
  }
  return { 框, 放不下: () => 高 * 比 > host.clientHeight + 1, 改 };
}

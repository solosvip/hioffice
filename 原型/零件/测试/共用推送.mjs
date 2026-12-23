// 「我的办公室」里嵌着好几块，整页只开一条收推送的长连接，外层收到再分给里面各块（原型/办公楼/office/feed.js）。
// 浏览器对同一个地址最多同时连 6 条：一块开一条，再加两块，别的请求就全卡住。
// 查五样：只开一条；数据变了里面的块都跟着变；一块出了错，别的照常；拿掉一块，别的照常；断开了每块都照实说。
import { 开场 } from './走查底子.mjs';

const 毛病 = (名) => ({ 号: `任务:${名}`, 类: '定时任务', 种: '没跑成', 名, 急: true, 从: Date.now() - 864e5, 全名: `com.me.${名}`, 定点: true, 码: 1, 话: '', 几次: [] });
const 坏的 = (名) => ({ 出问题: { 看着: { 定时任务: 2 }, 毛病: [毛病(名)], 起时: {} } });

const { b, 网址, 写, check, 断开, 收拾, 结账 } = await 开场(坏的('头一回'));
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } }), 错 = [];
  let 推送 = 0;
  p.on('request', (r) => { if (new URL(r.url()).pathname === '/api/events') 推送++; });
  p.on('pageerror', (e) => 错.push(e.message));
  await p.goto(网址);
  const 块 = (名) => p.frameLocator(`[data-block="${名}"] iframe`), 等 = (名, 选, 话) => 块(名).locator(选, 话 ? { hasText: 话 } : {}).first().waitFor({ timeout: 30000 });
  await Promise.all([等('动态和日记', '.lane'), 等('AI 用量', '.four > li'), 等('出问题', '.rows h3', '头一回'), 等('定时任务', '.river li')]);
  check(推送 === 1, '五块都出来了，整页只开一条推送', `${推送} 条`);

  写(坏的('换了一样'));
  await 等('出问题', '.rows h3', '换了一样');
  check(true, '数据变了，里面的块跟着变');

  await p.evaluate(() => { // 坏的排在前头，后头那个还收得到才算没被连累
    let 头一回 = true;
    window.__订快照(() => { if (!头一回) throw new Error('有一块坏了'); 头一回 = false; });
    window.__后头的 = [];
    window.__订快照((快照) => window.__后头的.push(快照.出问题.毛病[0].名));
  });
  写(坏的('坏了也照常'));
  await 等('出问题', '.rows h3', '坏了也照常');
  const 收到 = await p.evaluate(() => window.__后头的.join());
  check(收到 === '换了一样,坏了也照常' && 错.length > 0 && 错.every((x) => x.includes('有一块坏了')), '一块出了错：报出来，排在它后面的照常收到', 收到);

  await p.locator('[data-block="AI 用量"] iframe').evaluate((x) => x.remove());
  写(坏的('又换一样'));
  await 等('出问题', '.rows h3', '又换一样');
  check(错.every((x) => x.includes('有一块坏了')) && 推送 === 1, '拿掉一块，别的照常收到，也不另外开一条', 错.join('；'));

  断开();
  await Promise.all([等('出问题', '.off:not([hidden])', '和看板断开了'), 等('定时任务', '.sum', '和看板断开了')]);
  check(true, '和看板断开了，每一块都照实说');
} finally { await 收拾(); }
结账();

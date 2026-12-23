// 「我的办公室」里嵌着好几块，整页只开一条收推送的长连接，外层收到再分给里面各块（原型/办公楼/office/feed.js）。
// 浏览器对同一个地址最多同时连 6 条：一块开一条，再加两块，别的请求就全卡住。
// 查五样：只开一条；数据变了里面的块都跟着变；一块出了错，别的照常；拿掉一块，别的照常；断开了每块都照实说。
import { 走几段, 里面, 框在 } from './走查底子.mjs';

const 毛病 = (名) => ({ 号: `任务:${名}`, 类: '定时任务', 种: '没跑成', 名, 急: true, 从: Date.now() - 864e5, 全名: `com.me.${名}`, 定点: true, 码: 1, 话: '', 几次: [] });
const 坏的 = (名) => ({ 出问题: { 看着: { 定时任务: 2 }, 毛病: [毛病(名)], 起时: {} } });

await 走几段({
  一条推送分给几块: async ({ p, 错, 数, 写, 断开, check, 说 }) => {
    const 等 = (号, 选, 话) => 里面(p, 号).locator(选, 话 ? { hasText: 话 } : {}).first().waitFor({ timeout: 30000 });
    await Promise.all([等('用量', '.four > li'), 等('出问题', '.rows h3', '头一回'), 等('定时', '.river li')]);
    await p.click('#tab-动态'); // 动态在左边铺着：换到极简才装它
    await 等('动态', '.lane');
    check(数.推送 === 1, '五块都出来了，整页只开一条推送', `${数.推送} 条`);

    写(坏的('换了一样'));
    await 等('出问题', '.rows h3', '换了一样');
    check(true, '数据变了，里面的块跟着变');

    await p.evaluate(() => { // 坏的排在前头，后头那个还收得到才算没被连累
      let 头一回 = true;
      window.__订快照(() => { if (!头一回) throw new Error('有一块坏了'); 头一回 = false; });
      window.__后头的 = [];
      window.__订快照((快照) => { window.__后头的.push(快照.出问题.毛病[0].名); window.__收到于 = Date.now(); });
    });
    写(坏的('坏了也照常'));
    const 写于 = Date.now();
    await 等('出问题', '.rows h3', '坏了也照常');
    const 画好 = Date.now(), [收到, 收到于] = await p.evaluate(() => [window.__后头的.join(), window.__收到于]);
    check(收到 === '换了一样,坏了也照常' && 错.length > 0 && 错.every((x) => x.includes('有一块坏了')), '一块出了错：报出来，排在它后面的照常收到', 收到);
    说(`（写完 ${收到于 - 写于} 毫秒页面收到，又过 ${画好 - 收到于} 毫秒那一块画好）`); // 有一回这里花了四秒，看是推得慢还是画得慢

    await 框在(p, '用量').evaluate((x) => x.remove());
    写(坏的('又换一样'));
    await 等('出问题', '.rows h3', '又换一样');
    check(错.every((x) => x.includes('有一块坏了')) && 数.推送 === 1, '拿掉一块，别的照常收到，也不另外开一条', 错.join('；'));

    断开();
    await Promise.all([等('出问题', '.off:not([hidden])', '和看板断开了'), 等('定时', '.sum', '和看板断开了')]);
    check(true, '和看板断开了，每一块都照实说');
  },
}, {
  头一份: 坏的('头一回'), 许错: true,
  先(p) {
    const 数 = { 推送: 0 };
    p.on('request', (r) => { if (new URL(r.url()).pathname === '/api/events') 数.推送++; });
    return { 数 };
  },
});

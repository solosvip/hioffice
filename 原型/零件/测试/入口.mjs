// 原型的入口都打得开：原型首页、零件库、我的办公室上的每个链接，打开后不缺文件、不报错；办公室左边是早会、不显示「调一调」，
// 按 1～5 都到得了、都装得出来（2 是换到极简，左边铺上长河），整页不用往下滚。
// 起因（11-07）：方案从 临时/ 和 我的办公室/ 搬进 零件库，路径全换了；拍板 A、B、C 早先就因为删了共用文件打不开，没人发现。
// 自己起服务，不用开预览；六十来页，分几段同时开（办公楼/测试/分段.mjs）。要装浏览器控制工具（README）
import { 开浏览器 } from '../../办公楼/测试/开浏览器.mjs';
import { 起小服务 } from '../../办公楼/测试/小服务.mjs';
import { 分段走 } from '../../办公楼/测试/分段.mjs';

const [台, 览] = await Promise.all([起小服务(), 开浏览器()]), 根 = `${台.根}/`;
const 办公室 = '我的办公室/index.html', 几份 = 7, 一段几页 = 3;
const 名 = (u) => decodeURIComponent(new URL(u).pathname).slice(1);
// 3D 的页面一直在画，十几页一起开，光画就把处理器占满了。只看它开不开得起来的，一秒画八下
const 慢点画 = () => {
  window.requestAnimationFrame = (画) => setTimeout(() => 画(performance.now()), 125);
  window.cancelAnimationFrame = (号) => clearTimeout(号);
};
// 打开一页，等到东西都拿完了（半秒没有新的要拿）：记下报错和没拿到的文件，含 iframe 里的
async function 开(网址, 先 = 慢点画) {
  const p = await 览.newPage({ viewport: { width: 1440, height: 900 } }), 坏 = [];
  if (先) await p.addInitScript(先);
  p.on('pageerror', (e) => 坏.push(`报错：${e.message}`));
  p.on('response', (r) => { if (r.status() >= 400) 坏.push(`缺 ${名(r.url())}（${r.status()}）`); });
  p.on('requestfailed', (r) => { // 「中断」是浏览器自己不要了：框换走了、对比页用 HEAD 探方案在不在。真没有这个文件是 404，上面记着
    if (r.failure()?.errorText !== 'net::ERR_ABORTED') 坏.push(`没拿到 ${名(r.url())}`);
  });
  await p.goto(网址, { waitUntil: 'networkidle', timeout: 60000 }).catch((e) => 坏.push(`打不开：${e.message}`));
  return { p, 坏 };
}

// 两个入口页和它们上面的链接。我的办公室自己没有链接，单独一段走
const 入口们 = Promise.all(['index.html', '零件/index.html'].map(async (页) => {
  const { p, 坏 } = await 开(根 + encodeURI(页)), 链 = await p.$$eval('a[href]', (们) => 们.map((a) => a.href.split('#')[0]));
  await p.close();
  return { 页, 坏, 链 };
}));
const 重的 = (u) => /整版|跟总控说|对比|office\.html/.test(名(u)); // 一页里嵌着好几页，或者一整屋 3D：先开，别留到最后大家等它一页
const 链接们 = 入口们.then((们) => [...new Set(们.flatMap((x) => x.链))].filter((u) => u.startsWith(根) && 名(u) !== 办公室)
  .sort((甲, 乙) => 重的(乙) - 重的(甲)));
const 开链接 = (第) => async ({ check, 说 }) => {
  const 排着 = (await 链接们).filter((_, i) => i % 几份 === 第);
  await Promise.all(Array.from({ length: 一段几页 }, async () => {
    for (let u = 排着.shift(); u; u = 排着.shift()) {
      const 起 = performance.now(), { p, 坏 } = await 开(u);
      await p.close();
      check(!坏.length, `${名(u)} 打得开、不报错`, 坏.slice(0, 3).join('；'));
      说(`  ${((performance.now() - 起) / 1000).toFixed(1)} 秒`);
    }
  }));
};

// 分给两台时一台走单数段、一台走双数段：办公室那段要翻好几页，抵得上一份链接，和三份链接排在一台；另一台走四份
await 分段走({
  // 早会铺满整窗、不显示「调一调」；五张标签都到得了；整页一屏放得下
  办公室: async ({ check }) => {
    const { p, 坏 } = await 开(根 + encodeURI(办公室), null);
    check(!坏.length, `${办公室} 打得开`, 坏.join('；'));
    await p.waitForSelector('#scene iframe', { timeout: 60000 }).catch(() => {}); // 电脑忙的时候，早会要过一会儿才装出来
    const f = p.frames().find((x) => x.url().includes(encodeURI('零件/进度/M/')));
    if (f) await f.waitForFunction(() => window.__m, null, { timeout: 60000 }).catch(() => {});
    const 框 = await p.$eval('#scene iframe', (e) => {
      const r = e.getBoundingClientRect();
      return { w: r.width, h: r.height, iw: innerWidth, ih: innerHeight };
    });
    check(f && await f.evaluate(() => !!window.__m), '我的办公室：左边是早会（各组进度 M）');
    check(框.w === 框.iw && 框.h === 框.ih, '我的办公室：早会和窗口一样大', `${框.w}×${框.h}，窗口 ${框.iw}×${框.ih}`);
    check(f && await f.evaluate(() => !document.querySelector('.polish')), '我的办公室：早会里不显示「调一调」');
    const 翻到 = [];
    for (const [键, 号] of [['3', '用量'], ['4', '出问题'], ['5', '定时']]) {
      await p.keyboard.press(键);
      翻到.push(await p.waitForSelector(`#page-${号}.on.ready iframe`, { timeout: 60000 }).then((x) => x.getAttribute('title'), () => '没装出来'));
    }
    check(翻到.join() === 'AI 用量,出问题了,定时任务', '我的办公室：按 3～5 翻到右边另外三页，都装得出来', 翻到.join('、'));
    await p.keyboard.press('1');
    const 回来 = await p.waitForFunction(() => !document.querySelector('.page.on'), null, { timeout: 5000 }).then(() => true, () => false);
    check(回来, '我的办公室：按 1 翻回「进行中」');
    await p.keyboard.press('2');
    const 河 = p.frameLocator('#scene iframe').frameLocator('iframe[title="每个项目走到哪了"]').locator('.lane').first();
    check(await 河.waitFor({ timeout: 60000 }).then(() => true, () => false), '我的办公室：按 2 换到极简，左边铺上长河');
    const 多出 = await p.evaluate(() => { const d = document.documentElement; return Math.max(d.scrollHeight - innerHeight, d.scrollWidth - innerWidth); });
    check(多出 <= 0, '我的办公室：一屏放得下，不用滚', `多出 ${多出}`);
    check(!坏.length, '我的办公室：不报错', 坏.join('；'));
    await p.close();
  },
  ...Object.fromEntries(Array.from({ length: 几份 }, (_, i) => [`链接第 ${i + 1} 份`, 开链接(i)])),
  入口页: async ({ check }) => { for (const { 页, 坏 } of await 入口们) check(!坏.length, `${页} 打得开`, 坏.join('；')); },
}, { 同时: 几份 + 2 });

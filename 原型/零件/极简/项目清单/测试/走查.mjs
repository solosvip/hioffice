// 项目清单在浏览器里走一遍：几种大小都不压、不切、点得到；翻册子时行不上下动；答掉一件、又来一件、少一个项目都是滑过去。
// 要先装浏览器控制工具（见 README）。node 原型/零件/极简/项目清单/测试/走查.mjs；ENGINE=webkit PW_DIR=<夹> 换成 Mac 应用那种内核跑
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { 开浏览器 } from '../../../../办公楼/测试/开浏览器.mjs';

const 仓库 = fileURLToPath(new URL('../../../../../', import.meta.url));
const 型 = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const 服 = http.createServer(async (求, 回) => {
  const 全 = join(仓库, normalize(decodeURIComponent(new URL(求.url, 'http://x').pathname)));
  const 体 = await readFile(全).catch(() => null);
  回.writeHead(体 ? 200 : 404, { 'content-type': `${型[extname(全)] ?? 'application/octet-stream'}; charset=utf-8` }).end(体);
});
await new Promise((好) => 服.listen(0, '127.0.0.1', 好));
const 览 = await 开浏览器();
const res = [], check = (ok, what, got = '') => { res.push(ok); if (!ok) console.log(`✗ ${what}  · ${typeof got === 'string' ? got : JSON.stringify(got)}`); };

async function 开([width, height], 几, 参 = {}) {
  const 页 = await (await 览.newContext({ viewport: { width, height }, ...参 })).newPage(), 错 = [];
  页.on('pageerror', (e) => 错.push(e.message));
  页.on('response', (r) => r.status() >= 400 && 错.push(`${r.status()} ${decodeURI(r.url())}`));
  await 页.goto(encodeURI(`http://127.0.0.1:${服.address().port}/原型/零件/极简/项目清单/index.html?bare=84&几=${几}`));
  await 页.waitForSelector('.pl.live');
  return { 页, 错 };
}

// —— 摆得对不对：左边那块真会有的几种大小（三种窗口 × 册子翻窄翻宽） ——
const 大小 = [[1351, 1308], [1118, 1308], [686, 1308], [874, 900], [536, 900], [714, 800], [552, 640]];
async function 看([w, h], 几) {
  const { 页, 错 } = await 开([w, h], 几), 名 = `${w}×${h}、${几} 组`;
  const 量 = await 页.evaluate(() => {
    const 露 = (e) => {
      const s = getComputedStyle(e);
      return s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0 && e.getClientRects().length > 0;
    };
    const 字们 = ['.pl-who b', '.pl-who small', '.pl-ask b', '.pl-ask small', '.pl-look', '.pl-at', '.pl-n', '.pl-now', '.pl-t',
      '.pl-way li[data-name] b', '.pl-way li[data-name] small'].join();
    const 出 = { 压: [], 外: [], 切: [], 漏: [], 按: [], 高处: [], 滚: document.querySelector('.pl').hasAttribute('data-roll'), 行: 0 };
    for (const 行 of document.querySelectorAll('.pl-row')) {
      出.行 += 1;
      const 块 = [...行.querySelectorAll(字们)].filter(露).map((e) => {
        const g = document.createRange(); g.selectNodeContents(e);
        const 字 = g.getBoundingClientRect(), 框 = e.getBoundingClientRect(); // 省略掉的部分不算，按框截
        return { 说: `${行.dataset.id}「${e.textContent.trim().slice(0, 10)}」`, 步: !!e.closest('li') && e.localName === 'b', 全: e.scrollWidth <= e.clientWidth + 1,
          l: Math.max(字.left, 框.left), r: Math.min(字.right, 框.right), t: 框.top, b: 框.bottom, e };
      });
      const 行框 = 行.getBoundingClientRect();
      块.forEach((甲, i) => {
        for (const 乙 of 块.slice(i + 1)) if (甲.l < 乙.r - 0.5 && 乙.l < 甲.r - 0.5 && 甲.t < 乙.b - 0.5 && 乙.t < 甲.b - 0.5) 出.压.push(`${甲.说} 压 ${乙.说}`);
        if (甲.l < 16 || 甲.r > innerWidth - 16 || 甲.t < 行框.top || 甲.b > 行框.bottom) 出.外.push(甲.说);
        if (甲.步 && !甲.全) 出.切.push(甲.说);
      });
      // 正在做的每一步：要么名字都写在自己那段底下，要么写成一行话，不能悄悄少一个
      const 在 = [...行.querySelectorAll('.pl-way li[data-s="doing"] b')], 路 = 行.querySelector('.pl-way');
      if (路 && 露(路) && !路.hasAttribute('data-text') && !在.every((b) => b.closest('li').hasAttribute('data-name'))) 出.漏.push(行.dataset.id);
      const 看 = 行.querySelector('.pl-look');
      if (看 && 露(看)) {
        const r = 看.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
        for (const dy of [-21, 0, 21]) if (document.elementFromPoint(x, y + dy)?.closest('.pl-look') !== 看) 出.按.push(`${行.dataset.id} ${dy}`);
      }
      if (行框.top < 28) 出.高处.push(行.dataset.id);
    }
    return 出;
  });
  check(量.行 === 几 && !量.滚, `${名}：都在，不用滚`, 量.行);
  check(!量.压.length, `${名}：字不压字`, 量.压.slice(0, 3));
  check(!量.外.length && !量.高处.length, `${名}：不出格，离窗口边够 16，顶上 28 高没有能点的`, [...量.外, ...量.高处].slice(0, 3));
  check(!量.切.length && !量.漏.length, `${名}：正在做的每一步，名字都在、都写全`, [...量.切, ...量.漏].slice(0, 3));
  check(!量.按.length, `${名}：「查看」上下 44 高都点得到`, 量.按);
  check(!错.length, `${名}：没有报错`, 错);
  await 页.context().close();
}
const 队 = 大小.flatMap((一) => [3, 6, 10].map((几) => [一, 几]));
await Promise.all(Array.from({ length: 5 }, async () => { while (队.length) await 看(...队.shift()); }));

// —— 用起来对不对 ——
const { 页, 错 } = await 开([1351, 1308], 6);
const 位 = () => 页.evaluate(() => [...document.querySelectorAll('.pl-row:not(.gone)')].map((r) => {
  const b = r.getBoundingClientRect();
  return [r.dataset.id, b.top, b.height];
}));
await 页.evaluate(() => {
  window.查过 = []; const 原 = console.log; console.log = (...a) => { if (a[0] === '查看') window.查过.push(a[1]); 原(...a); };
});
const 选中 = () => 页.evaluate(() => [window.__清单.单.speaker, [...document.querySelectorAll('.pl-row[data-on]')].map((r) => r.dataset.id).join()]);
await 页.mouse.click(400, (await 位())[0][1] + 60);
check((await 选中()).join() === '读书笔记,读书笔记', '点一行：选中它，只有它', await 选中());
await 页.click('.pl-row[data-id="相册"] .pl-look');
check((await 页.evaluate(() => window.查过.length)) === 1 && (await 选中())[0] === '读书笔记', '点「查看」：打开那一件，不顺带选中别的');

const 前 = await 位();
for (const 宽 of [1118, 900, 719, 686, 1351]) {
  await 页.evaluate((右) => { document.getElementById('left').style.right = `${右}px`; }, 1351 - 宽);
  await 页.waitForTimeout(40);
  check(JSON.stringify(await 位()) === JSON.stringify(前), `左边收到 ${宽} 宽：行一点都不上下动`);
}

// 内容没变的快照再来一份，页面一处都不碰
const 动过 = await 页.evaluate(async () => {
  const { model, 收, 示例 } = window.__清单, 一份 = 示例(6); 收(一份);
  await new Promise((好) => setTimeout(好, 400));
  const 记 = [], 看 = new MutationObserver((m) => 记.push(...m));
  看.observe(document.querySelector('.pl'), { subtree: true, childList: true, attributes: true, characterData: true });
  收(structuredClone(一份)); await new Promise((好) => setTimeout(好, 60));
  return [记.length, model.groups.length];
});
check(动过[0] === 0 && 动过[1] === 6, '内容没变的快照再来一份，页面一处都不碰', 动过);

// 变一份快照，下一帧、半路上、停稳了各看一次。半路上：把正在走的动画按在一半的地方量，机器再慢也正好是一半
const 变 = (改) => 页.evaluate(async (改) => {
  const { 收, 示例 } = window.__清单, s = 示例(6); new Function('s', 改)(s);
  const 量 = () => Object.fromEntries([...document.querySelectorAll('.pl-row')].map((r) => {
    const 问 = r.querySelector('.pl-ask'), b = r.getBoundingClientRect();
    return [r.dataset.id, { 上: b.top, 高: b.height, 浮: r.hasAttribute('data-up'), 问: 问 ? +getComputedStyle(问).opacity : null, 亮: r.classList.contains('lit') }];
  }));
  const 等 = (毫秒) => new Promise((好) => setTimeout(好, 毫秒));
  const 前 = 量(); 收(s); await new Promise((好) => requestAnimationFrame(好));
  const 头 = 量(), 走着 = document.getAnimations().filter((a) => a.effect.getComputedTiming().endTime < Infinity);
  for (const a of 走着) { a.pause(); a.currentTime = a.effect.getComputedTiming().endTime / 2; }
  const 半 = 量();
  for (const a of 走着) a.play();
  await 等(900); return { 前, 头, 半, 稳: 量() };
}, 改);
const 滑 = (r, id) => Math.abs(r.头[id].上 - r.前[id].上) < 8 && (r.半[id].上 - r.前[id].上) * (r.稳[id].上 - r.半[id].上) > 0;
const 答 = await 变("s.组.find((g) => g.名 === '相册').在等你 = [];");
check(滑(答, '天气调研') && !答.稳.相册.浮 && 答.稳.相册.高 < 答.前.相册.高, '答掉一件：白纸收掉，下面几行滑上来，不是一跳', [答.前.天气调研, 答.头.天气调研, 答.半.天气调研]);
check(答.头.相册.问 > 0.8 && 答.稳.相册.问 === null, '答掉的那句淡出去，淡完拿走', [答.头.相册.问, 答.稳.相册.问]);
const 来 = await 变('');
check(来.头.相册.亮 && 来.稳.相册.浮 && 滑(来, '天气调研') && 来.头.相册.问 < 0.5 && 来.稳.相册.问 === 1, '又来一件：那一行亮一下、浮起来，话淡进来', 来.头.相册);
const 少 = await 变("s.组 = s.组.filter((g) => g.名 !== '天气调研');");
check(滑(少, 'family-budget') && !少.稳.天气调研, '走了一个项目：它淡出去，后面几行滑上来', [少.前['family-budget'], 少.头['family-budget'], 少.半['family-budget']]);
await 变('');

// 键盘：Tab 从上往下走，回车就是点
check(!错.length, '用下来没有报错', 错);
const 键 = (await 开([1351, 1308], 6)).页, 走 = [];
for (let i = 0; i < 8; i++) {
  await 键.keyboard.press(process.env.ENGINE === 'webkit' ? 'Alt+Tab' : 'Tab'); // 这种内核平时 Tab 只走输入框，按住 Option 才走按钮
  走.push(await 键.evaluate(() => `${document.activeElement.closest('.pl-row')?.dataset.id}${document.activeElement.className === 'pl-look' ? '·查看' : ''}`));
}
check(走.join() === '读书笔记,相册,相册·查看,天气调研,family-budget,音乐盒,音乐盒·查看,小工具', 'Tab 从上往下，一行一行走', 走);
await 键.keyboard.press('Enter');
check((await 键.evaluate(() => window.__清单.单.speaker)) === '小工具', '回车就是点');
const 还在 = await 键.evaluate(() => {
  const { 收, 示例 } = window.__清单, s = 示例(6);
  s.组 = s.组.filter((g) => g.名 !== '天气调研'); 收(s);
  return document.activeElement.closest('.pl-row')?.dataset.id;
});
check(还在 === '小工具', '键盘正停在一行上，别的项目走了，它还停在那', 还在 ?? '丢了');

const 静 = await 开([1351, 1308], 6, { reducedMotion: 'reduce' });
await 静.页.waitForTimeout(400); // 刚打开那一下本来就不滑，等它过去
const 直 = await 静.页.evaluate(async () => {
  const { 收, 示例 } = window.__清单, s = 示例(6); s.组.find((g) => g.名 === '相册').在等你 = []; 收(s);
  const 上 = () => document.querySelector('.pl-row[data-id="天气调研"]').getBoundingClientRect().top, 头 = 上();
  await new Promise((好) => setTimeout(好, 700)); return [头, 上()];
});
check(直[0] === 直[1], '系统开了「减少动态效果」：直接到位', 直);

await 览.close(); 服.close();
const 没过 = res.filter((x) => !x).length;
console.log(没过 ? `${没过} 条没通过` : `全部 ${res.length} 条通过`);
process.exit(没过 ? 1 : 0);

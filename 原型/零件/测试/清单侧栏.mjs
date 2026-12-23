// 走查：左边是项目清单时，右边侧栏不把同样的话写第二遍（进度/M/真数据侧栏.js 的 短）。起样例看板、开浏览器，在「我的办公室」里真的拨、滚、点。
// 在仓库根目录运行：node 原型/零件/测试/清单侧栏.mjs（要先装浏览器控制工具，见 README）
import { 开场, 样例 } from './走查底子.mjs';

const 名们 = 样例.组.map((g) => g.名), 问着 = 样例.组.flatMap((g) => g.在等你.map((w) => ({ 项目: g.名, 话: w.问, 时间: w.从 })));
const 做的 = (i) => ({
  时间: 样例.时间 - i * 7 * 60e3, 名: 'x', 项目: 名们[(i + 60) % 名们.length], 种: i % 3 ? '做完' : '答',
  话: `第 ${i} 件，做完以后写回来的一整句话，长到一行放不下，后面的省略号要好好的`,
});
const 三十 = (起 = 0) => [...问着.map((w) => ({ ...w, 名: 'x', 种: '问' })), ...Array.from({ length: 26 }, (_, i) => 做的(起 + i))];

const 量侧栏 = () => {
  const 方 = (e) => { const b = e.getBoundingClientRect(); return { 左: b.left, 上: b.top, 右: b.right, 下: b.bottom }; };
  const el = document.querySelector('#content'), 卡 = el.querySelector('.news'), 框 = 卡 && 方(卡);
  const 条 = [...(卡?.children ?? [])].map((e) => ({ 话: e.querySelector('.tx').textContent, ...方(e) }));
  const 露 = 条.filter((x) => x.下 > 框.上 + 0.5 && x.上 < 框.下 - 0.5), 整 = 露.filter((x) => x.上 >= 框.上 - 0.5 && x.下 <= 框.下 + 0.5);
  return {
    栏: [...el.querySelectorAll('h3 b')].map((b) => b.textContent), 项目卡: el.querySelectorAll('.card').length, 数: el.querySelectorAll('.brief .k').length,
    条, 露: 露.map((x) => x.话), 半条: 露.length - 整.length, 自己滚: el.scrollTop,
    外: 方(el), 顶上: 方(el.querySelector('.brief')), 灰底: 方(el.querySelector('.recent')), 框, 右边的话: el.innerText,
    左边的话: [...document.querySelectorAll('#people *')].filter((e) => !e.children.length).map((e) => e.textContent.trim()).filter((s) => s.length > 5),
  };
};
const 差 = (a, b) => Math.abs(a - b) < 0.75;

const { b, 网址, 写, check, 收拾, 结账 } = await 开场({ 动态: 三十() });
const 错 = [];
async function 开(大小, 还有 = {}) {
  const p = await b.newPage({ viewport: { width: 大小[0], height: 大小[1] }, ...还有 });
  p.on('pageerror', (e) => 错.push(e.message));
  await p.goto(`${网址}${encodeURI('原型/我的办公室/index.html')}?${encodeURI('版=极简&左=清单')}`);
  const f = await (await p.waitForSelector('#scene iframe')).contentFrame();
  await f.waitForFunction(() => window.__m?.model.groups.length && document.querySelector('#content .news'), null, { timeout: 30000 });
  await p.waitForTimeout(700);
  return {
    p, f, 量: () => f.evaluate(量侧栏), 拨: (版) => p.locator('[role="radio"]', { hasText: 版 }).click(),
    等: (话) => f.waitForFunction((t) => document.querySelector('#content').innerText.includes(t), 话, { timeout: 15000 }),
  };
}
// 滚完、弹到整行上了：连着半秒没动才算（苹果内核滚完要歇一下才弹）
const 停住 = async (f) => {
  for (let 前 = null, 没动 = 0; 没动 < 5; ) {
    const 现 = await f.evaluate(() => document.querySelector('#content .news').scrollTop);
    没动 = 现 === 前 ? 没动 + 1 : 0;
    前 = 现;
    await f.waitForTimeout(100);
  }
};

try {
  for (const 大小 of [[1951, 1308], [1440, 900], [960, 640]]) {
    const { p, f, 量 } = await 开(大小), 名 = 大小.join('×'), m = await 量();
    check(m.栏.join() === '刚刚' && !m.项目卡 && m.数 === 4, `${名}：右边只有最上面那块和「刚刚」`, m.栏.join());
    const 重 = m.左边的话.filter((s) => m.右边的话.includes(s));
    check(!重.length && m.左边的话.length > 6, `${名}：左边写过的话，右边一句都不重`, 重.join('；'));
    check(m.条.length === 20 && !m.半条, `${名}：最多 20 条，露出来的都是整条`, `露 ${m.露.length} 条`);
    const 放得下 = Math.floor((m.外.下 - 17 - m.灰底.上 - 60) / 52); // 一条 40、至少隔 12；60 是灰底、标题和卡片的边
    check(m.露.length === Math.min(20, 放得下), `${名}：窗口多高就露多少条`, `放得下 ${放得下}`);
    const 边 = [m.顶上.上 - m.外.上, m.灰底.左 - m.外.左, m.外.右 - m.灰底.右, m.外.下 - m.灰底.下];
    check(边.every((x) => 差(x, 17)), `${名}：四边留的一样宽，铺到底`, 边.join());
    await p.mouse.move((m.框.左 + m.框.右) / 2, m.框.上 + 80);
    await p.mouse.wheel(0, 330);
    await 停住(f);
    const 滚 = await 量();
    check(滚.露[0] !== m.露[0] && !滚.半条 && !滚.自己滚, `${名}：在卡片里滚，停下来还是整条`, `${滚.露[0]?.slice(0, 5)} 起，半条 ${滚.半条}`);
    await p.mouse.wheel(0, 4000);
    await 停住(f);
    check((await 量()).露.at(-1) === m.条.at(-1).话, `${名}：滚得到最后一条`);
    await p.close();
  }

  { // 上下排：侧栏本来就矮，不套第二层滚动，整块一起滚；最上面那块从头露起，不能被顶出去
    const { p, 量 } = await 开([900, 900]), m = await 量();
    check(差(m.顶上.上 - m.外.上, 17) && m.条.length === 20 && !m.项目卡, '900×900 上下排：最上面那块露全，下面照样只有「刚刚」', `离边 ${m.顶上.上 - m.外.上}`);
    await p.mouse.move((m.外.左 + m.外.右) / 2, m.外.下 - 40);
    await p.mouse.wheel(0, 5000);
    await p.waitForTimeout(500);
    const 底 = await 量();
    check(底.自己滚 > 0 && 差(底.外.下 - 底.灰底.下, 17), '900×900 上下排：在哪儿滚都是整块滚，滚得到最后一条', `离底 ${底.外.下 - 底.灰底.下}`);
    await p.close();
  }

  写({ 动态: 三十() });
  const { p, f, 量, 拨, 等 } = await 开([1440, 900]);
  const 原来 = await 量();
  // 来了新的：停在最上面的还在最上面，整列平着往下让一条
  写({ 动态: [做的(-1), ...三十()] });
  await 等('第 -1 件');
  await p.waitForTimeout(700);
  const 新的 = await 量();
  check(新的.露[0].startsWith('第 -1 件') && !新的.半条, '来了新的一条：排在最上面，看得见', 新的.露[0].slice(0, 6));
  check(新的.露[1] === 原来.露[0] && 差(新的.条[1].上, 原来.条[1].上), '原来的往下让一条，位置还是那几格');
  // 正往下看时来了新的：眼前那几条不动
  await p.mouse.move((原来.框.左 + 原来.框.右) / 2, 原来.框.上 + 80);
  await p.mouse.wheel(0, 200);
  await 停住(f);
  const 看着 = await 量();
  写({ 动态: [做的(-2), 做的(-1), ...三十()] });
  await f.waitForFunction(() => document.querySelector('#content .news').textContent.includes('第 -2 件'), null, { timeout: 15000 });
  await p.waitForTimeout(700);
  const 还看着 = await 量();
  check(还看着.露[0] === 看着.露[0] && !还看着.半条, '正往下看时来了新的：眼前那几条不动', `${看着.露[0].slice(0, 5)} → ${还看着.露[0].slice(0, 5)}`);

  // 当场拨开关：不重新加载，最上面那块不动；标准版照旧两栏加三条
  await p.evaluate(() => { window.__记号 = 1; });
  await f.evaluate(() => { // 逐帧记：左边旧的那层、右边旧的那份，各还有多实
    window.__帧 = [];
    const 实 = (e) => (e ? Number(getComputedStyle(e).opacity) : null), 完 = performance.now() + 12000;
    const 记 = () => {
      const 层 = document.querySelectorAll('.look-layer'), 旧 = document.querySelector('.side.was');
      if (层.length > 1 || 旧) window.__帧.push([层.length > 1 ? 实(层[0]) : null, 实(旧)]);
      if (performance.now() < 完) requestAnimationFrame(记);
    };
    requestAnimationFrame(记);
  });
  await 拨('标准');
  await f.waitForFunction(() => document.querySelectorAll('#content .card').length && !document.querySelector('.side.was'), null, { timeout: 15000 });
  const 标准 = await 量();
  check(标准.栏.join() === '在等你,在岗,刚刚' && 标准.条.length === 3, '拨到标准：在等你、在岗、「刚刚」三条都回来', `${标准.栏.join()}，${标准.条.length} 条`);
  await 拨('极简');
  await f.waitForFunction(() => document.querySelector('#content .rest') && !document.querySelector('.side.was'), null, { timeout: 15000 });
  const 又 = await 量();
  check(又.栏.join() === '刚刚' && await p.evaluate(() => window.__记号 === 1), '拨回极简：又不重样了，网页没有重新加载', 又.栏.join());
  const 帧 = await f.evaluate(() => window.__帧);
  check(帧.every(([左, 右]) => 左 !== null && 右 !== null && Math.abs(左 - 右) < 0.05), '拨过去、拨回来：左边和右边同一刻化开，每一帧都一样实', `${帧.length} 帧`);
  check([标准, 又].every((x) => Object.keys(x.顶上).every((k) => 差(x.顶上[k], 原来.顶上[k]))), '拨来拨去，最上面那块一动不动');

  // 点左边一个项目看它，再回来
  await f.evaluate((名) => window.__m.open(名), 名们[0]);
  await f.waitForSelector('#content .pb-head');
  const 详情 = await f.evaluate(() => [document.querySelector('#content .pb-head h2').textContent, getComputedStyle(document.querySelector('#content')).display]);
  check(详情[0].startsWith(名们[0]) && 详情[1] === 'block', '点一个项目：侧栏照旧换成它的详情', 详情.join());
  await f.click('#content [data-back]');
  const 回 = await 量();
  check(回.栏.join() === '刚刚' && !回.半条 && 差(回.灰底.下, 原来.灰底.下), '回总览：还是只有「刚刚」，铺到底');

  // 事不多、一件没有、连不上
  写({ 动态: [...三十().slice(0, 问着.length), 做的(1), 做的(2)] });
  await f.waitForFunction(() => document.querySelectorAll('#content .news li').length === 2, null, { timeout: 15000 });
  await p.waitForTimeout(700); // 滑到新位置要半秒
  const 少 = await 量();
  check(少.灰底.下 < 少.外.下 - 200 && 差(少.框.下 - 少.条[1].下, 12), '只有两条：卡片收到两条那么高，不空一大块', `${少.框.下 - 少.条[1].下}`);
  写({ 动态: 三十().slice(0, 问着.length) });
  await 等('还没有动静');
  check((await 量()).条.length === 0, '只有在等你的：左边写着，这里写「还没有动静」');
  写({ 动态: 三十(), 连上: false });
  await 等('连不上问答台');
  const 断 = await 量();
  check(!断.半条 && 差(断.灰底.下, 原来.灰底.下), '连不上时上面多一条提醒：下面少露几条，照样不出格', `露 ${断.露.length} 条`);
  await p.close();

  const 静 = await 开([1440, 900], { reducedMotion: 'reduce' });
  await 静.拨('标准');
  await 静.f.waitForFunction(() => document.querySelectorAll('#content .card').length, null, { timeout: 15000 });
  const 在动 = await 静.f.evaluate(() => !!document.querySelector('.side.was')
    || document.querySelector('#content').getAnimations({ subtree: true }).some((a) => a.playState === 'running' && !a.animationName));
  check(!在动, '系统开了「减少动态效果」：直接换好，不化开');
  await 静.p.close();
  check(!错.length, '全程没有报错', 错.join('；'));
} finally { await 收拾(); }
结账();

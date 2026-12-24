// 窗口缩小、装进应用（左上角让出红黄绿按钮）时楼层页不能挤坏的几处：气泡、总计划的标题和底条、左上角楼层名。
// 自己开看板服务（--样例，读一份改过长名字的快照，不碰问答台）。只在 GitHub 上跑：python3 工具/云上跑.py 走查窄窗
// 一种窗口大小一段；底下那条总计划另走一段（段数多少、三种窄宽度都量），几段同时走
import { 开浏览器 } from './开浏览器.mjs';
import { 分段走 } from './分段.mjs';
import { 在一间里, 走到头 as settled } from './一间页.mjs';
import { 样例快照, 起看板 } from './样例看板.mjs';

const LONG = 'papyrus-next 官网首页重做和老客户端后台';
const snap = JSON.parse(JSON.stringify(样例快照()).replaceAll('"音乐盒"', JSON.stringify(LONG)));
const group = snap.组.find((g) => g.名 === LONG);
// 组长问的话写长一点：气泡带两个按钮、四五行字时最高，小窗口里头顶上放不下
group.在等你[0].问 = '首页「换一篇」要从打开时那篇的位置开始换，还是永远从第一篇开始？两种都做好了样子，请到问答台上挑一种';
// 总计划的项名给到十来个字，窄面板里也得一行放下
['能把首页做出来', '后台搬回家里跑起来'].forEach((t, i) => { group.总计划[i].名 = t; });

const [browser, board] = await Promise.all([开浏览器(), 起看板(snap)]);

// 在页面里量：某个元素的位置；标题每一行有几个字
const box = (page, sel) => page.evaluate((s) => {
  const el = document.querySelector(s);
  if (!el || !el.getClientRects().length) return null;
  const r = el.getBoundingClientRect();
  return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, client: el.clientWidth, scroll: el.scrollWidth };
}, sel);
const lines = (page, sel) => page.evaluate((s) => {
  const text = document.querySelector(s).firstChild, rows = new Map(), range = document.createRange();
  for (let i = 0; i < text.length; i++) {
    range.setStart(text, i); range.setEnd(text, i + 1);
    const top = Math.round(range.getBoundingClientRect().top);
    if (text.data[i].trim()) rows.set(top, (rows.get(top) ?? 0) + 1);
  }
  return [...rows.values()];
}, sel);

const look = ([w, h]) => (t) => 在一间里(browser, t, '窄窗样子', { viewport: { width: w, height: h } }, async ({ page, check }) => {
  const size = `${w}x${h}`;
  page.on('pageerror', (e) => check(false, `${size} 页面报错`, e.message));
  await page.clock.install();
  await page.goto(board.网址(LONG));
  await page.waitForFunction((id) => window.__office?.board.current === id && !!window.__office.crew.lead, LONG);
  await page.evaluate(() => document.fonts.ready.then(() => {}));
  await settled(page);

  // 装进应用：左上角多让出 70px，楼层名不能因此比浏览器里短，也不能压到中间的总数
  const plain = await box(page, '#floorTitle');
  await page.evaluate(() => { document.documentElement.classList.add('in-app'); dispatchEvent(new Event('resize')); });
  await settled(page, '.lead-bar');
  const app = await box(page, '#floorTitle'), lead = await box(page, '.lead-bar'), stats = await box(page, '#stats'), back = await box(page, '#backRoom');
  await check(app.client >= plain.client - 1, `${size} 应用里楼层名不比浏览器里短`, `${app.client} / ${plain.client}`);
  const edges = [back.left, lead.right, stats.left].map(Math.round).join(' ');
  await check(back.left >= 70 && lead.right + 8 <= stats.left, `${size} 左上角让开了红黄绿按钮、没压到中间`, edges);
  await check((await page.locator('#backRoom').getAttribute('title')) === '我的办公室' && await page.getByRole('link', { name: '我的办公室' }).count() === 1,
    `${size} 返回按钮认得出是回我的办公室`);

  // 底条：「现在做到哪」要么看得全（至少看得出是哪一项），要么整段收起
  const now = await box(page, '.plan-bar .pl-now');
  await check(!now || now.scroll <= now.client || now.client >= 150, `${size} 总计划底条不留看不出意思的半截`, now ? `${now.client} / ${now.scroll}` : '收起');

  // 点人：气泡整个在窗口里，不被总计划底条盖住
  await page.click('[data-sec="floor"] .row >> nth=0');
  // 气泡跟着小人走：镜头飞到位、点名的那一跳落了地、气泡自己浮完，位置才定。飞和跳要一秒多，拨钟让它们一帧一帧快快走完
  await page.clock.runFor(1200);
  await page.waitForFunction(() => !window.__office.flying && !window.__office.crew.lead.f.jump);
  await settled(page, '#bubble');
  const bubble = await box(page, '#bubble'), bar = await box(page, '.plan-bar');
  const covered = bubble && bar && bubble.left < bar.right && bubble.right > bar.left && bubble.top < bar.bottom && bubble.bottom > bar.top;
  await check(!!bubble && !covered && bubble.top >= 0 && bubble.bottom <= h && bubble.left >= 0 && bubble.right <= w, `${size} 气泡没被底条盖住、没出窗口`,
    bubble ? `气泡 ${Math.round(bubble.top)}~${Math.round(bubble.bottom)}，底条从 ${Math.round(bar.top)}` : '没冒出来');
  await page.keyboard.press('Escape');

  // 展开总计划：标题不许最后一行只剩一个字；面板窄时「几项做完」另起一行，不挤标题
  await page.click('.plan-bar');
  await settled(page, '#plan');
  const rows = await lines(page, '.plan-panel h2');
  await check(rows.length < 2 || rows.at(-1) > 1, `${size} 总计划标题不落单一个字`, rows.join('+'));
  const panel = await box(page, '.plan-panel'), h2 = await box(page, '.plan-panel h2'), prog = await box(page, '.plan-panel .pl-prog');
  await check(panel.width > 420 || (prog.top >= h2.bottom - 1 && Math.abs(prog.left - h2.left) <= 1), `${size} 窄面板里「几项做完」在标题下面、左边对齐`,
    `面板宽 ${Math.round(panel.width)}，左边 ${Math.round(h2.left)} / ${Math.round(prog.left)}`);
  const wraps = await page.evaluate(() => [...document.querySelectorAll('.plan-panel .pl-title')].map((el) => {
    const range = document.createRange();
    range.selectNodeContents(el.lastChild);
    return range.getClientRects().length;
  }));
  await check(wraps.length === 2 && wraps.every((n) => n === 1), `${size} 总计划每一项的名字不被挤成好几行`, wraps.join('、'));
  const name = await box(page, '.plan-panel .pl-item[data-open="true"] .pl-title'), note = await box(page, '.plan-panel .pl-item[data-open="true"] .pl-note');
  await check(Math.abs(name.left - note.left) <= 0.5, `${size} 总计划展开的说明和项名左边对齐`, `${name.left} / ${note.left}`);

  // 中间弹出来的两块（总计划长到顶、答题面板）上沿和左右两栏齐，应用里和浏览器里都是
  const column = async (side) => (await box(page, `.col-${side} > .card-p`)).top;
  await page.evaluate(() => { document.querySelector('.plan-panel').style.height = '3000px'; });
  await settled(page, '#plan');
  const tall = await box(page, '.plan-panel'), left = await column('left'), right = await column('right');
  await check(Math.abs(left - right) <= 0.5 && Math.abs(tall.top - left) <= 0.5, `${size} 总计划长到顶时上沿和两栏齐`, `${tall.top} / ${left} / ${right}`);
  await page.click('.plan-bar');
  for (const where of ['应用里', '浏览器里']) {
    await page.click('[data-sec="need"] .go >> nth=0');
    await page.waitForSelector('.answer:not([hidden])');
    await settled(page, '.answer'); // 等浮上来的动画走完
    const panelTop = (await box(page, '.answer')).top, l = await column('left'), r = await column('right');
    await check(Math.abs(panelTop - l) <= 0.5 && Math.abs(panelTop - r) <= 0.5, `${size} ${where}答题面板上沿和两栏齐`, `${panelTop} / ${l} / ${r}`);
    await page.keyboard.press('Escape');
    await page.evaluate(() => { document.documentElement.classList.remove('in-app'); dispatchEvent(new Event('resize')); });
    await settled(page, '.lead-bar');
  }
});

// 底下那条总计划在窄窗口里（中间只剩两三百像素）：东西都在圆角框里；圆点一段一颗、一样大一样的缝（整像素，画出来才真一样）
const 几段 = (n) => {
  const 改 = JSON.parse(JSON.stringify(snap)), 组 = 改.组.find((g) => g.名 === LONG), 头 = 组.总计划[0];
  组.总计划 = Array.from({ length: n }, (_, i) => (
    { ...头, 名: `第 ${i + 1} 段`, 态: i < 3 ? '做完' : i === 3 ? '在做' : '没做', 问答态: i === 4 ? '等你' : null, 等你: i === 4 ? 2 : 0 }));
  return 改;
};
const 量条 = (page) => page.evaluate(async () => {
  await new Promise((好) => requestAnimationFrame(好));
  const 条 = document.querySelector('.plan-bar'), 框 = (e) => e.getBoundingClientRect(), 外 = 框(条);
  const 看得见 = [...条.querySelectorAll('.pl-t, .pl-name, .pl-dots, .pl-n, .pl-now, .pl-need, .chev')].filter((e) => e.getClientRects().length);
  const 点 = [...条.querySelectorAll('.pl-dots i')].map(框), 种 = (xs) => [...new Set(xs.map((x) => Math.round(x * 100) / 100))];
  const 样 = (s) => getComputedStyle(条.querySelector(`.pl-dots i[data-s="${s}"]`)), 试 = document.body.appendChild(document.createElement('i'));
  试.style.color = 'var(--st-waiting)';
  const 橙色 = getComputedStyle(试).color;
  试.remove();
  return {
    左: 框(条.querySelector('.pl-t')).left - 外.left, 右: 外.right - 框(条.querySelector('.chev')).right, 高: 外.height,
    出框: 看得见.filter((e) => 框(e).left < 外.left || 框(e).right > 外.right).map((e) => e.getAttribute('class')),
    截: 看得见.filter((e) => e.matches('.pl-t, .pl-name, .pl-n, .pl-now') && e.scrollWidth > e.clientWidth).map((e) => e.className),
    数: 点.length, 宽: 种(点.map((x) => x.width)), 长: 种(点.map((x) => x.height)), 缝: 种(点.slice(1).map((x, i) => x.left - 点[i].right)),
    橙: 样('you').backgroundColor === 橙色, 空心: 样('doing').backgroundImage.startsWith('radial-gradient'),
    现: !!条.querySelector('.pl-now').getClientRects().length,
  };
});
const 底条 = async (t) => {
  const 台 = await 起看板(几段(7));
  await 在一间里(browser, t, '窄窗样子', { viewport: { width: 960, height: 640 } }, async ({ page, check }) => {
    await page.goto(台.网址(LONG));
    for (const n of [7, 11, 14]) {
      台.写(几段(n));
      await page.waitForFunction((n) => document.querySelectorAll('.plan-bar .pl-dots i').length === n, n);
      for (const [w, h] of [[960, 640], [1040, 700], [1100, 760]]) {
        await page.setViewportSize({ width: w, height: h });
        const 量 = await 量条(page);
        await check(量.左 >= 16 && 量.右 >= 12 && 量.高 <= 52 && !量.出框.length && !量.截.length, `${w} 宽 ${n} 段：东西都在框里，不折行、不出省略号`,
          JSON.stringify(量));
        const 齐 = 量.数 === n && 量.宽.length === 1 && String(量.长) === String(量.宽) && 量.缝.length === 1
          && [量.宽[0], 量.缝[0]].every(Number.isInteger) && 量.宽[0] >= 4 && 量.缝[0] >= 1;
        await check(齐 && 量.橙 && 量.空心 && !量.现, `${w} 宽 ${n} 段：点一样大一样的缝，橙的、空心的认得出`, JSON.stringify(量));
      }
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    const 宽处 = await 量条(page);
    await check(String(宽处.宽) === '8' && String(宽处.缝) === '4' && 宽处.现 && !宽处.空心, '地方够的时候和原来一样：8 的点、4 的缝，「现在…」还在',
      JSON.stringify(宽处));
  });
};

await 分段走({ ...Object.fromEntries([[960, 640], [1100, 760], [1440, 900]].map((size) => [size.join('x'), look(size)])), 底条 });

// 窗口缩小、装进应用（左上角让出红黄绿按钮）时楼层页不能挤坏的几处：气泡、总计划的标题和底条、左上角楼层名。
// 自己开看板服务（--样例，读一份改过长名字的快照，不碰问答台）：node 原型/办公楼/测试/窄窗样子.mjs
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';

const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, '');
const ROOT = `${S}/../../..`;
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');

const OUT = `${S}/截图/窄窗样子`;
mkdirSync(OUT, { recursive: true });
const LONG = 'papyrus-next 官网首页重做和老客户端后台';
const FILE = `${OUT}/快照.json`;
const snap = JSON.parse(readFileSync(`${ROOT}/看板/测试/样例快照.json`, 'utf8').replaceAll('"音乐盒"', JSON.stringify(LONG)));
// 组长问的话写长一点：气泡带两个按钮、四五行字时最高，小窗口里头顶上放不下
snap.组.find((g) => g.名 === LONG).在等你[0].问 = '首页「换一篇」要从打开时那篇的位置开始换，还是永远从第一篇开始？两种都做好了样子，请到问答台上挑一种';
// 总计划的项名给到十来个字，窄面板里也得一行放下
['能把首页做出来', '后台搬回家里跑起来'].forEach((t, i) => { snap.组.find((g) => g.名 === LONG).总计划[i].名 = t; });
writeFileSync(FILE, JSON.stringify(snap));

let bad = 0;
const check = (ok, what, extra = '') => { if (!ok) bad++; console.log(ok ? '通过' : '不对', what, extra); };

const service = spawn('python3', ['-B', `${ROOT}/看板/服务.py`, '--样例', FILE, '--端口', '0'], { stdio: ['ignore', 'pipe', 'inherit'] });
process.on('exit', () => service.kill()); // 中途抛错退出也收掉，不留看板服务进程
const port = await new Promise((done) => createInterface({ input: service.stdout }).once('line', (l) => done(JSON.parse(l).端口)));
const browser = await chromium.launch({ channel: 'chrome' });
const PAGE = ['原型', '办公楼', 'office.html'].map(encodeURIComponent).join('/');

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

// 等页面动完再量，不按秒数等（机器忙时一帧要很久，固定等几百毫秒会量早）：
// 先走过两帧（摆位置走动画帧），再等 sel 里会结束的动画走完（一直循环的呼吸灯不等），最后再走一帧
const settled = (page, sel = 'body') => page.evaluate(async (s) => {
  const frame = () => new Promise((done) => requestAnimationFrame(done));
  await frame(); await frame();
  const moving = document.querySelector(s).getAnimations({ subtree: true })
    .filter((a) => Number.isFinite(a.effect.getComputedTiming().endTime));
  await Promise.all(moving.map((a) => a.finished.catch(() => {})));
  await frame();
}, sel);

for (const [w, h] of [[960, 640], [1100, 760], [1440, 900]]) {
  const size = `${w}x${h}`;
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on('pageerror', (e) => check(false, `${size} 页面报错`, e.message));
  await page.goto(`http://127.0.0.1:${port}/${PAGE}#${encodeURIComponent(LONG)}`);
  await page.waitForFunction((id) => window.__office?.board.current === id && !!window.__office.crew.lead, LONG, { timeout: 30000 });
  await page.evaluate(() => document.fonts.ready.then(() => {}));
  await settled(page);

  // 装进应用：左上角多让出 70px，楼层名不能因此比浏览器里短，也不能压到中间的总数
  const plain = await box(page, '#floorTitle');
  await page.evaluate(() => { document.documentElement.classList.add('in-app'); dispatchEvent(new Event('resize')); });
  await settled(page, '.lead-bar');
  const app = await box(page, '#floorTitle'), lead = await box(page, '.lead-bar'), stats = await box(page, '#stats'), back = await box(page, '#backRoom');
  check(app.client >= plain.client - 1, `${size} 应用里楼层名不比浏览器里短`, `${app.client} / ${plain.client}`);
  const edges = [back.left, lead.right, stats.left].map(Math.round).join(' ');
  check(back.left >= 70 && lead.right + 8 <= stats.left, `${size} 左上角让开了红黄绿按钮、没压到中间`, edges);
  check((await page.locator('#backRoom').getAttribute('title')) === '我的办公室' && await page.getByRole('link', { name: '我的办公室' }).count() === 1,
    `${size} 返回按钮认得出是回我的办公室`);

  // 底条：「现在做到哪」要么看得全（至少看得出是哪一项），要么整段收起
  const now = await box(page, '.plan-bar .pl-now');
  check(!now || now.scroll <= now.client || now.client >= 150, `${size} 总计划底条不留看不出意思的半截`, now ? `${now.client} / ${now.scroll}` : '收起');
  await page.screenshot({ path: `${OUT}/${size}-正常.png` });

  // 点人：气泡整个在窗口里，不被总计划底条盖住
  await page.click('[data-sec="floor"] .row >> nth=0');
  // 气泡跟着小人走：镜头飞到位、点名的那一跳落了地、气泡自己浮完，位置才定
  await page.waitForFunction(() => !window.__office.flying && !window.__office.crew.lead.f.jump, null, { timeout: 60000 });
  await settled(page, '#bubble');
  const bubble = await box(page, '#bubble'), bar = await box(page, '.plan-bar');
  const covered = bubble && bar && bubble.left < bar.right && bubble.right > bar.left && bubble.top < bar.bottom && bubble.bottom > bar.top;
  check(!!bubble && !covered && bubble.top >= 0 && bubble.bottom <= h && bubble.left >= 0 && bubble.right <= w, `${size} 气泡没被底条盖住、没出窗口`,
    bubble ? `气泡 ${Math.round(bubble.top)}~${Math.round(bubble.bottom)}，底条从 ${Math.round(bar.top)}` : '没冒出来');
  await page.screenshot({ path: `${OUT}/${size}-气泡.png` });
  await page.keyboard.press('Escape');

  // 展开总计划：标题不许最后一行只剩一个字；面板窄时「几项做完」另起一行，不挤标题
  await page.click('.plan-bar');
  await settled(page, '#plan');
  const rows = await lines(page, '.plan-panel h2');
  check(rows.length < 2 || rows.at(-1) > 1, `${size} 总计划标题不落单一个字`, rows.join('+'));
  const panel = await box(page, '.plan-panel'), h2 = await box(page, '.plan-panel h2'), prog = await box(page, '.plan-panel .pl-prog');
  check(panel.width > 420 || (prog.top >= h2.bottom - 1 && Math.abs(prog.left - h2.left) <= 1), `${size} 窄面板里「几项做完」在标题下面、左边对齐`,
    `面板宽 ${Math.round(panel.width)}，左边 ${Math.round(h2.left)} / ${Math.round(prog.left)}`);
  const wraps = await page.evaluate(() => [...document.querySelectorAll('.plan-panel .pl-title')].map((el) => {
    const range = document.createRange();
    range.selectNodeContents(el.lastChild);
    return range.getClientRects().length;
  }));
  check(wraps.length === 2 && wraps.every((n) => n === 1), `${size} 总计划每一项的名字不被挤成好几行`, wraps.join('、'));
  const name = await box(page, '.plan-panel .pl-item[data-open="true"] .pl-title'), note = await box(page, '.plan-panel .pl-item[data-open="true"] .pl-note');
  check(Math.abs(name.left - note.left) <= 0.5, `${size} 总计划展开的说明和项名左边对齐`, `${name.left} / ${note.left}`);
  await page.screenshot({ path: `${OUT}/${size}-计划.png` });

  // 中间弹出来的两块（总计划长到顶、答题面板）上沿和左右两栏齐，应用里和浏览器里都是
  const column = async (side) => (await box(page, `.col-${side} > .card-p`)).top;
  await page.evaluate(() => { document.querySelector('.plan-panel').style.height = '3000px'; });
  await settled(page, '#plan');
  const tall = await box(page, '.plan-panel'), left = await column('left'), right = await column('right');
  check(Math.abs(left - right) <= 0.5 && Math.abs(tall.top - left) <= 0.5, `${size} 总计划长到顶时上沿和两栏齐`, `${tall.top} / ${left} / ${right}`);
  await page.click('.plan-bar');
  for (const where of ['应用里', '浏览器里']) {
    await page.click('[data-sec="need"] .go >> nth=0');
    await page.waitForSelector('.answer:not([hidden])');
    await settled(page, '.answer'); // 等浮上来的动画走完
    const panelTop = (await box(page, '.answer')).top, l = await column('left'), r = await column('right');
    check(Math.abs(panelTop - l) <= 0.5 && Math.abs(panelTop - r) <= 0.5, `${size} ${where}答题面板上沿和两栏齐`, `${panelTop} / ${l} / ${r}`);
    if (where === '应用里') await page.screenshot({ path: `${OUT}/${size}-答题.png` });
    await page.keyboard.press('Escape');
    await page.evaluate(() => { document.documentElement.classList.remove('in-app'); dispatchEvent(new Event('resize')); });
    await settled(page, '.lead-bar');
  }
  await page.close();
}

await browser.close();
service.kill();
console.log(bad ? `${bad} 处不对` : '全部通过');
process.exit(bad ? 1 : 0);

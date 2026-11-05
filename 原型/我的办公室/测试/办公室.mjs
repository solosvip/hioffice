// 我的办公室：一墙玻璃卡片，「等你拍板」小人排队。核对：每块都画出来；排队的人站在网页给他留的位置上；
// 定了 → 他离开、自动轮到下一个；待定 → 去队尾；搁置 → 进搁置栏、点回来回到队尾；点队里的人 → 跳到他；新来的排在待定的人前面；
// 其余卡片的按钮生效；小人最多每秒画 30 帧；宽屏一屏放下、手机宽度不横向溢出。先开预览，再 node 原型/我的办公室/测试/办公室.mjs
import { createRequire } from 'node:module';
const require = createRequire(decodeURIComponent(new URL('../../办公楼/测试/pw/package.json', import.meta.url).pathname));
const { chromium } = require('playwright-core');
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true }); // 用真显卡：软件渲染（swiftshader）画这些小人会画坏，看得见那条检查会误报
const ROOM = 'http://127.0.0.1:8794/' + encodeURI('我的办公室/index.html');
const res = [], errors = [];
const check = (ok, what, extra = '') => res.push([!!ok, what, extra]);
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
p.on('pageerror', (e) => errors.push(e.message));
await p.goto(ROOM, { timeout: 90000 });
await p.waitForFunction(() => window.__room, null, { timeout: 30000 });
await p.waitForTimeout(1500);

const who = () => p.evaluate(() => document.querySelector('.who-main b')?.textContent ?? null);
const line = () => p.evaluate(() => [...document.querySelectorAll('.slot')].map((e) => e.querySelector('b').textContent + (e.classList.contains('later') ? '(待定)' : '')));
// 小人离他该站的位置多远（像素）：脚下影子的最前沿该落在位置的底边中间（镜头斜看，影子比站的点多出一截）
const offBy = () => p.evaluate(() => {
  const L = window.__room.decide.lineup, h = L.host.getBoundingClientRect();
  let worst = 0;
  for (const [id, f] of L.figures) {
    if (f.gone) continue;
    const el = id === window.__room.decide.queue.current ? document.querySelector('.spot-main') : document.querySelector(`[data-spot="${id}"]`);
    if (!el) continue;
    const r = el.getBoundingClientRect(), v = f.fig.root.position.clone().project(L.camera);
    const front = (f.fig.shadowSize / 2) * f.fig.root.scale.x * 100 * Math.sin(Math.atan2(4.2, 10));
    const x = (v.x + 1) / 2 * h.width + h.left, y = (1 - v.y) / 2 * h.height + h.top + front;
    worst = Math.max(worst, Math.hypot(x - (r.left + r.width / 2), y - r.bottom));
  }
  return Math.round(worst);
});
// 小人看不看得见：现画一帧，在每人身子中间取一个点，那里不该是透明的。只看位置对不对，人被画没了也查不出来
const unseen = () => p.evaluate(() => {
  const L = window.__room.decide.lineup, gl = L.renderer.getContext(), dpr = L.renderer.getPixelRatio(), H = L.host.clientHeight, W = L.host.clientWidth;
  L.render();
  const px = new Uint8Array(4), miss = [];
  for (const [id, f] of L.figures) {
    if (f.gone) continue;
    const top = f.fig.root.position.clone(); top.y += f.fig.shape.top * f.fig.root.scale.x * 0.5;
    const v = top.project(L.camera), x = (v.x + 1) / 2 * W, y = (v.y + 1) / 2 * H;
    gl.readPixels(Math.round(x * dpr), Math.round(y * dpr), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    if (px[3] < 200) miss.push(id);
  }
  return miss;
});
const settle = async () => { for (let i = 0; i < 40 && (await offBy()) > 6; i++) await p.waitForTimeout(250); return offBy(); };

// 一、每块卡片都画出来
const n = await p.evaluate(() => ({ cards: document.querySelectorAll('.card').length, pb: document.querySelectorAll('.pb').length, ac: document.querySelectorAll('.ac').length,
  rings: document.querySelectorAll('.ring').length, bats: document.querySelectorAll('.bat').length, fd: document.querySelectorAll('.fd').length, cols: document.querySelectorAll('.col').length, figs: window.__room.decide.lineup.figures.size }));
check(n.cards === 8 && n.pb === 3 && n.ac === 3 && n.rings === 5 && n.bats === 3 && n.fd >= 8 && n.cols === 7, '八块卡片都画出来，内容条数对', JSON.stringify(n));
check(n.figs === 5 && (await who()) === 'Claude 3' && (await line()).join() === 'histyle-10,主控,馆长,Grok 调研', '5 个人排队：最急的 Claude 3 站第一个，后面 4 个', (await line()).join());
check((await settle()) <= 6, '每个小人都站在网页给他留的位置上', `差 ${await offBy()} 像素`);
check(!(await unseen()).length, '每个小人都画出来了（身子中间不透明）', (await unseen()).join());

// 二、定了：他离开，自动轮到下一个
await p.click('.opt.rec');
await p.waitForTimeout(600);
check((await who()) === 'histyle-10', '点推荐选项：自动轮到下一个 histyle-10', await who());
await p.waitForTimeout(3000);
const d1 = await p.evaluate(() => ({ figs: window.__room.decide.lineup.figures.size, feed: [...document.querySelectorAll('.fd span')].some((e) => /定了「要关掉/.test(e.textContent)), decided: window.__room.s.decidedToday }));
check(d1.figs === 4 && d1.feed && d1.decided === 4, '定了的人蹦出去不见了；动态里记一条，今天定的 +1', JSON.stringify(d1));

// 三、待定：去队尾；键盘 D
await p.keyboard.press('d');
await p.waitForTimeout(400);
check((await who()) === '主控' && (await line()).at(-1) === 'histyle-10(待定)', '按 D 待定：histyle-10 去队尾、标着待定，轮到主控', (await line()).join());
const left = await p.evaluate(() => document.querySelector('[data-k="round"]').textContent);
check(/还剩 3/.test(left), '这一轮还剩 3 个（待定的不算）', left);

// 四、搁置：进搁置栏；点回来回到队尾
await p.click('.soft[data-act="shelve"]');
await p.waitForTimeout(1800);
const sh = await p.evaluate(() => ({ chips: [...document.querySelectorAll('.chip-s')].map((e) => e.textContent), figs: window.__room.decide.lineup.figures.size }));
check((await who()) === '馆长' && sh.chips.join() === '主控' && sh.figs === 3, '搁置主控：他缩进搁置栏，轮到馆长', JSON.stringify(sh));
await p.click('.chip-s');
await p.waitForTimeout(400);
check((await line()).at(-1) === '主控' && (await p.locator('.chip-s').count()) === 0, '点搁置栏里的主控：他回到队尾', (await line()).join());

// 五、点队里的人：直接跳到他
await p.click('.slot:has-text("Grok 调研")');
await p.waitForTimeout(400);
check((await who()) === 'Grok 调研' && /\$20/.test(await p.textContent('.ask-p h3')), '点队里的 Grok 调研：跳到他的问题', await who());

// 六、新来的人排在待定的人前面
await p.evaluate(() => window.__room.decide.arrive(window.__room.s.arrivals[0]));
await p.waitForTimeout(400);
const ln = await line();
check(ln.indexOf('xiaohu-79') >= 0 && ln.indexOf('xiaohu-79') < ln.indexOf('histyle-10(待定)'), '新来的 xiaohu-79 排在待定的 histyle-10 前面', ln.join());
check((await settle()) <= 6, '换来换去之后，小人都跳回到该站的位置', `差 ${await offBy()} 像素`);
check(!(await unseen()).length, '换来换去之后，小人都还看得见', (await unseen()).join());

// 七、其余卡片：按建议办、验收通过、跟总控说
await p.click('.pb .pill');
await p.click('.ac .pill.rec');
await p.waitForTimeout(1600); // 等数字跳完
const o = await p.evaluate(() => ({ pb: document.querySelectorAll('.pb').length, ac: document.querySelectorAll('.ac').length, today: document.querySelector('.big b').textContent }));
check(o.pb === 2 && o.ac === 2 && o.today === '13', '按建议办少一条问题；验收通过少一条，今天做完 +1', JSON.stringify(o));
await p.fill('#askInput', '把推文保存修好');
await p.press('#askInput', 'Enter');
await p.waitForTimeout(1600);
// 演示动态每 7 秒插一条，可能正好夹在中间，所以看前四条
const fd = await p.evaluate(() => [...document.querySelectorAll('.fd span')].slice(0, 4).map((e) => e.textContent).join(' | '));
check(/把推文保存修好/.test(fd) && /总控/.test(fd), '跟总控说的话进动态，总控回了一句', fd);

// 八、小人最多每秒画 30 帧
const fps = await p.evaluate(async () => { const r = window.__room.decide.lineup.renderer, a = r.info.render.frame; await new Promise((ok) => setTimeout(ok, 2000)); return (r.info.render.frame - a) / 2; });
check(fps > 5 && fps <= 32, '小人每秒最多画 30 帧', `${fps} 帧/秒`);

// 九、版面：宽屏一屏放下；手机宽度不横向溢出
const lay = await p.evaluate(() => ({ over: document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight,
  inside: [...document.querySelectorAll('.card')].every((c) => c.getBoundingClientRect().bottom <= innerHeight + 1) }));
check(!lay.over && lay.inside, '宽屏：八块一屏放下，不出滚动条', JSON.stringify(lay));
await p.setViewportSize({ width: 390, height: 844 });
await p.waitForTimeout(600);
const nar = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, hero: Math.round(document.querySelector('[data-sec="decide"]').getBoundingClientRect().height) }));
check(nar.over <= 0 && nar.hero >= 600, '手机宽度：一列往下排，不横向溢出，拍板那块还够高', JSON.stringify(nar));

for (const [ok, what, extra] of res) console.log(ok ? '通过' : '不对', what, extra);
console.log('报错', errors);
await browser.close();
process.exit(res.every((r) => r[0]) && !errors.length ? 0 : 1);

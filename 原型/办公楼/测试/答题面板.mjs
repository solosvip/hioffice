// 答题面板的端到端检查：隔离的问答台（自己的资料夹，46222）＋ 看板服务（46220，答题那一页 46221）＋ 本机 Chrome。
// 每种卡片在面板里答一遍，核对发问那一头领到的回答一字不差；正在填时别的事有变化，字、选项、光标、贴的图都在。
// 只在装了问答台技能的电脑上跑：node 原型/办公楼/测试/答题面板.mjs   截图存 测试/截图/答题-*.png
// 在 WebKit 里跑（Mac 应用用的内核）：加 ENGINE=webkit PW_DIR=<装着配得上的 playwright-core 的目录>，截图名带 webkit-
import { createRequire } from 'node:module';
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const 这里 = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, '');
const 根 = path.resolve(这里, '../../..');
const require = createRequire(`${process.env.PW_DIR || `${这里}/pw`}/package.json`);
const { chromium, webkit } = require('playwright-core');
const 用WebKit = process.env.ENGINE === 'webkit', 前缀 = 用WebKit ? '答题-webkit' : '答题';
const 脚本 = process.env.ASK_DESK_CLI || `${os.homedir()}/.claude/skills/sxx-ask/问答台.py`;
if (!fs.existsSync(脚本)) { console.log('跳过：这台电脑没装问答台技能'); process.exit(0); }

const 家 = path.join(根, '项目测试文件', `答题面板-${process.pid}`), 截图 = `${这里}/截图`;
const 看板 = 'http://127.0.0.1:46220', 台 = 'http://127.0.0.1:46222';
const 环境 = { ...process.env, HOME: 家, ASK_DESK_HOME: `${家}/台`, ASK_DESK_PORT: '46222', ASK_DESK_QUIET: '1' };
fs.mkdirSync(`${家}/单子/原型/甲`, { recursive: true });
fs.mkdirSync(截图, { recursive: true });
const 图 = `${家}/单子/图.png`;
fs.writeFileSync(图, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAACAAAAAYCAIAAAAUMWhjAAAAKklEQVR4nGP4z8BAEiJN9X+GUQtGLRi1YNSCUQtG'
  + 'LRi1YNSCUQuGhwUAJp8vAcJ6n+AAAAAASUVORK5CYII=', 'base64'));
fs.writeFileSync(`${家}/单子/原型/甲/index.html`, `<!doctype html><html><head><meta charset="utf-8"></head>
<body style="margin:0;font:16px sans-serif;background:#fff">
<main style="max-width:900px;margin:0 auto;padding:80px 40px"><h1 style="font-size:56px">首页第一屏</h1><p>一句话讲清能做什么。</p>
<button style="height:52px;padding:0 28px">开始排版</button></main></body></html>`);

const 结果 = [];
const 查 = (名, 好, 附 = '') => { 结果.push(好); console.log(`${好 ? '通过' : '失败'}  ${名}${附 ? `  ${附}` : ''}`); };
const 睡 = (ms) => new Promise((r) => setTimeout(r, ms));
const 台命令 = (...a) => execFileSync('python3', [脚本, ...a], { env: 环境, cwd: 家, encoding: 'utf8' });
function 提问(名, 单) {
  const 文件 = `${家}/单子/${名}.json`;
  fs.writeFileSync(文件, JSON.stringify(单));
  return 台命令('提问', 文件, '--窗口', '测试窗口', '--项目', '测试项目', '--不等').match(/\d{8}-\d{6}-[0-9a-f]{4}/)[0];
}
// 发问那一头：问答台的「等」，打印出什么就是 AI 领到什么
const 还在等 = new Set();   // 跑到一半出错时，没等到的要一起结束：不然它过会儿又把删掉的资料夹写回来
function 等着(号) {
  return new Promise((好) => {
    const p = spawn('python3', [脚本, '等', 号, '--窗口', '测试窗口', '--最多', '90'], { env: 环境, cwd: 家 });
    还在等.add(p);
    p.on('exit', () => 还在等.delete(p));
    let 出 = '';
    p.stdout.on('data', (d) => { 出 += d; });
    p.on('close', () => 好(出));
  });
}
const 别处交 = (号, 卡片) => fetch(`${台}/api/submit/${号}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 台 },
  body: JSON.stringify({ 卡片, 批注: {}, 版本: 1 }) }).then((r) => r.status);

const 选项 = (...名们) => 名们.map((名) => ({ 名, 说明: `选它就是${名}，你看到的就是这个样子` }));
const 单们 = {
  单选: { 标题: '首屏下面先放什么', 说明: '往下滑看到的第二屏。新用户和老用户想看的不一样。', 卡住: true,
    卡片: [{ 类型: '选择', 标题: '先放哪一块', 选项: 选项('样式库', '三步用法'), 推荐: 'B', 理由: '第一次来的人先要知道怎么用。' }] },
  多选: { 标题: '导出要支持哪几种', 说明: '导出菜单里列出来的几项。',
    卡片: [{ 类型: '选择', 标题: '勾上要的', 多选: true, 选项: 选项('图片', '长图', 'PDF'), 推荐: 'A', 理由: '最常用。' }] },
  原型: { 标题: '首页首屏用哪一版', 说明: '点开能看、能直接在上面批注。',
    卡片: [{ 类型: '原型', 标题: '首屏', 选项: [{ 名: '左文右图', 说明: '左边一句话，右边放排好的文章', 文件: '原型/甲/index.html' }] }] },
  验收: { 标题: '小地图试一下', 说明: '两步，点几下就知道对不对。',
    卡片: [{ 类型: '验收', 标题: '小地图', 步骤: [{ 做: '按住蓝框拖动', 应该: '画面跟着走' }, { 做: '双击空白处', 应该: '跳到那个位置' }] }] },
  填空: { 标题: '按钮上的字你想叫什么', 说明: '首屏最大的那个按钮。', 卡片: [{ 类型: '填空', 标题: '按钮文字', 提示: '比如：开始排版' }] },
  告知: { 标题: '这些我自己定了', 说明: '不用你回答，知道就行。', 卡片: [{ 类型: '告知', 标题: '定了两件', 内容: ['按钮文字用「开始排版」。', '手机上配图换竖版。'] }] },
  高危: { 标题: '要清掉测试站的旧数据吗', 说明: '清掉后旧链接打不开。', 高危: { 改什么: '测试站数据库', 能撤回吗: '不能', 不同意会怎样: '旧数据留着' },
    卡片: [{ 类型: '选择', 标题: '清不清', 选项: 选项('清掉', '先不清'), 推荐: 'B', 理由: '稳妥。' }] },
};

const 假页 = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><script>window.__真数据={"答题":46221}</script>
<link rel="stylesheet" href="base.css"><link rel="stylesheet" href="panels.css"><link rel="stylesheet" href="answer.css">
<style>body{background:linear-gradient(135deg,#cfe0f5,#f3d9c4)}
.col-假{position:fixed;top:80px;bottom:16px;width:320px;border-radius:20px;background:var(--glass-bg)}
#问{position:fixed;left:16px;top:20px;width:200px}</style></head><body><div class="col-假" style="left:16px"></div><div class="col-假" style="right:16px"></div>
<textarea id="问" aria-label="外层输入框"></textarea>
<script type="module">
import { setupAnswer } from './office/answer.js';
window.记 = [];
const 边 = () => (innerWidth > 760
  ? { left: 336, right: innerWidth - 336, top: 80, bottom: innerHeight - 16 }
  : { left: 0, right: innerWidth, top: 0, bottom: innerHeight });
window.answer = setupAnswer({ bounds: 边, onSent: (n) => 记.push(['sent', n]), onClose: (n) => 记.push(['close', n]) });
</script></body></html>`;

let 服务, 浏览器, 页;
const 错 = [];
const 收场 = async () => {
  for (const p of 还在等) p.kill('SIGKILL');
  await 浏览器?.close();
  服务?.kill('SIGTERM');
  try { 台命令('停'); } catch { /* 本来就没开 */ }
  fs.rmSync(家, { recursive: true, force: true });
};

try {
  try { 台命令('停'); } catch { /* 本来就没开 */ }
  const 号 = {};
  for (const [名, 单] of Object.entries(单们)) 号[名] = 提问(名, 单);

  服务 = spawn('python3', ['-B', `${根}/看板/服务.py`, '--样例', `${根}/看板/测试/样例快照.json`, '--问答台', 台, '--端口', '46220', '--答题端口', '46221',
    '--资料', `${家}/资料`], { stdio: ['ignore', 'pipe', 'inherit'] });
  const 好了 = await new Promise((好, 坏) => { 服务.stdout.once('data', (d) => 好(JSON.parse(d))); 服务.once('exit', () => 坏(new Error('看板服务没起来'))); });
  查('看板服务带起答题那一页', 好了.答题端口 === 46221, JSON.stringify(好了));
  console.log(`浏览器内核：${用WebKit ? 'WebKit' : 'Chrome'}`);

  浏览器 = 用WebKit ? await webkit.launch({ headless: true })
    : await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  const page = 页 = await 浏览器.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', (e) => 错.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') 错.push(m.text()); });
  // 先打开看板服务上一个真实的地址，再把页面内容换成检查用的：直接用 route 造一页的话，Chrome 当它是外网页面，不许它嵌本机地址
  const 起页 = async () => {
    await page.goto(`${看板}${encodeURI('/原型/办公楼/base.css')}`);
    await page.setContent(假页);
    await page.waitForFunction(() => window.answer);
  };
  // 看板服务发的是样例快照，里面没有这里造的题：面板要拿快照对「谁还在等你」，这里照真看板的样子给
  await page.route('**/api/board', async (r) => {
    const 待 = await fetch(`${台}/api/state`).then((x) => x.json()).then((x) => x.待处理, () => null);
    await r.fulfill({ json: { 连上: !!待, 组: [{ 在等你: (待 ?? []).map((x) => ({ 号: x.号 })) }] } });
  });
  await 起页();

  const 题 = () => page.frameLocator('.answer iframe.on');
  const 里面 = (n) => page.frames().find((f) => f.url().includes(`one=${n}`));
  const 开 = async (n) => {
    await page.evaluate((x) => window.answer.open(x, { 项目: '测试项目', 楼: 3, 窗口: '测试窗口' }), n);
    await page.waitForSelector('.answer iframe.on.ready', { timeout: 10000 });
    await 题().locator('.batch').first().waitFor();
    await 睡(450);
  };
  const 拍 = async (名, 宽 = 1440, 高 = 900) => {
    await page.setViewportSize({ width: 宽, height: 高 });
    await 睡(500);
    await page.screenshot({ path: `${截图}/${前缀}-${名}-${宽}.png` });
  };
  const 三拍 = async (名) => { for (const [w, h] of [[1100, 760], [1728, 1080], [1440, 900]]) await 拍(名, w, h); };
  const 交 = async (n) => {
    await 题().locator('[data-submit]').click();
    await page.waitForFunction((x) => window.记.some(([a, b]) => a === 'sent' && b === x), n, { timeout: 10000 });
  };
  const 含 = (名, 文, ...要) => 查(名, 要.every((x) => 文.includes(x)), 要.every((x) => 文.includes(x)) ? '' : `\n少了 ${要.filter((x) => !文.includes(x))}\n${文}`);

  // —— 单选 + 补充（引号、换行、尖括号、表情都要原样到） ——
  let 领 = 等着(号.单选);
  await 开(号.单选);
  查('只露出这一件', (await 题().locator('.batch').count()) === 1 && (await 题().locator('.btitle').textContent()) === 单们.单选.标题);
  查('没有左栏、页头、置顶', (await 题().locator('.side').isHidden()) && (await 题().locator('.mhead').isHidden()) && (await 题().locator('.pinbtn').isHidden()));
  查('问答台不以为工作台开着', (await fetch(`${台}/__ask_desk__`).then((r) => r.json())).网页数 === 0);
  await 三拍('单选');
  await 题().locator('[data-o="A"]').click();
  const 补 = '第一行：照这个做，别改「引号」里的字\n第二行 <尖括号> & 表情 🙂';
  await 题().locator('.composer textarea').fill(补);
  await 交(号.单选);
  await 拍('交出去了');
  含('单选的回答一字不差', await 领, '样式库', ...补.split('\n'));

  // —— 多选 ——
  领 = 等着(号.多选);
  await 开(号.多选);
  查('换下一件时头上报一声', (await page.locator('.answer-h .answer-sent').count()) === 1);
  await 题().locator('[data-o="A"]').click();
  await 题().locator('[data-o="C"]').click();
  await 三拍('多选');
  await 交(号.多选);
  const 多 = await 领;
  含('多选的回答', 多, '图片', 'PDF');
  查('没勾的不在回答里', !/选了[^\n]*长图/.test(多), 多);

  // —— 原型：打开看、放大、批注、选这一版 ——
  领 = 等着(号.原型);
  await 开(号.原型);
  await 三拍('原型');
  await 题().locator('.thumb').click();
  await page.waitForSelector('.answer.big');
  await 题().locator('#viewer:not([hidden])').waitFor();
  await 睡(900);
  查('放大看原型：铺满整个窗口', (await page.locator('.answer').boundingBox()).width >= 1400);
  查('原型按桌面宽度看', (await 里面(号.原型).evaluate(() => S.viewer?.w)) === 1440);
  await 拍('原型放大');
  // Mac 应用里铺满时上面留着一条让开系统按钮：后面页面的东西不能从那一条露半截出来
  await page.evaluate(() => document.documentElement.classList.add('in-app'));
  await 睡(300);
  const 顶 = { x: 0, y: 0, width: 1440, height: 30 }, 没放东西时 = await page.screenshot({ clip: 顶 });
  await page.evaluate(() => document.body.insertAdjacentHTML('beforeend',
    '<i id="记号" style="position:fixed;left:200px;top:8px;width:200px;height:40px;background:#000;z-index:30"></i>'));
  查('应用里铺满时，后面的页面不从顶上露出来', (await page.screenshot({ clip: 顶 })).equals(没放东西时));
  await page.evaluate(() => { document.getElementById('记号').remove(); document.documentElement.classList.remove('in-app'); });
  await 睡(300);
  await 题().locator('#vAnn').click();
  // 按屏幕位置点（和人点一样）：原型套在两层网页里又缩放过，让检查工具自己换算坐标会点偏
  const 外框 = await 题().locator('#vframe').boundingBox();
  const 原型页 = await (await 题().locator('#vframe').elementHandle()).contentFrame();
  const 标 = await 原型页.evaluate(() => {
    const r = document.querySelector('h1').getBoundingClientRect();
    return { x: r.x + 120, y: r.y + r.height / 2, 宽: innerWidth };
  });
  const 比 = 外框.width / 标.宽;
  await page.mouse.click(外框.x + 标.x * 比, 外框.y + 标.y * 比);
  await 题().locator('.npop textarea').fill('标题再大一号，颜色别太跳');
  // 中文输入法选字的那下回车、取消拼音的那下 Esc：Mac 应用里（WebKit）先发 compositionend 再发按键，isComposing 是 false，只有 keyCode 229 认得出
  await 题().locator('.npop textarea').evaluate((t) => {
    for (const key of ['Enter', 'Escape']) t.dispatchEvent(new KeyboardEvent('keydown', { key, keyCode: 229, bubbles: true, cancelable: true }));
  });
  await 睡(200);
  查('输入法选字时的回车和 Esc 不钉上、不关掉', (await 题().locator('.npop').count()) === 1 && (await 题().locator('.pinrow').count()) === 0);
  await 题().locator('.npop .ok').click();
  await 睡(400);
  查('批注钉上了', (await 题().locator('.pinrow').count()) === 1);
  await 拍('原型批注', 1100, 760);
  await 题().locator('#vPick').click();
  await 题().locator('#vBack').click();
  await 睡(500);
  查('看完缩回原处', !(await page.locator('.answer').getAttribute('class')).includes('big'));
  await page.setViewportSize({ width: 1440, height: 900 });
  await 交(号.原型);
  含('原型的回答带批注', await 领, '左文右图', '标题「首页第一屏」', '标题再大一号，颜色别太跳');

  // —— 验收：一步通过、一步有问题、贴图 ——
  领 = 等着(号.验收);
  await 开(号.验收);
  await 题().locator('[data-v="通过"][data-i="0"]').click();
  await 题().locator('[data-v="有问题"][data-i="1"]').click();
  await 题().locator('.snote textarea').fill('双击没反应');
  await 题().locator('.snote input[type=file]').setInputFiles(图);
  await 题().locator('.snote .att').waitFor();
  await 三拍('验收');
  await 交(号.验收);
  const 验 = await 领;
  含('验收的回答带图', 验, '通过', '有问题', '双击没反应', '图片：');
  const 图路 = 验.match(/图片：(\S+\.png)/)?.[1];
  查('贴的图字节一样', !!图路 && fs.readFileSync(图路).equals(fs.readFileSync(图)), 图路);

  // —— 填空：⌘↵ 交 ——
  领 = 等着(号.填空);
  await 开(号.填空);
  await 题().locator('.composer textarea').fill('立即开工');
  await 三拍('填空');
  await 题().locator('.composer textarea').press('Meta+Enter');
  await page.waitForFunction((x) => window.记.some(([a, b]) => a === 'sent' && b === x), 号.填空);
  含('⌘↵ 交得出去', await 领, '立即开工');

  // —— 告知 ——
  await 开(号.告知);
  await 三拍('告知');
  await 交(号.告知);
  await 睡(600);
  const 告知现状 = await fetch(`${台}/api/item/${号.告知}`).then((r) => r.json()).then((d) => d.状态);
  查('告知点了就收下', 告知现状 !== '等你处理', 告知现状);

  // —— 高危 ——
  领 = 等着(号.高危);
  await 开(号.高危);
  查('高危照样红底标明', (await 题().locator('.riskbox').isVisible()) && (await 题().locator('.state.risk').isVisible()));
  await 三拍('高危');
  await 题().locator('[data-o="B"]').click();
  await 交(号.高危);
  含('高危的回答', await 领, '先不清');
  // 最后一件交完，页面马上叫关：露一下「交出去了」再收
  await page.evaluate(() => window.answer.close());
  查('交完收面板前让人看见交出去了', (await page.locator('.answer.leaving').isVisible()) && (await page.evaluate(() => window.answer.current)) === null);
  await 拍('交完收起前');
  await page.waitForSelector('.answer', { state: 'hidden', timeout: 3000 });
  // 焦点原来在题目里，题目收走以后要还给页面：不然浏览器当整页不在眼前，后面的 3D 一直画得稀
  查('交完收起以后焦点还给页面', await page.evaluate(() => document.hasFocus()));

  // —— 先问一句 ——
  const 问号 = 提问('先问', { 标题: '要不要换字体', 说明: '正文字体。', 卡片: [{ 类型: '选择', 标题: '换不换', 选项: 选项('换', '不换'), 推荐: 'A', 理由: '清楚。' }] });
  领 = 等着(问号);
  await 开(问号);
  await 题().locator('.composer textarea').fill('换了以后手机上会不会变形？');
  await 题().locator('[data-ask]').click();
  含('先问一句送到了发问的一头', await 领, '换了以后手机上会不会变形？');
  台命令('回', 问号, 'c1', '不会，手机上试过了', '--窗口', '测试窗口', '--不等');
  await 题().locator('.say.ai').waitFor({ timeout: 8000 });
  await 三拍('先问一句');
  领 = 等着(问号);
  await 题().locator('[data-o="A"]').click();
  await 交(问号);
  含('问完再交', await 领, '换');

  // —— 正在填时别的事有变化 ——
  const 甲 = 提问('甲', 单们.单选), 乙 = 提问('乙', { ...单们.填空, 标题: '另一件新事' });
  await 开(甲);
  const 框 = 题().locator('.composer textarea');
  await 题().locator('[data-o="B"]').click();
  await 框.click();
  await 框.pressSequentially('写到一半的话');
  await 题().locator('.composer input[type=file]').setInputFiles(图);
  await 题().locator('.composer .att').waitFor();
  await 框.click();
  await 框.evaluate((t) => t.setSelectionRange(3, 3));   // 光标停在字中间
  const 现状 = () => 里面(甲).evaluate(() => {
    const t = document.querySelector('.composer textarea');
    return { 字: t.value, 光标: t.selectionStart, 焦点: document.activeElement === t, 选: document.querySelector('[aria-checked="true"]')?.dataset.o,
      图: document.querySelectorAll('.att').length, 件: document.querySelectorAll('.batch').length };
  });
  const 前 = await 现状();
  const 丙 = 提问('丙', { ...单们.多选, 标题: '又来一件', 卡住: true });
  await 睡(3500);
  查('来了新事，填的都还在', JSON.stringify(await 现状()) === JSON.stringify(前), `${JSON.stringify(前)} → ${JSON.stringify(await 现状())}`);
  查('新事不在面板里弹提醒', (await 题().locator('.toast').count()) === 0);
  查('别处把另一件答掉', (await 别处交(乙, { c1: { 选: [], 补充: '别处答的', 图片: [] } })) === 200);
  await 睡(3500);
  查('别的事被答掉，填的都还在', JSON.stringify(await 现状()) === JSON.stringify(前), JSON.stringify(await 现状()));

  // —— 切走再回来、收起再打开 ——
  await 开(丙);
  await 题().locator('[data-o="B"]').click();
  const 丙现状 = () => 里面(丙).evaluate(() => [...document.querySelectorAll('[data-o]')].map((x) => `${x.dataset.o}:${x.getAttribute('aria-checked')}`).join(' '));
  const 丙前 = await 丙现状();
  await 开(甲);
  查('切走再回来还在', JSON.stringify({ ...(await 现状()), 焦点: 0 }) === JSON.stringify({ ...前, 焦点: 0 }), JSON.stringify(await 现状()));
  await page.evaluate(() => window.answer.close());
  await 开(丙);
  查('另一件填的也还在', 丙前.includes('B:true') && (await 丙现状()) === 丙前, `${丙前} → ${await 丙现状()}`);
  await 开(甲);
  查('收起再打开还在', (await 现状()).字 === 前.字 && (await 现状()).图 === 1);

  // —— Esc ——
  await 框.click();
  await 框.press('Escape');
  await 睡(200);
  查('打字时 Esc 只离开输入框', (await page.locator('.answer').isVisible()) && !(await 现状()).焦点);
  await 题().locator('body').press('Escape');
  await 睡(200);
  查('再按 Esc 关面板并告诉页面', (await page.locator('.answer').isHidden()) && (await page.evaluate(() => window.记.at(-1))).join() === `close,${甲}`);
  查('关掉以后焦点还给页面', await page.evaluate(() => document.hasFocus()));
  await 开(甲);
  await page.locator('#问').click();
  await page.locator('#问').press('Escape');
  查('外层打字时 Esc 只离开外层输入框', await page.locator('.answer').isVisible());
  await page.locator('.answer-x').click();
  查('点叉关掉', await page.locator('.answer').isHidden());

  // —— 开着时在别处答掉 ——
  await 开(丙);
  await 别处交(丙, { c1: { 选: ['A'], 补充: '', 图片: [] } });
  await 题().locator('.hio-card').waitFor({ timeout: 8000 });
  await 拍('别处答掉了');
  await page.waitForFunction((x) => window.记.some(([a, b]) => a === 'close' && b === x), 丙, { timeout: 6000 });
  查('别处答掉的，面板自己收起', await page.locator('.answer').isHidden());

  // —— 打开一件已经答过的 ——
  await 开(丙);
  await 题().locator('.batch.ro').waitFor();
  查('已经答过的：写明并摆出当时的回答', (await 题().locator('body').getAttribute('data-hio')) === '答过' && (await 题().locator('.opt.ro[aria-checked="true"]').count()) === 1);
  await 里面(丙).evaluate(() => { document.querySelector('.batch.ro').dataset.记 = '1'; });
  await 睡(1500);
  查('摆出来以后不反复重画', await 里面(丙).evaluate(() => document.querySelector('.batch.ro')?.dataset.记 === '1'));
  await 拍('已经答过');

  // —— 收起来没答的网页：那件不再等你了（别处答掉、撤回）就回收，还在等的留着草稿 ——
  const 收 = 提问('收', { ...单们.填空, 标题: '收起来以后在别处没了' }), 留 = 提问('留', { ...单们.填空, 标题: '一直在等' });
  let 快照 = { 连上: true, 组: [{ 在等你: [{ 号: 收 }, { 号: 留 }] }] };
  const 假快照 = (r) => r.fulfill({ json: 快照 });
  await page.route('**/api/board', 假快照);
  const 几张 = (n) => page.locator(`.answer iframe[src*="one=${n}"]`).count();
  const 收一下 = async (n) => { await 开(n); await page.locator('.answer-x').click(); await 睡(300); };
  await 收一下(收);
  await 收一下(留);
  查('还在等的收起来照旧留着', (await 几张(收)) === 1 && (await 几张(留)) === 1);
  快照 = { 连上: false, 组: [] };
  await 收一下(留);
  查('问不到问答台时不回收', (await 几张(收)) === 1);
  快照 = { 连上: true, 组: [] };
  await 开(留);
  await 睡(300);
  查('不再等你、又没开在眼前的回收掉', (await 几张(收)) === 0);
  查('眼前开着的不动', (await 几张(留)) === 1 && (await page.locator('.answer').isVisible()));
  await page.locator('.answer-x').click();
  await page.unroute('**/api/board', 假快照);

  // —— 问答台没了又回来 ——
  await 开(甲);
  台命令('停');
  await page.waitForSelector('.answer-lost:not([hidden])', { timeout: 8000 });
  await 拍('连不上');
  查('问答台停了说一声，填的还在', (await 现状()).字 === 前.字);
  提问('丁', { ...单们.填空, 标题: '重启后的新事' });
  await page.waitForSelector('.answer-lost[hidden]', { state: 'attached', timeout: 10000 });
  查('问答台回来了自己接上', (await 现状()).字 === 前.字);

  // —— 加载中；点开时问答台没开 ——
  const 戊 = 提问('戊', { ...单们.填空, 标题: '慢一点的一件' });
  await page.route(`**/?one=${戊}`, async (r) => { await 睡(1500); await r.continue(); });
  await page.evaluate((x) => window.answer.open(x, { 项目: '测试项目', 楼: 3, 窗口: '测试窗口' }), 戊);
  await 睡(600);
  查('加载中有样子', await page.locator('.answer-wait').isVisible());
  await 拍('加载中');
  await page.waitForSelector('.answer iframe.on.ready', { timeout: 10000 });
  await page.unroute(`**/?one=${戊}`);
  const 己 = 提问('己', { ...单们.填空, 标题: '问答台停着时点开的一件' });
  台命令('停');
  await page.evaluate((x) => window.answer.open(x, { 项目: '测试项目', 楼: 3, 窗口: '测试窗口' }), 己);
  await page.waitForSelector('.answer-off:not([hidden])', { timeout: 10000 });
  await 拍('点开时连不上');
  提问('庚', { ...单们.填空, 标题: '把问答台开回来' });
  await page.locator('.answer-off button').click();
  await page.waitForSelector('.answer iframe.on.ready', { timeout: 10000 });
  查('问答台回来后点再试一次就出题', (await 题().locator('.btitle').textContent()) === '问答台停着时点开的一件');
  await page.locator('.answer-x').click();
  const 辛 = 提问('辛', { ...单们.填空, 标题: '面板开着时再点一次查看' });
  台命令('停');
  const 再开 = () => page.evaluate((x) => window.answer.open(x, { 项目: '测试项目', 楼: 3, 窗口: '测试窗口' }), 辛);
  await 再开();
  await page.waitForSelector('.answer-off:not([hidden])', { timeout: 10000 });
  提问('壬', { ...单们.填空, 标题: '把问答台开回来' });
  await 再开();   // 页面上再点一次同一件的「查看」
  const 出来了 = await page.waitForSelector('.answer iframe.on.ready', { timeout: 6000 }).then(() => true, () => false);
  查('面板开着时再点一次「查看」也会重试', 出来了);
  await page.locator('.answer-x').click();

  // —— 填到一半退出应用：Mac 应用里嵌进来的网页存的东西只在内存，一退出就没了，看板这一页要替它留一份 ——
  const 稿 = 提问('稿', { ...单们.填空, 标题: '填到一半退出应用' }), 别 = 提问('别', { ...单们.填空, 标题: '填到一半在别处答掉' });
  const 留着的 = (n) => page.evaluate((x) => localStorage.getItem(`答题草稿·${x}`), n);
  const 填一半 = async (n) => {
    await 开(n);
    await 题().locator('.composer textarea').fill('退出应用也要在');
    await 睡(600);   // 问答台停手 300 毫秒才存
  };
  await 填一半(稿);
  await 里面(稿).evaluate(() => localStorage.clear());   // 照应用退出：嵌进来那一页自己存的全没了
  await 起页();
  await 开(稿);
  查('应用重开后填到一半的字还在', (await 题().locator('.composer textarea').inputValue()) === '退出应用也要在');
  领 = 等着(稿);
  await 交(稿);
  含('找回来的草稿交得出去', await 领, '退出应用也要在');
  await 睡(600);
  查('交掉以后看板不再留着那份', (await 留着的(稿)) === null, String(await 留着的(稿)));
  await 填一半(别);
  查('填到一半时看板留着一份', (await 留着的(别))?.includes('退出应用也要在') === true);
  await 别处交(别, { c1: { 选: [], 补充: '别处答的', 图片: [] } });
  await page.waitForFunction((x) => window.记.some(([a, b]) => a === 'close' && b === x), 别, { timeout: 8000 });
  查('别处答掉的那份也不留', (await 留着的(别)) === null, String(await 留着的(别)));

  查('页面没有报错', 错.filter((x) => !/Failed to load resource|502/.test(x)).length === 0, 错.slice(0, 5).join(' | '));
} catch (e) {
  查('跑到一半出错', false, `${e.stack}\n页面报错：${错.slice(0, 8).join(' | ')}`);
  await 页?.screenshot({ path: `${截图}/${前缀}-出错.png` }).catch(() => {});
} finally {
  await 收场();
}
console.log(`\n${结果.filter(Boolean).length}/${结果.length} 通过`);
process.exit(结果.every(Boolean) ? 0 : 1);

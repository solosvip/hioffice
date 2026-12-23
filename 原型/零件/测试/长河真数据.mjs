// 「长河」接真数据（工单 25）。两段：
//   规则：看板的日记和快照怎么变成画图的料——node 原型/零件/测试/长河真数据.mjs --只规则（工具/跑检查.sh 的「长河」也跑它）
//   走查：起一个样例模式的看板服务，开浏览器把「我的办公室」第二块真的点一遍（要先装浏览器控制工具，见 README）
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { 真料 } from '../动态日记/D/真料.js';

const res = [], check = (ok, what, got = '') => { res.push(ok); console.log(`${ok ? '✓' : '✗'} ${what}${got ? `  · ${got}` : ''}`); };
const 仓库 = fileURLToPath(new URL('../../../', import.meta.url)), 分 = 6e4, 日 = 864e5;
const 样例 = JSON.parse(readFileSync(`${仓库}看板/测试/样例快照.json`, 'utf8')), 现在 = 样例.时间, { 日记, ...快照 } = 样例;

// —— 规则 ——
const 件 = (号, 问于, 答于, 做完于, 改) => ({ 号, 项目: '相册', 名: '相册-a1', 问: '问', 答: 答于 && '选了甲', 话: 做完于 && '好了', 问于, 答于, 做完于, ...改 });
const 做 = (件们, 改快照 = {}, 改日记 = {}) => 真料({ ...日记, 件: 件们, 进度: {}, ...改日记 }, { ...快照, ...改快照 }, 现在);
const 哪些 = (料, i) => 料.天们[i].件.map((x) => x.号).join();
let 料 = 做([件('隔夜', 现在 - 日, 现在 - 5 * 分, 现在 - 分), 件('老没答', 现在 - 3 * 日, null, null), 件('老没写结果', 现在 - 2 * 日, 现在 - 2 * 日 + 分, null)]);
check(料.天们.length === 14 && 哪些(料, 0) === '隔夜,老没答', '今天：今天有动静的，加上还在等你的；早就答过没写结果的不赖在今天', 哪些(料, 0));
check(哪些(料, 1) === '隔夜' && 哪些(料, 2) === '老没写结果' && 哪些(料, 3) === '老没答', '跨天的事，哪天有动静就在哪天', [1, 2, 3].map((i) => 哪些(料, i)).join(' | '));
for (const [改, 话] of [[{ 连上: false }, '连不上问答台'], [{ 断了: true }, '重连']]) {
  料 = 做([件('甲', 现在 - 分, null, null), 件('乙', 现在 - 9 * 分, 现在 - 分, null)], 改);
  check(料.说.includes(话) && 哪些(料, 0) === '乙', `${话}：照实说，旧的「在等你」不当真的画`, 料.说);
}
料 = 做([], { 组: [] });
check(!料.项目们.length && 料.说 === '最近两周还没有动静', '什么都没有时说一句，不拿示例顶上', 料.说);
料 = 做([件('甲', 现在 - 分, null, null, { 项目: '没人在岗过' }), 件('乙', 现在 - 分, null, null, { 名: '早就离岗的' })]);
check(料.项目们.map((g) => g.项目).join() === '相册,没人在岗过' && 料.项目们[1].楼 === null, '没排过楼层的项目也在，排最后');
const 色们 = 做(['问答', '样式库', '小抄', '旅行'].map((项目, i) => 件(String(i), 现在 - 分, null, null, { 项目 }))).项目们.map((g) => g.色);
check(new Set(色们).size === 4, '没排过楼层的几个项目颜色也分得开', 色们.join('、'));
check(料.天们[0].件.every((x) => x.样子.length === 2), '离岗了的窗口也认得出样子');
const 今天写 = new Date(现在 + 8 * 36e5).toISOString().slice(0, 10), 昨天写 = new Date(现在 + 8 * 36e5 - 日).toISOString().slice(0, 10);
料 = 做([], {}, { 进度: { 相册: [{ 名: '一', 态: '在做', 件: [今天写, 昨天写, null].map((完) => ({ 名: '单', 态: '做完', 完 })) }], 空的: [] } });
check(料.进度('相册').件.map((x) => x.完).join('|') === '0|1|' && 料.进度('空的') === null, '工单哪天做完，按北京时间数是几天前；没写日子的不归到哪天', 料.进度('相册').件.map((x) => x.完).join('|'));
if (process.argv.includes('--只规则')) 收();

// —— 走查 ——
const { chromium } = createRequire(`${仓库}原型/办公楼/测试/pw/package.json`)('playwright-core');
const 夹 = mkdtempSync(`${tmpdir()}/长河-`), 文件 = `${夹}/快照.json`, 差 = Date.now() - 现在;
const 挪 = (x) => JSON.parse(JSON.stringify(x), (k, v) => (typeof v === 'number' && v > 1e12 ? v + 差 : v)); // 样例的时刻挪到此刻
const 写 = (改 = {}, 改日记 = {}) => writeFileSync(文件, JSON.stringify({ ...挪(快照), ...改, 日记: { ...挪(日记), 印: String(Math.random()), ...改日记 } }));
写();
const 服务 = spawn('python3', ['看板/服务.py', '--样例', 文件, '--端口', '0', '--资料', 夹, '--跟着外壳'], { cwd: 仓库, stdio: ['pipe', 'pipe', 'inherit'] });
const { 端口 } = JSON.parse(await new Promise((好) => 服务.stdout.once('data', 好)));
const b = await chromium.launch({ channel: 'chrome' }), 错 = [];
try {
  for (const [w, h] of [[1440, 900], [960, 640]]) {
    写();
    const p = await b.newPage({ viewport: { width: w, height: h } });
    p.on('pageerror', (e) => 错.push(e.message));
    await p.goto(`http://127.0.0.1:${端口}/`);
    const f = p.frameLocator('[data-block="动态和日记"] iframe'), 等 = (选, 话) => f.locator(选, 话 ? { hasText: 话 } : {}).first().waitFor({ timeout: 30000 });
    await 等('.lane');
    check(await f.locator('.fish').count() > 0 && await f.locator('.tile').count() > 0, `${w}：第二块画出来了`, `${await f.locator('.lane').count()} 条河`);
    const 量 = await p.evaluate(() => {
      const 框 = document.querySelector('[data-block="动态和日记"] iframe'), 里 = 框.contentDocument.documentElement;
      const 底 = Math.ceil(框.contentDocument.getElementById('root').getBoundingClientRect().bottom);
      return { 差: 框.clientHeight - 底, 横: 里.scrollWidth - 里.clientWidth, 页横: document.documentElement.scrollWidth - innerWidth };
    });
    check(Math.abs(量.差) <= 1 && 量.横 <= 0 && 量.页横 <= 0, `${w}：框和内容一样高，不横滚`, JSON.stringify(量));
    const 样 = await p.evaluate(() => {
      const d = document.querySelector('[data-block="动态和日记"] iframe').contentDocument;
      const r = (e) => e.getBoundingClientRect(), 中 = (e) => r(e).left + r(e).width / 2;
      const 压 = [...d.querySelectorAll('.lane')].filter((l) => {
        const 们 = [r(l.querySelector('.who')), ...[...l.querySelectorAll('.heap, .flow')].map(r).sort((a, c) => a.left - c.left)];
        return 们.some((x, i) => i && x.left < 们[i - 1].right - 0.5) || 们.at(-1).right > r(l).right + 0.5;
      }).length;
      const 偏 = Math.max(...[...d.querySelectorAll('.route ol > li')].filter((l) => l.querySelector('.pile .tile')).map((l) => {
        const 们 = [...l.querySelectorAll('.pile .tile')].map(r); // 量方块自己，不量外框
        return Math.abs((Math.min(...们.map((x) => x.left)) + Math.max(...们.map((x) => x.right))) / 2 - 中(l.querySelector('.stop')));
      }));
      return { 河宽: Math.round(r(d.querySelector('.flow')).width), 压, 偏, 名字窄: [...d.querySelectorAll('.who > span')].filter((e) => r(e).width < 100).length };
    });
    check(样.河宽 >= 340 && !样.压 && !样.名字窄, `${w}：一打开就照窗口宽度画，名字看得全，互不压`, JSON.stringify(样));
    check(样.偏 < 1, `${w}：路线图的方块正对着下面的圆圈`, `最多偏 ${样.偏}`);
    await f.locator('.fish').first().hover({ force: true });
    await 等('.tip:not([hidden])');
    check((await f.locator('.tip').innerText()).length > 4, `${w}：指着一条，冒出来龙去脉`);
    await f.locator('#prev').click();
    写({}, { 件: [{ ...挪(日记).件[0], 号: '新来的', 问: '刚冒出来的一件', 答: null, 话: null, 问于: Date.now() - 分, 答于: null, 做完于: null }, ...挪(日记).件] });
    await f.locator('#next').click();
    await 等('.fish[data-id="新来的"]');
    check(true, `${w}：看板有新的事，不用刷新就出现`);
    写({ 连上: false }, { 连上: false });
    await 等('.off:not([hidden])', '连不上问答台');
    check(await f.locator('.fish[data-st="wait"]').count() === 0, `${w}：连不上问答台时照实说，不画旧的在等你`);
    写({ 组: [], 楼层表: {} }, { 件: [], 进度: {} });
    await 等('.off:not([hidden])', '最近两周还没有动静');
    check(!(await f.locator('.river').isVisible()), `${w}：什么都没有时只说一句`);
    await p.close();
  }
  check(!错.length, '全程没有报错', 错.join('；'));
} finally { await b.close(); 服务.stdin.end(); rmSync(夹, { recursive: true, force: true }); }
收();

function 收() {
  const 坏 = res.filter((x) => !x).length;
  console.log(坏 ? `\n${坏} 条没通过` : `\n全部 ${res.length} 条通过`);
  process.exit(坏 ? 1 : 0);
}

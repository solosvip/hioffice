// 「AI 用量」接真数据（工单 26）。起一个样例模式的看板服务，开浏览器把「我的办公室」第三块看一遍：
// 每家用自己的图标、方块数对得上、几种少见情形照实说、三种窗口大小互不压不出格（要先装浏览器控制工具，见 README）。
// 怎么算、怎么说在 用量规则.mjs，不用开浏览器。用法：node 原型/零件/测试/用量真数据.mjs [--拍 <放图的文件夹>]
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const res = [], check = (ok, what, got = '') => { res.push(ok); console.log(`${ok ? '✓' : '✗'} ${what}${got ? `  · ${got}` : ''}`); };
const 仓库 = fileURLToPath(new URL('../../../', import.meta.url)), 分 = 6e4, 时 = 36e5, 日 = 864e5;
const 样例 = JSON.parse(readFileSync(`${仓库}看板/测试/样例快照.json`, 'utf8'));
const 拍到 = process.argv.includes('--拍') ? process.argv[process.argv.indexOf('--拍') + 1] : null;
const 图 = (色) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="5" fill="${色}"/></svg>`)}`;
const 家 = (编号, 用, 还有, 改) => ({ 编号, 名: 编号[0].toUpperCase() + 编号.slice(1), 图标: 图('red'), 单色: false,
  用, 止: Date.now() + 还有, 天数: 7, 更新: Date.now() - 分, 五时: null, ...改 });
const 平常 = () => [家('claude', 76, 25.5 * 时, { 五时: { 用: 31, 止: Date.now() + 时 } }), 家('antigravity', 18, 20.5 * 时), 家('grok', 58, 101 * 时, { 单色: true }),
  家('codex', 22, 12.4 * 日, { 天数: 30, 图标: null })];

const { chromium } = createRequire(`${仓库}原型/办公楼/测试/pw/package.json`)('playwright-core');
const 夹 = mkdtempSync(`${tmpdir()}/用量-`), 文件 = `${夹}/快照.json`;
const 写 = (额度, 改 = {}) => writeFileSync(文件, JSON.stringify({ ...样例, 额度, ...改 }));
写(平常());
const 服务 = spawn('python3', ['看板/服务.py', '--样例', 文件, '--端口', '0', '--资料', 夹, '--跟着外壳'], { cwd: 仓库, stdio: ['pipe', 'pipe', 'inherit'] });
const { 端口 } = JSON.parse(await new Promise((好) => 服务.stdout.once('data', 好)));
const b = await chromium.launch({ channel: 'chrome' }), 错 = [];
try {
  for (const [w, h, 几列, 一行] of [[1440, 900, 4, 10], [960, 640, 2, 20], [390, 844, 1, 20]]) {
    const 一开始 = 平常(), 没变 = 一开始.slice(1);
    写(一开始);
    const p = await b.newPage({ viewport: { width: w, height: h } });
    p.on('pageerror', (e) => 错.push(e.message));
    p.on('response', (r) => { if (r.status() >= 400) 错.push(`${r.status()} ${decodeURI(r.url())}`); });
    await p.goto(`http://127.0.0.1:${端口}/`);
    const f = p.frameLocator('[data-block="AI 用量"] iframe'), 等 = (选, 话) => f.locator(选, 话 ? { hasText: 话 } : {}).first().waitFor({ timeout: 30000 });
    await 等('.four > li:nth-child(4)');
    const 看 = () => p.evaluate(() => {
      const 框 = document.querySelector('[data-block="AI 用量"] iframe'), d = 框.contentDocument, r = (e) => e.getBoundingClientRect();
      const 碰 = (a, c) => a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1, 压 = [];
      const 字 = [...d.querySelectorAll('h2, h3, .top p, .key li, .off, .big, .small, .five, .logo, .grid')].filter((e) => r(e).width && r(e).height);
      字.forEach((a, i) => 字.slice(i + 1).forEach((c) => { if (碰(r(a), r(c))) 压.push(`${a.className || a.textContent}×${c.className || c.textContent}`); }));
      for (const li of d.querySelectorAll('.four > li')) {
        for (const e of li.querySelectorAll('*')) if (r(e).right > r(li).right - 19 || r(e).left < r(li).left + 19) 压.push(`出格 ${e.className || e.tagName}`);
      }
      const 家们 = [...d.querySelectorAll('.four > li')], 头 = r(家们[0]), 块 = [...家们[0].querySelectorAll('.grid i')].map(r);
      return {
        压, 横: d.documentElement.scrollWidth - 框.clientWidth, 高差: Math.abs(r(框).height - d.documentElement.scrollHeight),
        几列: 家们.filter((li) => Math.abs(r(li).top - 头.top) < 1).length, 一行: 块.filter((x) => Math.abs(x.top - 块[0].top) < 1).length,
        边: [...new Set(家们.flatMap((li) => [...li.querySelectorAll('.grid i')].flatMap((e) => [r(e).width, r(e).height])))].join(),
        标: [...d.querySelectorAll('.logo')].map((l) => {
          const 图 = l.querySelector('img');
          return 图 ? (图.naturalWidth ? '图' : '裂') : l.querySelector('i') ? '墨' : l.textContent;
        }).join(),
        数: 家们.map((li) => ['used', 'over', 'today', 'later'].map((t) => li.querySelectorAll(`[data-t="${t}"]`).length).join('/')).join(' '),
        态: 家们.map((li) => li.dataset.s).join(),
        牌: [...d.querySelectorAll('.five')].map((x) => `${x.textContent}·${x.dataset.s}`).join(), 总: d.querySelector('.sum').textContent,
      };
    });
    const 拍 = async (名) => { if (拍到) await p.locator('[data-block="AI 用量"]').screenshot({ path: `${拍到}/用量-${名}-${w}.png` }); };
    await p.waitForTimeout(1100);          // 方块弹完
    let 样 = await 看();
    check(!样.压.length && 样.横 <= 0 && 样.高差 < 1, `${w}：互不压、不出格、不横滚，框正好和内容一样高`, [...样.压, 样.横, 样.高差].join('；'));
    check(样.几列 === 几列 && 样.一行 === 一行, `${w}：一排 ${几列} 家，一行 ${一行} 个方块`, `${样.几列}、${样.一行}`);
    check(/^\d+$/.test(样.边), `${w}：方块个个一样大，边长是整像素`, 样.边);
    check(样.标 === '图,图,墨,C', `${w}：每家用自己的图标，单色的上墨色，没有图标的写头一个字`, 样.标);
    check(样.数 === '76/0/10/14 18/0/82/0 43/15/0/42 22/0/38/40', `${w}：用掉、用超、今天还能用、留给后面，一个方块 1%`, 样.数);
    check(样.总 === 'Grok 用快了；Antigravity 快清零，先用它' && 样.牌 === '5 小时 31%·ok', `${w}：顶上一句话说清该当心谁、先用谁`, `${样.总} | ${样.牌}`);
    await 拍('平常');
    await f.locator('.four > li').nth(1).evaluate((li) => { li.记号 = true; });
    写([家('claude', 77, 25.5 * 时, { 五时: { 用: 100, 止: Date.now() + 40.5 * 分 } }), ...没变]);
    await 等('.big', '这 5 小时用完了');
    样 = await 看();
    const 恢复 = await f.locator('.small', { hasText: '40 分钟后恢复' }).count();
    check(样.态.startsWith('wait') && 样.牌 === '5 小时 100%·out' && 恢复 === 1, `${w}：5 小时额度用完了说几时恢复，不说今天还能用`, `${样.态} | ${样.牌}`);
    check(await f.locator('.four > li').nth(1).evaluate((li) => li.记号 === true), `${w}：没变的那家不重画，图标不闪`);
    写([家('claude', 100, 50 * 时), 家('antigravity', 40, -分), { 编号: 'grok', 名: 'Grok', 单色: true, 图标: 图('red'), 读不到: 'CodexBar 里没有它的数' },
      家('codex', 22, 12.4 * 日, { 天数: 30, 更新: Date.now() - 130 * 分, 图标: null })]);
    await 等('.big', '读不到');
    样 = await 看();
    const 没数的 = 样.数.split(' ').slice(1, 3).join();
    check(样.态 === 'out,none,none,ok' && 没数的 === '0/0/0/100,0/0/0/100' && !样.压.length, `${w}：用完了、刚重置、读不到，各照各的说，没有数的不画`, `${样.态} | ${样.数} ${样.压}`);
    check(await f.locator('.small', { hasText: '约 2 小时前的数' }).count() === 1, `${w}：数旧了写明是多久前的`);
    await 拍('少见');
    写(平常(), { 连上: false });
    await 等('.off:not([hidden])', '连不上问答台，下面是断开前的');
    写([]);
    await 等('.off:not([hidden])', '问答台里没有哪家的额度');
    check(!(await f.locator('.four').isVisible()) && !(await f.locator('.key').isVisible()), `${w}：一家都没有时只说一句`);
    写(null);
    await 等('.off:not([hidden])', '还没读到额度');
    check(true, `${w}：连不上、还没读到，都照实说`);
    await p.close();
  }
  check(!错.length, '全程没有报错', 错.join('；'));
} finally { await b.close(); 服务.stdin.end(); rmSync(夹, { recursive: true, force: true }); }
const 坏 = res.filter((x) => !x).length;
console.log(坏 ? `\n${坏} 条没通过` : `\n全部 ${res.length} 条通过`);
process.exit(坏 ? 1 : 0);

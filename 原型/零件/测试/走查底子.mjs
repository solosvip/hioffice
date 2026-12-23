// 走查「我的办公室」里的一块：起一个样例模式的看板服务，开浏览器翻到那一块，按几种窗口大小各看一遍（要先装浏览器控制工具，见 README）。
// 走查(号, 头一份, 一遍, 开页)：几种窗口同时走，各开各的看板服务和浏览器，互不影响。号 见 我的办公室/五块.js；头一份、写(改) 都是「盖在样例快照上的几项」；
//   一遍({ w, h, p, f, 写, 等, 指, 量, 拍, check }) 每种窗口叫一次；开页(浏览器, 大小) → 网页，要拨钟、要权限的自己开，平常不用给
//   等(选, 话)        等那一块里出现它
//   指(选, 牌)        把鼠标放到它上面，等「牌」冒出来；还在滑时会指空，没冒出来就照它现在的位置再指
//   量(选, 牌, 离边)  等动画走完、框跟上里面的高了再量 → { 压：叠在一起的和跑出卡片的, 横：横着多出几像素, 切：框比内容矮几像素, 总：顶上那句 }；
//                     牌是要管「里面的别跑出去」的那些卡片，离卡片边不到 离边（平常 8）就算跑出去；给了 离边，不在「选」里的也管
// 停稳(p) 等翻完、里面几块也不动了再量；写死歇几百毫秒，慢的电脑上不够
// await 记错(p) → 一串话，打开网页前先叫：脚本报错、没拿到的文件、空着或坏了的图，一层层框里的都往里记
// 跑完打「全部 N 条通过」并退出，有一条没过退出码是 1。命令行带 --拍 <夹> 就把图存进去。
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { 开浏览器 } from '../../办公楼/测试/开浏览器.mjs';

const 仓库 = fileURLToPath(new URL('../../../', import.meta.url));
export const 样例 = JSON.parse(readFileSync(`${仓库}看板/测试/样例快照.json`, 'utf8'));
const 拍到 = process.argv.includes('--拍') ? process.argv[process.argv.indexOf('--拍') + 1] : null;
const 窗口们 = [[1951, 1308], [1440, 900], [960, 640], [390, 844]]; // 头一个是用户平时开的那么大

// 每一块在「我的办公室」里的框，从外往里一层层写：动态是极简版左边那条长河，铺在会场那一框里；另外三块站在右边的玻璃上。
// 框在(p, 号) 是那个框自己；里面(p, 号) 进到那一块里去找东西
export const 场框 = '#scene iframe', 河框 = 'iframe[title="每个项目走到哪了"]';
const 几层 = (号) => (号 === '动态' ? [场框, 河框] : [`#page-${号} iframe`]);
export const 框在 = (p, 号) => { const 层 = 几层(号); return 层.slice(0, -1).reduce((f, 选) => f.frameLocator(选), p).locator(层.at(-1)); };
export const 里面 = (p, 号) => 几层(号).reduce((f, 选) => f.frameLocator(选), p);

export const 停稳 = (p) => p.waitForFunction(() => new Promise((好) => {
  const 在动 = (d) => d.getAnimations().some((a) => a.playState === 'running' && a.effect.getComputedTiming().endTime < Infinity); // 一直转的不算
  const 看 = (静) => { // 连着六帧都没动才算：里面那块长高了，隔一两帧外面才跟着动
    if (静 === 6) { 好(true); return; }
    const 连里面 = (d) => (d ? [d, ...[...d.querySelectorAll('iframe')].flatMap((框) => 连里面(框.contentDocument))] : []);
    requestAnimationFrame(() => 看(连里面(document).some(在动) ? 0 : 静 + 1));
  };
  看(0);
}), null, { timeout: 30000 });

export async function 记错(p) {
  const 错 = [];
  p.on('pageerror', (e) => 错.push(e.message));
  p.on('response', (r) => { if (r.status() >= 400) 错.push(`${r.status()} ${decodeURI(r.url())}`); });
  p.on('console', (m) => { if (m.text().startsWith('没读到 ')) 错.push(m.text()); });
  await p.addInitScript(() => addEventListener('error', (e) => {
    if (e.target instanceof Element) console.log(`没读到 ${e.target.outerHTML.slice(0, 90)}`);
  }, true));
  return 错;
}

const 量一量 = (框, [选, 牌, 离边]) => {
  const d = 框.contentDocument, r = (e) => e.getBoundingClientRect(), 压 = [];
  const 叫 = (e) => e.className || e.textContent || e.tagName, 看得见 = (e) => r(e).width && r(e).height && getComputedStyle(e).visibility !== 'hidden';
  const 在 = [...d.querySelectorAll(选)].filter(看得见);
  const 碰 = (a, c) => a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1, 离 = 离边 ?? 8;
  在.forEach((a, i) => 在.slice(i + 1).forEach((c) => { if (!a.contains(c) && !c.contains(a) && 碰(r(a), r(c))) 压.push(`${叫(a)}×${叫(c)}`); }));
  for (const 卡 of [...d.querySelectorAll(牌)].filter((x) => r(x).width)) for (const e of 卡.querySelectorAll('*')) {
    if (r(e).width && (r(e).right > r(卡).right - 离 || r(e).left < r(卡).left + 离) && (离边 || 在.includes(e))) 压.push(`出格 ${叫(e)}`);
  }
  const 页 = d.documentElement; // 框可能被整块缩小了一点（摆.js），量它没缩时的高
  return { 压, 横: 页.scrollWidth - 框.clientWidth, 切: 页.scrollHeight - 框.offsetHeight, 总: d.querySelector('.sum')?.textContent.replaceAll('\u00a0', ' ') };
};

// 起样例看板服务、开浏览器 → { b, 网址, 写(改), check, 断开(), 收拾(), 结账() }
//   断开() 停掉看板服务，网页会以为和看板断了；收拾() 关浏览器、停服务、删临时夹，放 finally 里；结账() 打总数并退出
export async function 开场(头一份, 记 = []) {
  const check = (ok, what, got = '') => { 记.push(!!ok); console.log(`${ok ? '✓' : '✗'} ${what}${got ? `  · ${got}` : ''}`); };
  const 夹 = mkdtempSync(`${tmpdir()}/走查-`), 文件 = `${夹}/快照.json`, 写 = (改) => writeFileSync(文件, JSON.stringify({ ...样例, ...改 }));
  写(头一份);
  const 服务 = spawn('python3', ['看板/服务.py', '--样例', 文件, '--端口', '0', '--资料', 夹, '--跟着外壳'], { cwd: 仓库, stdio: ['pipe', 'pipe', 'inherit'] });
  const { 端口 } = JSON.parse(await new Promise((好) => 服务.stdout.once('data', 好)));
  const b = await 开浏览器(), 断开 = () => 服务.stdin.end();
  return { b, 网址: `http://127.0.0.1:${端口}/`, 写, check, 断开,
    收拾: async () => { await b.close(); 断开(); rmSync(夹, { recursive: true, force: true }); },
    结账: () => 结账(记) };
}

export async function 走查(号, 头一份, 一遍, 开页 = (b, viewport) => b.newPage({ viewport })) {
  const 记 = [];
  const 果 = await Promise.allSettled(窗口们.map(async ([w, h]) => {
    const { b, 网址, 写, check, 收拾 } = await 开场(头一份, 记);
    try {
      const p = await 开页(b, { width: w, height: h }), 错 = await 记错(p);
      await p.goto(`${网址}#${encodeURIComponent(号)}`); // 带着 # 打开，直接就是那一页
      const f = 里面(p, 号);
      await 一遍({ w, h, p, f, 写, check,
        等: (选, 话) => f.locator(选, 话 ? { hasText: 话 } : {}).first().waitFor({ timeout: 30000 }),
        指: async (选, 牌) => {
          for (let 回 = 1; ; 回++) {
            await f.locator(选).first().hover({ force: true });
            try { await f.locator(牌).first().waitFor({ timeout: 1500 }); return; } catch (e) { if (回 === 20) throw e; }
            await p.mouse.move(0, 0); // 先挪开：鼠标不动，网页不会重新认它指着谁
          }
        },
        量: async (选, 牌, 离边) => {
          const 框 = 框在(p, 号), 到 = Date.now() + 5000; // 里面刚长高，框隔一两帧才跟上。到时候还没跟上，就照没跟上量
          await 停稳(p);
          while (Date.now() < 到 && !(await 框.evaluate((x) => x.contentDocument.documentElement.scrollHeight - x.offsetHeight < 1))) await p.waitForTimeout(50);
          return 框.evaluate(量一量, [选, 牌, 离边]);
        },
        拍: async (名) => { if (拍到) await p.screenshot({ path: `${拍到}/${号}-${名}-${w}.png` }); } });
      check(!错.length, `${w}：全程没有报错`, 错.join('；'));
    } catch (e) {
      check(false, `${w}：走到一半断了`, e.message);
    } finally { await 收拾(); }
  }));
  for (const x of 果) if (x.status === 'rejected') { 记.push(false); console.log(`✗ 没开起来  · ${x.reason}`); }
  结账(记);
}

function 结账(记) {
  const 坏 = 记.filter((x) => !x).length;
  console.log(坏 ? `\n${坏} 条没通过` : `\n全部 ${记.length} 条通过`);
  process.exit(坏 ? 1 : 0);
}

// 「我的办公室」里标准和极简换来换去用的几样：会、河 是早会和长河那两层；台上(式子) 在早会里算一句，m 是它那边给测试看的东西；
//   等到(选, 几) 等到正好有几个，到时候还不是，就照实还回来现在几个；到极简()、到标准() 等新的画好、旧的收走；
//   标签们() 看得见的是哪几张；翻在() 右边翻到哪一页；左边() 左边现在铺着什么
export function 两版(p) {
  const 会 = p.frameLocator(场框), 河 = 里面(p, '动态'), 模 = p.locator('#mode');
  const 等到 = async (选, 几, 多久 = 15000) => {
    const 到 = Date.now() + 多久;
    while (await 选.count() !== 几 && Date.now() < 到) await p.waitForTimeout(50);
    return 选.count();
  };
  const 换好 = async (新的) => { await 新的.waitFor({ timeout: 30000 }); await 等到(会.locator('.look-layer'), 1); };
  return {
    会, 河, 等到,
    台上: (式子) => p.locator(场框).evaluate((框, 式子) => new Function('m', `return ${式子}`)(框.contentWindow.__m), 式子),
    拨: (版) => 模.locator(`button[data-mode="${版}"]`).click(),
    在哪版: () => 模.getAttribute('data-on'),
    翻在: () => p.evaluate(() => window.__办公室.现),
    标签们: () => p.locator('#tabs .tab').evaluateAll((们) => (
      们.filter((x) => getComputedStyle(x).visibility === 'visible').map((x) => x.id.slice(4)).join())),
    到极简: () => 换好(河.locator('.lane').first()),
    到标准: () => 换好(会.locator('#people canvas')),
    左边: async () => `画布 ${await 会.locator('#people canvas').count()}，长河 ${await 会.locator(河框).count()}，层 ${await 会.locator('.look-layer').count()}`,
  };
}

// 走查「我的办公室」的底子（要先装浏览器控制工具，见 README）。一份走查只开一个浏览器，拆成几段同时走（办公楼/测试/分段.mjs）；
// 每段自己起一台样例模式的看板服务、自己开一间，走完就关，段和段互不相干。两种走法：
//   await 走几段({ 段名: 做, 另一段: [参, 做] }, 平常的参)    一段一件事，做 = async (场) => {…}
//   await 走查(号, 头一份, 一遍, 平常的参)                    「我的办公室」里的一块，四种窗口大小各走一遍；号 见 我的办公室/五块.js
//     一遍 是一个 做，或者好几段 { 段名: 做 }，每段都走四种大小
// 参（都可以不写）：头一份 盖在样例快照上的几项；大小 [宽, 高]；井号 带着 # 打开；版 当上回拨到了这一版；间 给 newContext 的（要权限、减少动态）；
//   先(p) 打开网页之前叫（拨钟、换掉一个文件、数请求），它还回来的几样也放进场里；许错 这段本来就要网页报错，自己看 场.错（不写就在最后查「全程没有报错」）；同时 几段一起走
// 场：p 网页；w、h 窗口多大；check(对不对, 查的是什么, 量到的数)；说(…) 只写进日志；错 报过的错；网址；写(改) 换一份快照；断开() 停掉看板服务；
//   还有 两版(p) 给的那几样。走查(…) 的场另有这一块用的：
//   f                 那一块自己，在里面找东西
//   等(选, 话)        等那一块里出现它
//   指(选, 牌)        把鼠标放到它上面，等「牌」冒出来；还在滑时会指空，没冒出来就照它现在的位置再指
//   量(选, 牌, 离边)  等停稳、框跟上里面的高了再量 → { 压：叠在一起的和跑出卡片的, 横：横着多出几像素, 切：框比内容矮几像素, 总：顶上那句 }；
//                     牌是要管「里面的别跑出去」的那些卡片，离卡片边不到 离边（平常 8）就算跑出去；给了 离边，不在「选」里的也管
//   拍(名)            命令行带 --拍 <夹> 才存图
// 停稳(p) 等翻完、里面几块也不动了再量；写死歇几百毫秒，慢的电脑上不够。到头(p) 也是等停稳，只是走着的动画一下拨到底：看停下来的样子用它
// await 记错(p) → 一串话，打开网页前先叫：脚本报错、没拿到的文件、空着或坏了的图，一层层框里的都往里记
// 开场(头一份) 是一条线走到底的老走法，还有 跟总控说.mjs 在用
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { 开浏览器 } from '../../办公楼/测试/开浏览器.mjs';
import { 分段走 } from '../../办公楼/测试/分段.mjs';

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

export const 停稳 = (p, 拨到底 = false) => p.waitForFunction((拨到底) => new Promise((好) => {
  const 在动 = (d) => d.getAnimations().filter((a) => a.playState === 'running' && a.effect.getComputedTiming().endTime < Infinity); // 一直转的不算
  const 连里面 = (d) => (d ? [d, ...[...d.querySelectorAll('iframe')].flatMap((框) => 连里面(框.contentDocument))] : []);
  const 看 = (静) => { // 连着六帧都没动才算：里面那块长高了，隔一两帧外面才跟着动
    if (静 === 6) { 好(true); return; }
    requestAnimationFrame(() => {
      const 动 = 连里面(document).flatMap(在动);
      if (拨到底) for (const a of 动) a.finish();
      看(动.length ? 0 : 静 + 1);
    });
  };
  看(0);
}), 拨到底, { timeout: 30000 });
export const 到头 = (p) => 停稳(p, true);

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

// 起一台样例模式的看板服务 → { 网址, 写(改), 断开(), 收() }。样例文件一写，它 0.02 秒内就看见（平时 0.2 秒看一眼）
async function 起服务(头一份) {
  const 夹 = mkdtempSync(`${tmpdir()}/走查-`), 文件 = `${夹}/快照.json`, 写 = (改) => writeFileSync(文件, JSON.stringify({ ...样例, ...改 }));
  写(头一份);
  const 服务 = spawn('python3', ['看板/服务.py', '--样例', 文件, '--端口', '0', '--资料', 夹, '--跟着外壳', '--测试间隔', '0.02'],
    { cwd: 仓库, stdio: ['pipe', 'pipe', 'inherit'] });
  const { 端口 } = JSON.parse(await new Promise((好) => 服务.stdout.once('data', 好))), 断开 = () => 服务.stdin.end();
  return { 网址: `http://127.0.0.1:${端口}/`, 写, 断开, 收: () => { 断开(); rmSync(夹, { recursive: true, force: true, maxRetries: 3 }); } };
}

// 没有显卡的机器上，会场每画一帧，玻璃底下那片模糊都要处理器重算一遍，几段一起走就全堵在这上面。走查只看位置和字，不看模糊，关掉
const 不磨砂 = () => {
  const 样 = new CSSStyleSheet();
  样.replaceSync('*, ::before, ::after { backdrop-filter: none !important; }');
  document.adoptedStyleSheets = [样];
};

async function 走一段(b, { 收, ...服务 }, { 大小: [w, h] = [1440, 900], 井号, 版, 间, 先, 许错 }, 做, t) {
  const 起 = performance.now(), 秒 = () => ((performance.now() - 起) / 1000).toFixed(1), 查完 = [];
  const 房 = await b.newContext({ viewport: { width: w, height: h }, ...间 });
  try {
    const p = await 房.newPage(), 错 = await 记错(p), check = (...x) => { 查完.push(秒()); return t.check(...x); };
    if (process.platform === 'linux') await p.addInitScript(不磨砂);
    if (版) await p.addInitScript((版) => { try { localStorage['hioffice.版'] ??= 版; } catch { /* 空白页没有它 */ } }, 版);
    const 多给 = await 先?.(p);
    await p.goto(服务.网址 + (井号 ? `#${encodeURIComponent(井号)}` : ''));
    const 开好 = 秒();
    await 做({ ...t, check, ...服务, ...两版(p), ...多给, p, w, h, 错 });
    if (!许错) check(!错.length, '全程没有报错', 错.join('；'));
    t.说(`（第 ${开好} 秒打开；各条查完在第 ${[...new Set(查完)].join('、')} 秒）`);
  } finally { await 房.close(); 收(); }
}

export async function 走几段(段们, { 同时, ...平常 } = {}) {
  const 排 = Object.entries(段们).map(([名, 段]) => { const [参, 做] = Array.isArray(段) ? 段 : [{}, 段]; return { 名, 参: { ...平常, ...参 }, 做 }; });
  const [b, ...台们] = await Promise.all([开浏览器(), ...排.map(({ 参 }) => 起服务(参.头一份 ?? {}))]); // 浏览器起来要一阵子，服务趁这时一起起
  await 分段走(Object.fromEntries(排.map(({ 名, 参, 做 }, i) => [名, (t) => 走一段(b, 台们[i], 参, 做, t)])), { 同时 });
}

const 这一块 = (p, 号, w) => {
  const f = 里面(p, 号), 框 = 框在(p, 号);
  return { f,
    等: (选, 话) => f.locator(选, 话 ? { hasText: 话 } : {}).first().waitFor({ timeout: 30000 }),
    指: async (选, 牌) => {
      for (let 回 = 1; ; 回++) {
        await f.locator(选).first().hover({ force: true });
        try { await f.locator(牌).first().waitFor({ timeout: 1500 }); return; } catch (e) { if (回 === 20) throw e; }
        await p.mouse.move(0, 0); // 先挪开：鼠标不动，网页不会重新认它指着谁
      }
    },
    量: async (选, 牌, 离边) => {
      const 到 = Date.now() + 5000; // 里面刚长高，框隔一两帧才跟上。到时候还没跟上，就照没跟上量
      await 到头(p);
      while (Date.now() < 到 && !(await 框.evaluate((x) => x.contentDocument.documentElement.scrollHeight - x.offsetHeight < 1))) await p.waitForTimeout(50);
      return 框.evaluate(量一量, [选, 牌, 离边]);
    },
    拍: async (名) => { if (拍到) await p.screenshot({ path: `${拍到}/${号}-${名}-${w}.png` }); } };
};

export async function 走查(号, 头一份, 一遍, 参) {
  const 段们 = {};
  for (const [名, 做] of Object.entries(typeof 一遍 === 'function' ? { '': 一遍 } : 一遍)) for (const [w, h] of 窗口们) {
    段们[`${名}${w} 宽`] = [{ 大小: [w, h] }, async (场) => {
      await 做({ ...场, ...这一块(场.p, 号, w) });
      场.check(!场.错.length, `${w}：全程没有报错`, 场.错.join('；'));
    }];
  }
  await 走几段(段们, { 头一份, 井号: 号, 许错: true, ...参 });
}

// 老走法：起服务、开浏览器 → { b, 网址, 写(改), check, 断开(), 收拾(), 结账() }。收拾() 关浏览器、停服务、删临时夹，放 finally 里；结账() 打总数并退出
export async function 开场(头一份, 记 = []) {
  const check = (ok, what, got = '') => { 记.push(!!ok); console.log(`${ok ? '✓' : '✗'} ${what}${got ? `  · ${got}` : ''}`); };
  const [b, { 收, ...服务 }] = await Promise.all([开浏览器(), 起服务(头一份)]);
  const 结账 = () => {
    const 坏 = 记.filter((x) => !x).length;
    console.log(坏 ? `\n${坏} 条没通过` : `\n全部 ${记.length} 条通过`);
    process.exit(坏 ? 1 : 0);
  };
  return { b, ...服务, check, 收拾: async () => { await b.close(); 收(); }, 结账 };
}

// 「我的办公室」里标准和极简换来换去用的几样：会、河 是早会和长河那两层；台上(式子) 在早会里算一句，m 是它那边给测试看的东西；
//   等到(选, 几) 等到正好有几个，到时候还不是，就照实还回来现在几个；到极简()、到标准() 等新的画好、旧的收走；
//   标签们() 看得见的是哪几张；翻在() 右边翻到哪一页；左边() 左边现在铺着什么；镜头停了() 会场的镜头滑到位、连着十帧没动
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
    镜头停了: () => p.locator(场框).evaluate((框) => new Promise((好) => {
      const 窗 = 框.contentWindow, 位 = () => 窗.__m.meeting.stage.camera.position.toArray();
      const 看 = (上, 静) => 窗.requestAnimationFrame(() => {
        const 这 = 位();
        if (静 === 10) 好(); else 看(这, 这.every((x, i) => Math.abs(x - 上[i]) < 5e-4) ? 静 + 1 : 0);
      });
      看(位(), 0);
    })),
    左边: async () => `画布 ${await 会.locator('#people canvas').count()}，长河 ${await 会.locator(河框).count()}，层 ${await 会.locator('.look-layer').count()}`,
  };
}

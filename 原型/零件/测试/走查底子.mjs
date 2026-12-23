// 走查「我的办公室」右边的一块：起一个样例模式的看板服务，开浏览器翻到那一块，按几种窗口大小各看一遍（要先装浏览器控制工具，见 README）。
// 走查(号, 头一份, 一遍, 开页)：号 见 我的办公室/五块.js；头一份、写(改) 都是「盖在样例快照上的几项」；
//   一遍({ w, h, p, f, 写, 等, 量, 拍, check }) 每种窗口叫一次；开页(浏览器, 大小) → 网页，要拨钟、要权限的自己开，平常不用给
//   等(选, 话)        等那一块里出现它
//   量(选, 牌, 离边)  { 压：叠在一起的和跑出卡片的, 横：横着多出几像素, 切：框比内容矮几像素, 总：顶上那句 }；
//                     牌是要管「里面的别跑出去」的那些卡片，离卡片边不到 离边（平常 8）就算跑出去；给了 离边，不在「选」里的也管
// 跑完打「全部 N 条通过」并退出，有一条没过退出码是 1。命令行带 --拍 <夹> 就把图存进去。
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const 仓库 = fileURLToPath(new URL('../../../', import.meta.url));
export const 样例 = JSON.parse(readFileSync(`${仓库}看板/测试/样例快照.json`, 'utf8'));
const 拍到 = process.argv.includes('--拍') ? process.argv[process.argv.indexOf('--拍') + 1] : null;
const 窗口们 = [[1951, 1308], [1440, 900], [960, 640], [390, 844]]; // 头一个是用户平时开的那么大

// 每一块在「我的办公室」里的框；里面(p, 号) 进到那一块里去找东西
export const 框在 = (号) => `#page-${号} iframe`;
export const 里面 = (p, 号) => p.frameLocator(框在(号));

const 量一量 = ([框选, 选, 牌, 离边]) => {
  const 框 = document.querySelector(框选), d = 框.contentDocument, r = (e) => e.getBoundingClientRect(), 压 = [];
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
export async function 开场(头一份) {
  const res = [], check = (ok, what, got = '') => { res.push(ok); console.log(`${ok ? '✓' : '✗'} ${what}${got ? `  · ${got}` : ''}`); };
  const { chromium } = createRequire(`${仓库}原型/办公楼/测试/pw/package.json`)('playwright-core');
  const 夹 = mkdtempSync(`${tmpdir()}/走查-`), 文件 = `${夹}/快照.json`, 写 = (改) => writeFileSync(文件, JSON.stringify({ ...样例, ...改 }));
  写(头一份);
  const 服务 = spawn('python3', ['看板/服务.py', '--样例', 文件, '--端口', '0', '--资料', 夹, '--跟着外壳'], { cwd: 仓库, stdio: ['pipe', 'pipe', 'inherit'] });
  const { 端口 } = JSON.parse(await new Promise((好) => 服务.stdout.once('data', 好)));
  const b = await chromium.launch({ channel: 'chrome' }), 断开 = () => 服务.stdin.end();
  return { b, 网址: `http://127.0.0.1:${端口}/`, 写, check, 断开,
    收拾: async () => { await b.close(); 断开(); rmSync(夹, { recursive: true, force: true }); },
    结账: () => {
      const 坏 = res.filter((x) => !x).length;
      console.log(坏 ? `\n${坏} 条没通过` : `\n全部 ${res.length} 条通过`);
      process.exit(坏 ? 1 : 0);
    } };
}

export async function 走查(号, 头一份, 一遍, 开页 = (b, viewport) => b.newPage({ viewport })) {
  const { b, 网址, 写, check, 收拾, 结账 } = await 开场(头一份), 错 = [];
  try {
    for (const [w, h] of 窗口们) {
      写(头一份);
      const p = await 开页(b, { width: w, height: h });
      p.on('pageerror', (e) => 错.push(e.message));
      p.on('response', (r) => { if (r.status() >= 400) 错.push(`${r.status()} ${decodeURI(r.url())}`); });
      await p.goto(`${网址}#${encodeURIComponent(号)}`); // 带着 # 打开，直接就是那一页
      const f = 里面(p, 号);
      await 一遍({ w, h, p, f, 写, check,
        等: (选, 话) => f.locator(选, 话 ? { hasText: 话 } : {}).first().waitFor({ timeout: 30000 }),
        量: (选, 牌, 离边) => p.evaluate(量一量, [框在(号), 选, 牌, 离边]),
        拍: async (名) => { if (拍到) await p.screenshot({ path: `${拍到}/${号}-${名}-${w}.png` }); } });
      await p.close();
    }
    check(!错.length, '全程没有报错', 错.join('；'));
  } finally { await 收拾(); }
  结账();
}

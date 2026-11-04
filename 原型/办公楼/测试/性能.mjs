// 量原型有多费电脑：用本机显卡在后台打开办公楼（视网膜屏 2 倍像素），量 10 秒里
//   各进程占多少 CPU（100% = 一个核占满）、每秒画几帧、每帧要画几次、多少个三角面。
// 用法：node 性能.mjs [秒数]       改性能前后各跑一次对比
// 合格线（不过就退出码 1）：每帧画图不超过 400 次、每秒不超过 31 帧、像素比不超过 1.5、没有报错。CPU 只打印不判，因为跟机器有关。
// 注意：后台打开没有系统合成窗口这一步，真实使用时 WindowServer 还会再占一些。
import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');

const SECONDS = Number(process.argv[2] || 10);
const PAGE = 'http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/office.html';
const browser = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 2 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(PAGE);
await page.waitForTimeout(4000);

const cdp = await browser.newBrowserCDPSession();
const cpu = async () => {
  const { processInfo } = await cdp.send('SystemInfo.getProcessInfo');
  const by = {};
  for (const p of processInfo) by[p.type] = (by[p.type] || 0) + p.cpuTime;
  return by;
};
const before = await cpu();
await page.evaluate(() => window.__office.fps?.());
const frames = await page.evaluate((ms) => new Promise((r) => {
  let n = 0; const t0 = performance.now();
  const f = () => { n++; if (performance.now() - t0 < ms) requestAnimationFrame(f); else r(n); };
  requestAnimationFrame(f);
}), SECONDS * 1000);
const after = await cpu();
const scene = await page.evaluate(() => {
  const { renderer } = window.__office;
  return { 每帧画几次: renderer.info.render.calls, 每帧三角面: renderer.info.render.triangles, 画面像素比: renderer.getPixelRatio(), 实际每秒帧数: window.__office.fps?.() };
});
const pct = Object.fromEntries(Object.keys(after).map((k) => [k, Math.round(((after[k] - (before[k] || 0)) / SECONDS) * 100) + '%']));
console.log({ 显卡: await page.evaluate(() => { const gl = window.__office.renderer.getContext(); const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'; }) });
console.log({ CPU: pct, 浏览器刷新次数每秒: Math.round(frames / SECONDS), ...scene }, 'errors', errors);
const checks = [
  ['每帧画图不超过 400 次', scene.每帧画几次 <= 400],
  ['每秒不超过 31 帧', scene.实际每秒帧数 <= 31],
  ['像素比不超过 1.5', scene.画面像素比 <= 1.5],
  ['没有报错', errors.length === 0],
];
for (const [n, ok] of checks) console.log(`${ok ? '通过' : '失败'}  ${n}`);
await browser.close();
process.exit(checks.every((c) => c[1]) ? 0 : 1);

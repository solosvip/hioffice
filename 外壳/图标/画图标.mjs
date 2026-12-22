// 把 画图标.html 截成透明底的 1024 图：node 外壳/图标/画图标.mjs。
// 写到 外壳/图标/图标.png（进 git，打包时直接用，不用每次重画）。
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const { chromium } = createRequire(join(root, '原型/办公楼/测试/pw/package.json'))('playwright-core');
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' };
const server = createServer(async (q, r) => {
  const path = normalize(join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)));
  const body = path.startsWith(root) && await readFile(path).catch(() => null);
  if (!body) { r.writeHead(404).end(); return; }
  r.writeHead(200, { 'Content-Type': TYPE[extname(path)] ?? 'application/octet-stream' }).end(body);
}).listen(0, '127.0.0.1');
await new Promise((ok) => server.once('listening', ok));
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] });
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 1024 } });
  page.on('pageerror', (e) => { console.error(e.message); process.exitCode = 1; });
  page.on('console', (m) => { if (m.type() === 'error') console.error(m.text()); });
  await page.goto(`http://127.0.0.1:${server.address().port}/外壳/图标/画图标.html`);
  await page.waitForFunction(() => document.title === '画好了', null, { timeout: 12000 });
  await page.locator('#icon').screenshot({ path: join(root, '外壳/图标/图标.png'), omitBackground: true });
} finally {
  await browser.close();
  server.close();
}

// 量一帧的工作量：画了多少次、多少三角形、贴图和材质有几种
import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, '');
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto('http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/office.html');
await p.waitForTimeout(5000);
console.log(await p.evaluate(() => {
  const r = window.__office.renderer, i = r.info;
  let meshes = 0, lights = 0; window.__office.scene.traverse((o) => { if (o.isMesh) meshes++; if (o.isLight) lights++; });
  return { 每帧画几次: i.render.calls, 三角形: i.render.triangles, 网格: meshes, 灯: lights, 材质程序: i.programs.length, 贴图: i.memory.textures, 像素倍数: r.getPixelRatio() };
}));
await b.close();

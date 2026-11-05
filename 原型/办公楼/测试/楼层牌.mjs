// 楼层号发光字：白天字面乳白、不发光；夜里发光；楼层号跟着看板数据走（改成别的楼层号会重画）；顺带拍白天、夜里的近景
import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await browser.newPage({ viewport: { width: 1200, height: 800 } });
const errors = []; p.on('pageerror', (e) => errors.push(String(e)));
await p.goto('http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/office.html'); await p.waitForTimeout(3000);
await p.evaluate(() => { window.__office.crew.demo = false; document.getElementById('hud')?.setAttribute('hidden', ''); });
const look = () => p.evaluate(() => {
  const o = window.__office;
  o.controls.minDistance = 0.5; o.controls.minPolarAngle = 0; o.controls.maxPolarAngle = Math.PI; o.controls.minAzimuthAngle = -Infinity; o.controls.maxAzimuthAngle = Infinity;
  o.controls.target.set(7.4, -0.3, 5.2); o.camera.position.set(6.2, 1.2, 9.8); o.camera.setViewOffset(innerWidth, innerHeight, 0, 0, innerWidth, innerHeight); o.camera.updateProjectionMatrix(); o.controls.update();
});
// 找到发光字的两块材质（字面、光晕）看亮度
const glow = () => p.evaluate(() => {
  const out = [];
  window.__office.floor.traverse((o) => { if (o.material?.userData?.night) out.push(+o.material.emissiveIntensity.toFixed(2)); });
  return out;
});
const setTime = (min) => p.evaluate((min) => {
  document.querySelector('#segLight button[data-v="scrub"]').click();
  const r = document.getElementById('lightTime'); r.value = min; r.dispatchEvent(new Event('input', { bubbles: true }));
}, min);
// 光晕板比楼板宽，伸出楼板的那截底下是网页背景：在那里取像素，比较有光晕板和没有光晕板
// 白天光晕不亮，两次应该一模一样（以前会盖成一块黑）；夜里可以加光，但透明度不能变
const haloEdge = () => p.evaluate(async () => {
  const THREE = await import('three');
  const { X1, FLOOR } = await import('./office/layout.js');
  const O = window.__office, r = O.renderer, gl = r.getContext();
  O.goView('all', true); O.controls.update();
  const rings = [];
  O.scene.traverse((o) => { if (o.material?.userData?.night && !o.material.map) rings.push(o); });
  const pts = [];
  for (const ring of rings) {
    const b = new THREE.Box3().setFromObject(ring), top = ring.parent.localToWorld(new THREE.Vector3(0, -FLOOR.slab, 0)).y;
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) {
      const x = b.min.x + ((b.max.x - b.min.x) * i) / 4, y = b.min.y + ((b.max.y - b.min.y) * j) / 4;
      if (x > X1 + 0.3 || y < top - 0.1) pts.push(new THREE.Vector3(x, y, b.max.z)); // 楼板外面
    }
  }
  const buf = new THREE.Vector2(); r.getDrawingBufferSize(buf);
  const px = new Uint8Array(4);
  const read = () => pts.map((v) => {
    const s = v.clone().project(O.camera);
    gl.readPixels(Math.round(((s.x + 1) / 2) * buf.x), Math.round(((s.y + 1) / 2) * buf.y), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return [...px];
  });
  r.render(O.scene, O.camera); const on = read();
  rings.forEach((o) => { o.visible = false; }); r.render(O.scene, O.camera); const off = read();
  rings.forEach((o) => { o.visible = true; });
  let rgb = 0, alpha = 0;
  on.forEach((a, k) => { for (let c = 0; c < 3; c++) rgb = Math.max(rgb, Math.abs(a[c] - off[k][c])); alpha = Math.max(alpha, Math.abs(a[3] - off[k][3])); });
  return { 字牌: rings.length, 点: pts.length, 颜色最多差: rgb, 透明度最多差: alpha };
});
const results = [];
await setTime(12 * 60); await p.waitForTimeout(600);
const dayEdge = await haloEdge();
results.push(['白天两层楼板外面没有光晕板的黑块', dayEdge.字牌 === 2 && dayEdge.点 > 0 && dayEdge.颜色最多差 <= 2 && dayEdge.透明度最多差 <= 2, JSON.stringify(dayEdge)]);
const day = await glow();
results.push(['白天发光字不亮', day.length === 2 && day.every((v) => v < 0.05), JSON.stringify(day)]);
await look(); await p.waitForTimeout(700); await p.screenshot({ path: `${S}/截图/楼层牌-白天.png` });
await setTime(22 * 60); await p.waitForTimeout(600);
const night = await glow();
results.push(['夜里发光字亮', night.length === 2 && night.every((v) => v > 0.5), JSON.stringify(night)]);
const nightEdge = await haloEdge();
results.push(['夜里光晕只加光、不把楼板外面盖住', nightEdge.透明度最多差 <= 2, JSON.stringify(nightEdge)]);
await look(); await p.waitForTimeout(700); await p.screenshot({ path: `${S}/截图/楼层牌-夜里.png` });
// 楼层号跟着数据：换成 8F，贴图重画
const label = await p.evaluate(async () => {
  const { setFloorLabel } = await import('./office/floor-sign.js');
  let tex = null;
  window.__office.floor.traverse((o) => { if (o.material?.userData?.night && o.material.map) tex = o.material.map; });
  const before = tex.version;
  setFloorLabel('8F');
  return { 重画了: tex.version > before };
});
results.push(['楼层号换了会重画', label.重画了, JSON.stringify(label)]);
results.push(['没有报错', errors.length === 0, errors.join(' | ')]);
for (const [n, ok, v] of results) console.log(`${ok ? '通过' : '失败'}  ${n}  ${v}`);
await browser.close();
process.exit(results.every((r) => r[1]) ? 0 : 1);

// 不渲染、快进模拟小人走位，统计：两个小人贴太近的次数、从椅背穿过的次数、卡住的人
import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await browser.newPage({ viewport: { width: 800, height: 500 } });
p.on('pageerror', (e) => console.log('[pageerror]', e.message));
await p.goto('http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/office.html', { timeout: 90000 });
await p.waitForTimeout(2500);
if (process.env.IDLE) await p.evaluate(() => { window.__IDLE = 1; });
const seed = Number(process.env.SEED || 1);
const r = await p.evaluate(async (seed) => {
  let x = seed; Math.random = () => ((x = (x * 16807) % 2147483647) / 2147483647);
  const { SEATS } = await import('./office/layout.js');
  const O = window.__office, crew = O.crew, ctx = { camera: O.camera, pointerRay: null };
  O.renderer.setAnimationLoop(null);
  const backs = SEATS.map((s) => ({ x: s.x - Math.sin(s.ry) * 0.27, z: s.z - Math.cos(s.ry) * 0.27 }));
  const R = (x0, x1, z0, z1) => ({ x0, x1, z0, z1 });
  const lounge = { backs: [R(3.75, 6.25, 1.69, 1.89), R(3.75, 3.91, 1.69, 2.61), R(6.09, 6.25, 1.69, 2.61), R(2.97, 3.14, 3.14, 3.96), R(2.97, 3.73, 3.14, 3.28), R(2.97, 3.73, 3.82, 3.96), R(6.86, 7.03, 3.14, 3.96), R(6.27, 7.03, 3.14, 3.28), R(6.27, 7.03, 3.82, 3.96)],
    bodies: [R(3.75, 6.25, 1.69, 2.61), R(2.97, 3.73, 3.14, 3.96), R(6.27, 7.03, 3.14, 3.96)] };
  const inR = (q, r, pad) => q.x > r.x0 - pad && q.x < r.x1 + pad && q.z > r.z0 - pad && q.z < r.z1 + pad;
  const dt = 1 / 60, out = { visits: {}, loungeBackHits: 0, loungeWalkInto: 0, tableHit: 0, close: 0, closeEvents: [], backHits: 0, maxStuck: 0, reports: 0, steps: 0 };
  const plan = { 1500: 2, 2400: 6, 4200: 3, 5200: 6, 8000: 1, 9000: 6 };
  const pairClose = new Set();
  if (window.__IDLE) { crew.demo = false; for (const k in plan) delete plan[k]; }
  for (let i = 0; i < 14000; i++) {
    if (window.__IDLE && i % 1200 === 0) for (const m of crew.members) crew.setStatus(m, (i / 1200) % 2 ? 'working' : 'idle');
    if (plan[i]) document.querySelector(`#segCount [data-v="${plan[i]}"]`).click();
    crew.update(dt, O.camera);
    for (const f of crew.figures) f.update(dt, ctx);
    const ms = crew.members.filter((m) => !m.inLift);
    for (let a = 0; a < ms.length; a++) for (let b = a + 1; b < ms.length; b++) {
      const A = ms[a].f.root.position, B = ms[b].f.root.position;
      const d = Math.hypot(A.x - B.x, A.z - B.z);
      const key = ms[a].name + '|' + ms[b].name;
      if (d < 0.42) { out.close++; if (!pairClose.has(key)) { pairClose.add(key); out.closeEvents.push(`${i}: ${key} d=${d.toFixed(2)} at ${A.x.toFixed(1)},${A.z.toFixed(1)} ${ms[a].leg?.type ?? '-'}/${ms[b].leg?.type ?? '-'}`); } }
      else if (d > 0.6) pairClose.delete(key);
    }
    for (const m of ms) {
      if ((m.stuck ?? 0) > 3.9 && !m._logged) { m._logged = 1; const q = m.f.root.position, o = m.blockedBy?.f.root.position; out.closeEvents.push(`STUCK ${i}: ${m.name} at ${q.x.toFixed(2)},${q.z.toFixed(2)} by ${m.blockedBy?.name} at ${o?.x.toFixed(2)},${o?.z.toFixed(2)} legs=${m.blockedBy?.leg?.type} place=${JSON.stringify(m.blockedBy?.place)}`); }
      if ((m.stuck ?? 0) < 1) m._logged = 0;
      out.maxStuck = Math.max(out.maxStuck, m.stuck ?? 0);
      if (m.f.jump && m.f.hopper.position.y > 0.02) for (const k of backs) if (Math.hypot(m.f.root.position.x - k.x, m.f.root.position.z - k.z) < 0.15) out.backHits++;
    }
    for (const m of ms) {
      const q = m.f.root.position;
      if (m.f.jump && m.f.hopper.position.y > 0.02 && lounge.backs.some((r) => inR(q, r, 0.03))) { out.loungeBackHits++; }
      if (m.leg?.type === 'walk' && !m.f.jump) {
        if (lounge.bodies.some((r) => inR(q, r, 0.1))) out.loungeWalkInto++;
        if (Math.hypot(q.x - 5, q.z - 3.55) < 0.52 + 0.12) out.tableHit++;
      }
    }
    for (const m of ms) if (m.place?.spot && !m._at) { m._at = 1; out.visits[m.place.spot] = (out.visits[m.place.spot] ?? 0) + 1; } else if (!m.place?.spot) m._at = 0;
    if (crew.reportBusy) out.reports++;
  }
  out.final = crew.members.map((m) => `${m.name}:${m.status}:${JSON.stringify(m.place)}:seat${m.seat}`);
  return out;
}, seed);
console.log(JSON.stringify(r, null, 1));
await browser.close();

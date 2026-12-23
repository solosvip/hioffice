// 进度（围坐看进度）的摆位检查：铺满格子里，7 组围一圈（台上有人、没人）、5～6 组围一圈、1～4 组排一排，会场又窄又高时，名字牌、人、头顶的牌子、线名在屏幕上有没有压到一起，有没有谁被会场左右两边切掉；一排时组长上台的路上碰不碰组员。
// 只查铺满格子（用户 11-06：M 只按铺满来做）。先开预览（README），在仓库根目录运行：node 原型/零件/测试/进度摆位.mjs
// 截图存到 原型/办公楼/测试/截图/（不进 git）
import { createRequire } from 'node:module';
const T = decodeURIComponent(new URL('../../办公楼/测试/', import.meta.url).pathname).replace(/\/$/, '');
const { chromium } = createRequire(`${T}/pw/package.json`)('playwright-core');
const PAGE = 'http://127.0.0.1:8794/%E9%9B%B6%E4%BB%B6/%E8%BF%9B%E5%BA%A6/M/index.html?embed&bare';
// 用本机的 Chrome 和显卡画：软件模拟显卡太慢，小人入场的动画几秒内走不完
const browser = await chromium.launch({ channel: 'chrome' });
let bad = 0;
const MODES = [['7 组·台上有人', 7], ['7 组·台上没人', 7, true], ...[1, 2, 3, 4].map((n) => [`${n} 组排一排`, n]), ['5 组围一圈', 5], ['6 组围一圈', 6],
  // 嵌在「我的办公室」里、右边翻开一页时，会场又窄又高（2026-12-23：名字牌、头顶的牌子互相压）
  ...[[536, 1250], [536, 900], [686, 1308]].map((窄) => [`窄会场 ${窄.join('×')}`, 7, true, 窄]), ['窄会场 536×900·台上有人', 7, false, [536, 900]],
  // 站在最右边的几组都没有组员、左边的有：以前取景只看人的正中，最右边那位会被切掉半个（2026-12-23 真数据里碰到的）
  ...[[1118, 1308], [874, 1250], [536, 900]].map((窄) => [`右边没有组员 ${窄.join('×')}`, 7, true, 窄, true])];
const 离边 = 12; // 人、脚下的圈、名字牌离会场左右两边至少这么多像素
for (const [mode, n, empty, 窄, 右边没人] of MODES) {
  const p = await browser.newPage({ viewport: { width: 1500, height: 窄 ? 1310 : 860 }, deviceScaleFactor: 2 });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  let f = p;
  if (窄) { // 只有嵌着时才收得起侧栏（shell.js）
    await p.setContent(`<body style="margin:0"><iframe src="${PAGE}&side=0" style="border:0;width:${窄[0]}px;height:${窄[1]}px"></iframe>`);
    f = await (await p.$('iframe')).contentFrame();
  } else await p.goto(PAGE, { timeout: 90000 });
  await f.waitForFunction(() => window.__m, null, { timeout: 60000 });
  await f.evaluate(() => { let id = setTimeout(() => {}, 0); while (id--) { clearTimeout(id); clearInterval(id); } }); // 停掉演示的进展，画面定住
  if (n !== 7) await f.evaluate((n) => window.__m.model.setWorking(n), n);
  if (右边没人) await f.evaluate(() => {
    const { meeting } = window.__m;
    for (const s of meeting.seats) if (s.pos.x > 0.1) s.g.people = s.g.people.filter((p) => p.lead);
    meeting.syncRoster();
  });
  // 台上有人：点开一组（先挑在等你的，和以前开会时第一个上台的一样）；台上没人就不点
  if (!empty) await f.evaluate(() => { const { model, open } = window.__m; open((model.groups.find((g) => g.need) ?? model.groups[0]).id); });
  await p.waitForTimeout(3500);
  // 等所有小人走到位（地上的位置连着半秒没变；原地蹦不算），再开始量。
  // 判断要写成同步的：waitForFunction 不等 async 函数，会把它返回的 Promise 直接当成「已满足」
  await f.evaluate(() => { window.__still = null; });
  await f.waitForFunction(() => {
    const 人们 = window.__m.meeting.seats.flatMap((s) => [s.boss, ...s.members]), 上 = window.__still, 此刻 = performance.now();
    const 在哪 = 人们.map((x) => `${x.root.position.x.toFixed(3)},${x.root.position.z.toFixed(3)}`).join();
    if (上?.在哪 !== 在哪) window.__still = { 在哪, t: 此刻 };
    return 上?.在哪 === 在哪 && 此刻 - 上.t > 500;
  }, null, { timeout: 60000, polling: 100 });
  const r = await f.evaluate(async () => {
    const THREE = await import('three');
    const { meeting } = window.__m, { camera, renderer } = meeting.stage;
    const cr = renderer.domElement.parentElement.getBoundingClientRect(); // 量会场，不量画布：会场变大小时画布先放大、过一会儿才收回
    const toS = (v) => { const q = v.clone().project(camera); return { x: cr.left + (q.x + 1) / 2 * cr.width, y: cr.top + (1 - q.y) / 2 * cr.height }; };
    const rectOf = (pts) => { const s = pts.map(toS); return { l: Math.min(...s.map((a) => a.x)), r: Math.max(...s.map((a) => a.x)), t: Math.min(...s.map((a) => a.y)), b: Math.max(...s.map((a) => a.y)) }; };
    // 人按真实的网格顶点算（包围盒太松）
    const figRect = (f) => { const c = [], v = new THREE.Vector3(); f.root.updateMatrixWorld(true);
      f.root.traverse((o) => { if (!o.isMesh || !o.visible || o.material?.transparent) return; const a = o.geometry.attributes.position; for (let i = 0; i < a.count; i += 3) c.push(v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld).clone()); });
      return rectOf(c); };
    const dom = (el) => { const q = el.getBoundingClientRect(); return { l: q.left, r: q.right, t: q.top, b: q.bottom }; };
    const lns = [...document.querySelectorAll('#people .ln')].map((e) => ({ name: e.firstChild.textContent, ...dom(e) }));
    const seats = meeting.seats.map((s) => {
      const ring = rectOf(Array.from({ length: 48 }, (_, i) => new THREE.Vector3(s.pos.x + Math.cos(i / 48 * 6.283) * 0.46, 0, s.pos.z + Math.sin(i / 48 * 6.283) * 0.46)));
      return { id: s.g.floor, ring, tag: dom(s.el), boss: figRect(s.boss), cx: toS(s.pos).x, home: meeting.speaker !== s.g.id, badge: s.boss.badgeEl.hidden ? null : dom(s.boss.badgeEl), members: s.members.map(figRect) };
    });
    // 一排时组长上台、下台走直线：这一路上（组长越走越大）离每个组员都要比两人身子半宽加起来远
    const L = meeting.layout, walks = [];
    if (L.kind === 'row' && L.seats.size > 1) {
      const halfOf = (f) => { let m = 0; const v = new THREE.Vector3(); f.root.updateMatrixWorld(true);
        f.root.traverse((o) => { if (!o.isMesh || !o.visible || o.material?.transparent) return; const a = o.geometry.attributes.position; for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld); m = Math.max(m, Math.hypot(v.x - f.root.position.x, v.z - f.root.position.z)); } });
        return m / (f.root.scale.x || 1); }; // 大小为 1 时身子的半宽
      const sizeAt = (x, z) => { const k = Math.min(1, Math.max(0, 1 - Math.hypot(x - L.stage.x, z - L.stage.z) / L.reach)); return 0.6 + 0.45 * k * k * (3 - 2 * k); };
      const on = meeting.seats;
      for (const s of on) {
        const bh = halfOf(s.boss);
        let worst = null;
        for (let i = 0; i <= 60; i++) {
          const x = s.pos.x + (L.stage.x - s.pos.x) * i / 60, z = s.pos.z + (L.stage.z - s.pos.z) * i / 60, need = bh * sizeAt(x, z) * 1.16;
          for (const t of on) t.members.forEach((m, j) => { const gap = Math.hypot(m.home.x - x, m.home.z - z) - need - halfOf(m) * m.root.scale.x; if (!worst || gap < worst.gap) worst = { gap, who: `${t.g.floor} 组员${j}` }; });
        }
        walks.push({ id: s.g.floor, ...worst });
      }
    }
    // 马蹄形：每块圆牌离台边多远（屏幕上，从台边到圆牌中心）
    const { ZONE_IN, WIDE, onGround } = await import('./摆法.js'), { wide = WIDE, deep = 1 } = meeting.layout; // 马蹄形左右收窄、前后拉长了，角度和台边都按那个椭圆算
    const reach = meeting.layout.kind !== 'arc' ? [] : meeting.badges().map((b) => {
      const phi = Math.atan2(b.at.x / wide, -b.at.z / deep), e = toS(onGround(new THREE.Vector3(), phi, ZONE_IN, wide, deep)), c = toS(b.at);
      return { name: b.name, len: Math.hypot(c.x - e.x, c.y - e.y) };
    });
    return { seats, lns, walks, reach, 会场: { l: cr.left, r: cr.right } };
  });
  // 两块重叠超过 1 像素才算
  const ov = (a, b) => { const x = Math.min(a.r, b.r) - Math.max(a.l, b.l), y = Math.min(a.b, b.b) - Math.max(a.t, b.t); return x >= 1 && y >= 1 ? `${Math.round(x)}x${Math.round(y)}` : null; };
  const { seats: rs, lns, walks, reach, 会场 } = r, issues = [];
  // 马蹄形里几块圆牌看起来离台边一样远（用户 11-07：台后那块贴着台边，和两边的不协调）；
  // 台后空地窄、往外放会碰名字牌时可以近一点，但离名字牌得在 16px 以内（说明是让名字牌，不是贴台边）
  if (reach.length > 1) {
    const most = Math.max(...reach.map((x) => x.len));
    for (const x of reach) {
      const l = lns.find((e) => e.name === x.name), near = l && Math.min(...rs.map((s) => { const cx = (l.l + l.r) / 2, cy = (l.t + l.b) / 2; return Math.hypot(Math.max(s.tag.l - cx, 0, cx - s.tag.r), Math.max(s.tag.t - cy, 0, cy - s.tag.b)) - (l.r - l.l) / 2; }));
      if (x.len < most * 0.85 && !(near < 16)) issues.push(`圆牌「${x.name}」离台边 ${Math.round(x.len)}px（离名字牌 ${Math.round(near)}px），比最远的那块（${Math.round(most)}px）近得多`);
    }
  }
  // 顶上「在等你」那一叠不查：它压住人、圆牌都没关系（用户 11-07：提醒是这页的主角，人和舞台是配角）
  for (const w of walks) if (w.gap < 0) issues.push(`${w.id} 组长上台的路上碰到 ${w.who}（差 ${(-w.gap).toFixed(2)}）`);
  for (const a of rs) for (const c of rs) if (a.id < c.id && ov(a.tag, c.tag)) issues.push(`名字牌 ${a.id}/${c.id} 重叠 ${ov(a.tag, c.tag)}`);
  // 圆牌在人底下（人走过挡住它），台上的人挡住台后那块的一角是正常的（用户 11-07）；坐着的人和名字牌不许压
  // 圆牌是圆的：按圆量（方框的四个角是空的，斜角挨着名字牌不算压）
  const ovRound = (l, x) => { const cx = (l.l + l.r) / 2, cy = (l.t + l.b) / 2, rr = (l.r - l.l) / 2, dx = Math.max(x.l - cx, 0, cx - x.r), dy = Math.max(x.t - cy, 0, cy - x.b), d = rr - Math.hypot(dx, dy); return d > 1 ? `${Math.round(d)}px` : ''; };
  for (const l of lns) for (const s of rs) for (const x of [s.tag, ...(s.home ? [s.boss] : []), ...s.members]) if (ovRound(l, x)) issues.push(`圆牌「${l.name}」和 ${s.id} ${x === s.tag ? '名字牌' : '人'}叠在一起 ${ovRound(l, x)}`);
  // 量整个人、整个圈投到屏幕上的框，不是量正中（半像素是眨眼、呼吸）
  for (const s of rs) for (const [谁, x] of [['名字牌', s.tag], ['圈', s.ring], ['组长', s.boss], ...s.members.map((m, i) => [`组员${i}`, m])]) {
    const 近 = Math.min(x.l - 会场.l, 会场.r - x.r);
    if (近 < 离边 - 0.5) issues.push(`${s.id} ${谁}离会场边只有 ${Math.round(近)}px`);
  }
  for (const s of rs) {
    const tc = (s.tag.l + s.tag.r) / 2;
    const 靠边 = Math.min(s.tag.l - 会场.l, 会场.r - s.tag.r) < 离边 + 2; // 站在最边上、名字又比圈宽：往里挪一点，不出画面
    const 让 = 窄?.[0] < 700 ? 8 : 2; // 会场窄、挨着别组头顶的牌子时，名字牌往边上让一点点（名字牌让位.js），不能更多
    if (s.home && !靠边 && Math.abs(tc - s.cx) > 让) issues.push(`${s.id} 名字牌没在组长正下方，偏 ${Math.round(tc - s.cx)}px`);
    if (s.home && s.tag.t < s.ring.b) issues.push(`${s.id} 名字牌压到地上的圈 ${Math.round(s.ring.b - s.tag.t)}px`);
    if (s.badge && s.boss.t - s.badge.b < 3) issues.push(`${s.id}「!」离头顶不到 3px（${Math.round(s.boss.t - s.badge.b)}px）`);
    if (s.badge) s.members.forEach((m, i) => { if (ov(s.badge, m)) issues.push(`${s.id} 头顶的牌子压住组员${i} ${ov(s.badge, m)}`); });
    s.members.forEach((m, i) => {
      // 组员之间：站在另一个后面被挡住一小块是正常的；挡住超过小的那个的 15% 才算挤
      s.members.forEach((n, j) => { if (j <= i || !ov(m, n)) return; const x = Math.min(m.r, n.r) - Math.max(m.l, n.l), y = Math.min(m.b, n.b) - Math.max(m.t, n.t), small = Math.min((m.r - m.l) * (m.b - m.t), (n.r - n.l) * (n.b - n.t)); if (x * y > 0.15 * small) issues.push(`${s.id} 组员${i}/${j} 挤 ${Math.round((100 * x * y) / small)}%`); });
      for (const t of rs) { if (ov(m, t.tag)) issues.push(`${s.id} 组员${i} 压 ${t.id} 名字牌 ${ov(m, t.tag)}`); if (t !== s && ov(m, t.boss)) issues.push(`${s.id} 组员${i} 碰 ${t.id} 组长 ${ov(m, t.boss)}`); }
    });
    for (const t of rs) if (t !== s && ov(s.boss, t.tag)) issues.push(`${s.id} 组长压 ${t.id} 名字牌 ${ov(s.boss, t.tag)}`);
    if (s.badge) for (const t of rs) if (t !== s && (ov(s.badge, t.tag) || ov(s.badge, t.boss))) issues.push(`${s.id} 头顶的牌子压 ${t.id} ${ov(s.badge, t.tag) ? '名字牌' : '组长'}`);
  }
  if (errs.length) issues.push(`页面报错：${errs.join('；')}`);
  bad += issues.length;
  console.log(issues.length ? `✗ ${mode}\n  ${issues.join('\n  ')}` : `✓ ${mode}：名字牌、人、头顶的牌子、线名都不重叠`);
  await p.screenshot({ path: `${T}/截图/进度摆位-${mode}.png` });
  await p.close();
}
await browser.close();
console.log(bad ? `━━ 有 ${bad} 处重叠` : '━━ 全部通过');
process.exit(bad ? 1 : 0);

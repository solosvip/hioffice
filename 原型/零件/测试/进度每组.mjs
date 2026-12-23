// 进度（围坐看进度）每组的进度和牌子（用户 11-07）：组长头上和楼层一样四种牌子都挂（台上的不挂）、名字牌写「做完几项/一共几项」、
// 脚下的进度环亮的那段等于这组做到几成；每个分类一块圆牌（名字最多 4 个字），圆心在分区中线上，人蹦、换人上台都不动，外圈和侧栏卡片的环同色同算法（做完实心绿、正在做的淡绿）；台上空着时光圈照样闪。
// 先开预览（README），在仓库根目录运行：node 原型/零件/测试/进度每组.mjs
import { createRequire } from 'node:module';
const T = decodeURIComponent(new URL('../../办公楼/测试/', import.meta.url).pathname).replace(/\/$/, '');
const { chromium } = createRequire(`${T}/pw/package.json`)('playwright-core');
const PAGE = 'http://127.0.0.1:8794/%E9%9B%B6%E4%BB%B6/%E8%BF%9B%E5%BA%A6/M/index.html?embed&bare';
const browser = await chromium.launch({ channel: 'chrome' });
const p = await browser.newPage({ viewport: { width: 1500, height: 860 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(PAGE, { timeout: 90000 });
await p.waitForFunction(() => window.__m, null, { timeout: 60000 });
await p.evaluate(() => { let id = setTimeout(() => {}, 0); while (id--) { clearTimeout(id); clearInterval(id); } }); // 停掉演示的进展，画面定住
await p.evaluate(() => { const { model, open } = window.__m; open((model.groups.find((g) => g.need) ?? model.groups[0]).id); }); // 点开一组：他上台
await p.waitForTimeout(4000); // 等进度环慢慢填到位
const r = await p.evaluate(async () => {
  const { stateOf, counts, progress, lineStats, current, LINES } = await import('./model.js');
  const { WIDE } = await import('./摆法.js'); // 马蹄形左右收窄了，算角度先把 x 还原
  const box = () => [...document.querySelectorAll('#people .ln')].filter((e) => e.offsetParent).map((e) => { const q = e.getBoundingClientRect(); return [q.left, q.top]; });
  const { meeting, model } = window.__m;
  const WANT = { moving: 'working', need: 'waiting', stuck: 'idle', done: 'done' };
  return {
    seats: meeting.seats.map((s) => {
      const { done, total } = counts(s.g);
      return {
        id: s.g.floor, onStage: meeting.speaker === s.g.id, shown: !s.boss.badgeEl.hidden && s.boss.badge.visible,
        status: s.boss.badgeEl.dataset.status, want: WANT[stateOf(s.g)], tag: s.el.textContent, count: `${done}/${total}`,
        lit: s.ring.front.geometry.parameters.thetaLength / (Math.PI * 2), p: progress(s.g),
      };
    }),
    floor: [...document.querySelectorAll('#people .ln')].filter((e) => e.offsetParent).map((e) => e.firstChild.textContent),
    noTop: !document.querySelector('.sum'),
    board: { mode: document.querySelector('.side').dataset.mode, name: document.querySelector('.side .pb-head h2')?.firstChild?.textContent ?? '', want: model.byId(meeting.speaker)?.name ?? '' },
    names: LINES.map((l) => l.name),
    mid: meeting.layout.kind !== 'arc' ? [] : meeting.layout.lines.map((x) => { const a = Math.atan2(x.labelAt.x / WIDE, -x.labelAt.z); return Math.abs(a - (x.a0 + x.a1) / 2); }),
    rings: meeting.badges().map((b) => { const st = lineStats(model.groups, LINES.find((l) => l.name === b.name).id); const doing = st.groups.filter((g) => current(g)).length; return { want: st.total ? st.done / st.total : 0, got: b.shown[0], wantP: st.total ? (st.done + doing) / st.total : 0, gotP: b.shown[1] }; }),
    // 圆牌画在 3D 里：在扇形之后画、在每个人后面（人挡得住它），屏幕上正好在它地上的位置
    layer: (() => { const { scene, camera } = meeting.stage, cam = camera.position, sprites = scene.children.filter((o) => o.isSprite), zones = scene.children.filter((o) => o.renderOrder === -2);
      const people = meeting.seats.flatMap((s) => [s.boss, ...s.members]).map((f) => f.root.position.distanceTo(cam) + 2);
      const scr = (v) => { const q = v.clone().project(camera); return [q.x, q.y]; };
      return { n: sprites.length, zones: zones.length, order: sprites.every((sp) => sp.renderOrder > -2 && sp.renderOrder < 0), behind: sprites.every((sp) => sp.position.distanceTo(cam) > Math.max(...people)),
        // 外圈刚起头那一点（做完的那段）取一个像素，应该是侧栏环的绿
        green: sprites.map((sp) => { const c = sp.material.map.image, d = c.getContext('2d').getImageData(Math.round(c.width / 2 + 0.35 * c.width * Math.sin(0.08)), Math.round(c.height / 2 - 0.35 * c.width * Math.cos(0.08)), 1, 1).data;
          const w = getComputedStyle(document.documentElement).getPropertyValue('--st-working').trim(), want = [1, 3, 5].map((i) => parseInt(w.slice(i, i + 2), 16));
          return Math.max(...want.map((v, i) => Math.abs(v - d[i]))); }),
        onSpot: meeting.badges().every((b) => sprites.some((sp) => { const [x1, y1] = scr(sp.position), [x2, y2] = scr(b.at); return Math.hypot(x1 - x2, y1 - y2) < 1e-4; })) }; })(),
    still: await (async () => { const a = box(); meeting.seats.forEach((s) => meeting.cheer(s.g.id)); meeting.setSpeaker(meeting.seats.at(-1).g.id); await new Promise((r) => setTimeout(r, 350)); const b = box();
      return a.length && a.every((p, i) => Math.hypot(p[0] - b[i][0], p[1] - b[i][1]) < 0.5); })(),
    pulse: await (async () => { meeting.setSpeaker(null); const halo = meeting.stage.scene.children.find((o) => o.geometry?.parameters?.innerRadius === 0.77); let m = 0;
      for (let i = 0; i < 12; i++) { await new Promise((r) => setTimeout(r, 120)); m = Math.max(m, halo.material.opacity); } return m; })(),
  };
});
const checks = [];
const ok = (name, pass, info = '') => checks.push([name, pass, info]);
const off = r.seats.filter((s) => !s.onStage), on = r.seats.filter((s) => s.onStage);
ok('不在台上的组长都挂牌子', off.length > 0 && off.every((s) => s.shown), off.filter((s) => !s.shown).map((s) => s.id).join('、'));
ok('牌子和这组的状态对得上（在动…、等你!、停了zz、做完了✓）', off.every((s) => s.status === s.want), off.map((s) => `${s.id} ${s.status}`).join('，'));
ok('状态不止一种（四种牌子不是只剩一种）', new Set(off.map((s) => s.status)).size >= 2, [...new Set(off.map((s) => s.status))].join('、'));
ok('台上的人不挂牌子', on.every((s) => !s.shown), on.map((s) => s.id).join('、') || '台上没人');
ok('名字牌写着「做完几项/一共几项」', r.seats.every((s) => s.tag.endsWith(s.count)), r.seats.map((s) => s.tag).join('，'));
ok('脚下进度环亮的那段 = 这组做到几成', r.seats.every((s) => Math.abs(s.lit - s.p) < 0.02), r.seats.map((s) => `${s.id} ${Math.round(s.lit * 100)}/${Math.round(s.p * 100)}`).join('，'));
ok('地上的分类名不写几成', r.floor.length > 0 && r.floor.every((t) => !/%/.test(t)), r.floor.join('、'));
ok('顶上那条去掉了（和侧栏、圆牌重复）', r.noTop);
ok('台上那组的项目看板开在侧栏里', on.length === 1 && r.board.mode === 'group' && r.board.name === r.board.want, `${r.board.mode} ${r.board.name}`);
ok('分类名都不超过 4 个字', r.names.every((n) => [...n].length <= 4), r.names.join('、'));
ok('圆牌圆心在分区中线上', r.mid.length > 0 && r.mid.every((d) => d < 1e-6), r.mid.map((d) => d.toFixed(4)).join('，'));
ok('圆牌外圈和侧栏的环一样算：实心 = 做完的项、淡色 = 再加上每组正在做的那一项', r.rings.length > 0 && r.rings.every((x) => Math.abs(x.got - x.want) < 0.01 && Math.abs(x.gotP - x.wantP) < 0.01), r.rings.map((x) => `${Math.round(x.got * 100)}/${Math.round(x.want * 100)}`).join('，'));
ok('圆牌画在 3D 里：先画扇形、再画圆牌，圆牌在所有人后面（人走过时挡住它）', r.layer.n === r.rings.length && r.layer.zones > 0 && r.layer.order && r.layer.behind, `圆牌 ${r.layer.n} 块，扇形 ${r.layer.zones} 块`);
ok('圆牌在屏幕上正好落在它地上那一点', r.layer.onSpot);
ok('圆牌外圈做完的那段是侧栏环的绿', r.layer.green.length > 0 && r.layer.green.every((d) => d <= 6), `和 --st-working 差 ${r.layer.green.join('、')}`);
ok('人蹦、换人上台时圆牌一动不动', r.still);
ok('台上空着时光圈照样一圈圈闪', r.pulse > 0.05, `最亮 ${r.pulse.toFixed(2)}`);
// 鼠标指着圆牌：冒出分类名和精确的几成（挑离发言台最远的那块，免得指到人身上）
const spots = await p.evaluate(() => {
  const { meeting } = window.__m, { camera, renderer } = meeting.stage, st = meeting.layout.stage;
  const cr = renderer.domElement.parentElement.getBoundingClientRect(); // 量会场，不量画布（见 进度摆位.mjs）
  return meeting.badges().map((b) => { const q = b.at.clone().project(camera); return { name: b.name, x: cr.left + (q.x + 1) / 2 * cr.width, y: cr.top + (1 - q.y) / 2 * cr.height, far: b.at.distanceTo(st) }; }).sort((a, c) => c.far - a.far); });
await p.mouse.move(spots[0].x, spots[0].y); await p.waitForTimeout(200);
const tip = await p.evaluate(() => [...document.querySelectorAll('#people .ln.on .tip')].map((e) => e.textContent));
ok('鼠标指着圆牌：冒出分类名和精确的几成', tip.length === 1 && tip[0].startsWith(spots[0].name) && /\d+%/.test(tip[0]), tip.join('；'));
await p.mouse.move(5, 5); await p.waitForTimeout(100);
ok('鼠标移开：提示收起', await p.evaluate(() => !document.querySelector('#people .ln.on')));
ok('页面没有报错', !errs.length, errs.join('；'));
await browser.close();
for (const [n, pass, info] of checks) console.log(`${pass ? '✓' : '✗'} ${n}${info ? `  · ${info}` : ''}`);
const bad = checks.filter((c) => !c[1]).length;
console.log(bad ? `━━ ${bad} 条没通过` : `━━ 全部 ${checks.length} 条通过`);
process.exit(bad ? 1 : 0);

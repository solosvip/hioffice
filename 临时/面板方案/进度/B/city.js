// 积木城：每组一座积木塔，总计划一项一块，从下往上搭。做完的是实心的组色积木；正在做的那块边框发亮、
// 里面的实心部分随进度往上长，正在做这件的小人就站在它上面一起往上升；还没做的是半透明的空格子。
// 三条线各占一块地；格子宽就排成一排，方和竖排成两排。
// 对外：buildCity(stage, groups) → { towers, layout(shape), sync(g), focus(id|null), points(id?) , onHoverTower }
import { RoundedBoxGeometry } from 'three/addons/RoundedBoxGeometry.js';
import { CSS2DObject } from 'three/addons/CSS2DRenderer.js';
import { Figure } from '../../../../原型/办公楼/figure.js';
import { token } from './scene.js';
import { LINES, current, indexOfCurrent, counts, stateOf } from './model.js';
import { esc } from './shell.js';

const BW = 0.9, BH = 0.28, PITCH = 0.31, BASE = 0.08; // 积木宽、高、一层多高、地块多厚
const SP = 1.55, DG = 0.9; // 塔与塔的间距、两条线之间多空一点
const FIG = 0.3; // 小人缩到多大
const STATUS = { moving: 'working', need: 'waiting', stuck: 'idle', done: 'done' };

export function buildCity(stage, groups) {
  const { THREE, scene } = stage;
  const solidGeo = new RoundedBoxGeometry(BW, BH, BW, 2, 0.04).translate(0, BH / 2, 0); // 原点在底面，往上长
  const ghostGeo = new THREE.BoxGeometry(BW, BH, BW).translate(0, BH / 2, 0);
  const edgeGeo = new THREE.EdgesGeometry(ghostGeo);
  const ghostMat = new THREE.MeshStandardMaterial({ color: token('--white'), transparent: true, opacity: 0.28, depthWrite: false, roughness: 0.4 });
  const idle = token('--st-idle'), ink = token('--ink');

  const plots = new Map(); // 每条线一块地
  for (const l of LINES) {
    const m = new THREE.Mesh(new RoundedBoxGeometry(1, BASE, 1, 2, 0.03), new THREE.MeshStandardMaterial({ color: token('--paper-deep'), roughness: 0.9 }));
    m.position.y = BASE / 2; m.receiveShadow = true;
    scene.add(m);
    plots.set(l.id, m);
  }

  const towers = groups.map((g) => {
    const color = token(`--c-${g.color}`);
    const root = new THREE.Group();
    scene.add(root);
    stage.pickable(root, g.id);
    const blocks = g.plan.map((p, i) => {
      const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.55 });
      const solid = new THREE.Mesh(solidGeo, mat);
      solid.castShadow = solid.receiveShadow = true;
      const ghost = new THREE.Mesh(ghostGeo, ghostMat);
      const edges = new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({ color: ink, transparent: true, opacity: 0.16 }));
      const y = BASE + i * PITCH;
      for (const o of [solid, ghost, edges]) { o.position.y = y; root.add(o); }
      // 点开这座塔时，每块旁边写上是哪一项
      const tagEl = document.createElement('div'); tagEl.className = 'blk';
      const tag = new CSS2DObject(tagEl); tag.center.set(0, 0.5); tag.position.set(BW / 2 + 0.1, y + BH / 2, BW / 2);
      root.add(tag);
      return { solid, ghost, edges, mat, tag, tagEl, s: p.st === 'done' ? 1 : 0, pop: 0, st: p.st };
    });
    // 脚下的名字牌：也是按钮，键盘能点
    const labEl = document.createElement('button'); labEl.className = 'tl'; labEl.dataset.id = g.id;
    labEl.style.setProperty('--g', `var(--c-${g.color})`);
    const lab = new CSS2DObject(labEl); lab.center.set(0.5, 0); lab.position.set(0, 0, BW / 2 + 0.25);
    root.add(lab);
    // 头顶：需要你的时候冒一个气泡
    const bubEl = document.createElement('div'); bubEl.className = 'bub'; bubEl.dataset.id = g.id;
    const bub = new CSS2DObject(bubEl); bub.center.set(0.5, 1);
    root.add(bub);
    // 正在做这件的人（最多 3 个）站在正在长的那块积木上
    const figs = [];
    const t = { g, root, blocks, labEl, bubEl, bub, figs, level: 0, levelTarget: 0, color };
    makeFigs(t);
    return t;
  });

  function makeFigs(t) {
    const c = current(t.g);
    const names = c ? c.who : [t.g.people.find((p) => p.lead).name];
    for (const f of t.figs) { scene.remove(f.root); f.badgeEl.remove(); }
    t.figs = names.slice(0, 3).map((name, k, all) => {
      const p = t.g.people.find((x) => x.name === name) ?? t.g.people[0];
      const f = new Figure({ shape: p.look[0], color: token(`--c-${p.look[1]}`).getHex(), lead: p.lead, status: 'working', eyeStyle: 'pill' });
      f.body.material.emissive.copy(token(`--c-${p.look[1]}`)); f.body.material.emissiveIntensity = 0.1;
      f.scaleK = FIG * (p.lead ? 1.16 : 1);
      f.dx = all.length === 1 ? 0 : (k - (all.length - 1) / 2) * 0.3;
      f.dz = all.length === 3 && k === 1 ? -0.18 : 0.08;
      scene.add(f.root);
      return f;
    });
    t.place = true;
  }

  // —— 摆位置：rows 是几排，每排放哪几条线 ——
  const ROWS = { wide: [['dev', 'research', 'kb']], square: [['dev'], ['research', 'kb']], tall: [['dev'], ['research', 'kb']] };
  let rowsNow = null;
  function layout(shape) {
    const rows = ROWS[shape];
    rowsNow = rows;
    const maxH = BASE + Math.max(...groups.map((g) => g.plan.length)) * PITCH + 0.6;
    const RZ = rows.length === 1 ? 0 : 3.0 + maxH * 0.6;
    rows.forEach((lines, r) => {
      const z = -(rows.length - 1 - r) * RZ; // 第一排在最后面（画面最上面）
      const n = lines.reduce((s, id) => s + groups.filter((g) => g.line === id).length, 0);
      let x = -((n - 1) * SP + (lines.length - 1) * DG) / 2;
      for (const id of lines) {
        const ts = towers.filter((t) => t.g.line === id);
        const x0 = x;
        for (const t of ts) { t.root.position.set(x, 0, z); t.place = true; x += SP; }
        const plot = plots.get(id), w = (ts.length - 1) * SP + BW + 0.5;
        plot.scale.set(w, 1, BW + 0.9); plot.position.set(x0 + (ts.length - 1) * SP / 2, BASE / 2, z + 0.15);
        x += DG; // 线与线之间多空一点
      }
    });
  }

  // 取景用的点：全部塔，或者某一座（点开时，右边留出写项名的地方）
  function points(id = null) {
    const pts = [];
    for (const t of towers) {
      if (id && t.g.id !== id) continue;
      const p = t.root.position, top = BASE + t.g.plan.length * PITCH + 0.5;
      for (const [dx, dz] of [[-BW / 2 - 0.2, -BW / 2], [BW / 2 + 0.2, BW / 2 + 0.3], [-BW / 2 - 0.2, BW / 2 + 0.3], [BW / 2 + 0.2, -BW / 2]]) {
        pts.push(new THREE.Vector3(p.x + dx, 0, p.z + dz), new THREE.Vector3(p.x + dx, top, p.z + dz));
      }
      if (id) pts.push(new THREE.Vector3(p.x + BW / 2 + 2.6, top * 0.5, p.z + BW / 2), new THREE.Vector3(p.x - 1.2, 0, p.z));
    }
    return pts;
  }

  // —— 把一组的数据画到它的塔上 ——
  let focused = null;
  function sync(t) {
    const g = t.g, st = stateOf(g), c = current(g), ci = indexOfCurrent(g), { done, total } = counts(g);
    g.plan.forEach((p, i) => {
      const b = t.blocks[i];
      if (b.st !== 'done' && p.st === 'done') b.pop = 1; // 刚做完：鼓一下
      b.st = p.st;
      b.target = p.st === 'done' ? 1 : p.st === 'doing' ? Math.max(0.04, p.step / p.steps) : 0;
      b.mat.color.copy(t.color);
      if (p.st === 'doing' && st === 'stuck') b.mat.color.lerp(idle, 0.6);
      b.ghost.visible = b.edges.visible = p.st !== 'done';
      b.edges.material.color.copy(p.st === 'doing' ? t.color : ink);
      b.edges.material.opacity = p.st === 'doing' ? 0.95 : 0.16;
      b.tagEl.className = `blk ${p.st}`;
      b.tagEl.innerHTML = `${p.st === 'done' ? '✓ ' : p.st === 'doing' ? '● ' : ''}${esc(p.t)}${p.st === 'doing' ? ` <small>第 ${p.step + 1}/${p.steps} 步</small>` : ''}`;
      b.tag.visible = focused === g.id;
    });
    if (t.ci !== undefined && ci !== t.ci) t.figs.forEach((f) => f.hop({ height: 0.5 })); // 上了一层：跳上去
    t.ci = ci;
    t.levelTarget = BASE + (ci < 0 ? g.plan.length * PITCH : ci * PITCH + t.blocks[ci].target * BH);
    // 小人：换了一项、换了人就重新站上去
    const want = (c ? c.who : []).slice(0, 3).join('|');
    if (t.who !== undefined && t.who !== want && c) { t.who = want; makeFigs(t); }
    t.who = want;
    for (const [k, f] of t.figs.entries()) {
      f.setStatus(STATUS[st]);
      f.badge.visible = k === 0 && (st === 'need' || st === 'stuck');
    }
    t.labEl.dataset.state = st;
    t.labEl.setAttribute('aria-label', `${g.floor} ${g.name}，${st === 'need' ? '需要你' : st === 'stuck' ? '停了' : st === 'done' ? '做完了' : '在动'}，总计划 ${total} 项做完 ${done} 项${c ? `，正在做 ${c.t}` : ''}`);
    t.labEl.innerHTML = `<span class="tl1"><span class="fl">${g.floor}</span><b>${esc(g.name)}</b><span class="cnt">${done}/${total}</span></span>
      <span class="tl2"><span class="st ${st}">${st === 'need' ? '需要你' : st === 'stuck' ? `停了<span class="mins"> ${Math.round((Date.now() - g.lastMove) / 60000)} 分钟</span>` : st === 'done' ? '做完了' : '在动'}</span><span class="now">${esc(c ? c.t : '全部做完')}</span></span>`;
    t.bubEl.innerHTML = st === 'need' ? `<b>需要你</b><span>${esc(g.need.q)}</span>` : '';
    t.bubEl.hidden = st !== 'need';
    t.labEl.classList.toggle('on', focused === g.id);
    t.labEl.classList.toggle('dim', !!focused && focused !== g.id);
    t.bubEl.classList.toggle('dim', !!focused && focused !== g.id); // 点开一座时，别的塔的气泡先收起来
  }

  // 点开一座：别的塔先藏起来，镜头和项名只围着这一座
  function focus(id) {
    focused = id;
    for (const t of towers) { const show = !id || t.g.id === id; t.root.visible = show; t.figs.forEach((f) => { f.root.visible = show; }); }
    towers.forEach(sync);
  }

  // —— 每帧：积木往目标高度长、刚做完的鼓一下、小人跟着升 ——
  stage.onFrame((dt, time) => {
    for (const t of towers) {
      for (const b of t.blocks) {
        b.s += (b.target - b.s) * (1 - Math.exp(-3.2 * dt));
        b.solid.visible = b.s > 0.01;
        b.pop = Math.max(0, b.pop - dt * 2.2);
        const k = 1 + Math.sin(b.pop * Math.PI) * 0.12;
        b.solid.scale.set(k, Math.max(0.01, b.s) * (1 + (k - 1) * 0.5), k);
        if (b.st === 'doing') b.edges.material.opacity = 0.65 + Math.sin(time * 3) * 0.3;
      }
      t.level += (t.levelTarget - t.level) * (1 - Math.exp(-3.2 * dt));
      if (t.place) { t.level = t.levelTarget; t.place = false; }
      const p = t.root.position;
      for (const f of t.figs) {
        f.root.visible = t.root.visible;
        if (!f.placed || t.place) { f.placeAt(p.x + f.dx, p.z + f.dz, 0); f.placed = true; }
        f.home.set(p.x + f.dx, 0, p.z + f.dz);
        f.root.position.set(p.x + f.dx, t.level, p.z + f.dz);
        f.update(dt, stage.ctx);
        f.root.scale.setScalar(f.scaleK);
      }
      t.bub.position.set(0, t.level + 0.62, 0);
    }
  });

  towers.forEach(sync);
  return { towers, layout, sync: (g) => sync(towers.find((t) => t.g === g)), syncAll: () => towers.forEach(sync), focus, points, get rows() { return rowsNow; } };
}

// 早会名字牌的走查，真数据早会.mjs 的几段：组多组少、几种窗口大小下不叠、不出框、认得出是哪组的、不压别组的人。
// covered、underBar、crowded、watchTags、namesCut 整个函数交给页面去跑（f.evaluate），里面不能引用外面的东西。
import { 样例, 大小们 } from './早会底子.mjs';

// 哪块名字牌压住了别组的组长：按小人真实的轮廓量（网格顶点投到屏幕上），和摆牌子的代码各算各的。
// 回 ['相册牌压住记账本的脸', …]；部位：脸（眼睛）、头身、头顶牌子。自己组的不算。
// 贴边不算压：眼睛 1 像素以内；头身轮廓 2 像素以内（小人一呼一吸，轮廓自己就动这么多）。
export function covered() {
  const { meeting } = window.__m;
  if (!meeting.seats.length) return [];
  const camera = meeting.stage.camera, { left, top, width, height } = document.querySelector('#people').getBoundingClientRect();
  // 网格 → 每个顶点在屏幕上哪儿、一共占了哪一块：一个网格要和十几块牌子比，只算一回。一个小人两万个点，三步并成一步，不在里头问浏览器
  const 落在 = new Map(), M = new meeting.stage.THREE.Matrix4();
  const spots = (mesh) => {
    if (落在.has(mesh)) return 落在.get(mesh);
    const a = mesh.geometry.attributes.position, at = new Float64Array(a.count * 2);
    let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity;
    mesh.updateWorldMatrix(true, false);
    const m = M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(mesh.matrixWorld).elements;
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i), y = a.getY(i), z = a.getZ(i), w = m[3] * x + m[7] * y + m[11] * z + m[15];
      const px = left + (((m[0] * x + m[4] * y + m[8] * z + m[12]) / w + 1) / 2) * width;
      const py = top + ((1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w) / 2) * height;
      at[2 * i] = px; at[2 * i + 1] = py;
      if (px < l) l = px;
      if (px > r) r = px;
      if (py < t) t = py;
      if (py > b) b = py;
    }
    落在.set(mesh, { at, l, r, t, b });
    return 落在.get(mesh);
  };
  const inside = (mesh, box, edge) => { // 这个网格有没有顶点落进框里（离框边 edge 像素以内不算）
    const 占 = spots(mesh), { at } = 占, l = box.left + edge, r = box.right - edge, t = box.top + edge, b = box.bottom - edge;
    if (占.r <= l || 占.l >= r || 占.b <= t || 占.t >= b) return false; // 整块都碰不着，不用一个一个点看
    for (let i = 0; i < at.length; i += 2) if (at[i] > l && at[i] < r && at[i + 1] > t && at[i + 1] < b) return true;
    return false;
  };
  const eyes = (f) => {
    const out = [];
    for (const e of f.eyes) e.group.traverse((o) => { if (o.isMesh && o.visible && o.parent.visible) out.push(o); });
    return out;
  };
  const out = [];
  for (const tag of document.querySelectorAll('.seat')) {
    const box = tag.getBoundingClientRect();
    for (const s of meeting.seats) {
      if (s.g.id === tag.dataset.id) continue;
      const say = (part) => out.push(`${tag.dataset.id}牌压住${s.g.id}的${part}`);
      if (eyes(s.boss).some((m) => inside(m, box, 1))) say('脸');
      else if (inside(s.boss.body, box, 2)) say('头身');
      if (!s.boss.badge.visible) continue;
      const b = s.boss.badgeEl.getBoundingClientRect();
      if (Math.min(box.right, b.right) - Math.max(box.left, b.left) > 1 && Math.min(box.bottom, b.bottom) - Math.max(box.top, b.top) > 1) say('头顶牌子');
    }
  }
  return out;
}

// 谁的头或头顶的牌子被「在等你」那一叠压着：回被压着的人
export function underBar() {
  const { meeting } = window.__m;
  if (!meeting.seats.length) return [];
  const camera = meeting.stage.camera, view = document.querySelector('#people').getBoundingClientRect();
  const cards = [...document.querySelectorAll('.waits > *')].map((e) => e.getBoundingClientRect()).filter((r) => r.height > 20);
  const 压 = (l, r, t, b) => cards.some((c) => Math.min(r, c.right) - Math.max(l, c.left) > 1 && Math.min(b, c.bottom) - Math.max(t, c.top) > 1);
  const v = meeting.seats[0].pos.clone();
  return meeting.seats.flatMap((s) => [s.boss, ...s.members]).filter(({ body, badge, badgeEl }) => {
    const a = body.geometry.attributes.position, 牌 = badge.visible && badgeEl.getBoundingClientRect();
    if (牌 && 压(牌.left, 牌.right, 牌.top, 牌.bottom)) return true;
    body.updateWorldMatrix(true, false);
    for (let i = 0; i < a.count; i += 7) {
      v.fromBufferAttribute(a, i).applyMatrix4(body.matrixWorld).project(camera);
      const x = view.left + ((1 + v.x) / 2) * view.width, y = view.top + ((1 - v.y) / 2) * view.height;
      if (压(x - 1, x + 1, y - 1, y + 1)) return true;
    }
    return false;
  }).map((f) => f.person.name);
}

// 名字牌之间、和画面的边、和头顶标记有没有叠，离自己的组远不远：回 { count 几块牌子, out 哪儿不对 }
export function crowded() {
  const box = (e) => e.getBoundingClientRect(), tags = [...document.querySelectorAll('.seat')].map((e) => [e.dataset.id, box(e)]);
  const people = box(document.querySelector('#people')), stack = box(document.querySelector('.waits')), out = [];
  // 话筒在外面那一页，框铺满整窗，位置对得上。它说的话有长有短，照最宽的 272 算
  const at = box(window.top.document.querySelector('.mic')), mid = (at.left + at.right) / 2;
  const mic = { left: mid - 136, right: mid + 136, top: at.top, bottom: at.bottom };
  const cross = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
  for (const [i, [id, a]] of tags.entries()) {
    for (const [other, b] of tags.slice(i + 1)) if (cross(a, b)) out.push(`${id}×${other}`);
    if (a.left < people.left || a.right > people.right || a.bottom > people.bottom || a.top < people.top) out.push(`${id}出框`);
    if (stack.height && cross(a, stack)) out.push(`${id}压着在等你`);
    if (cross(a, mic)) out.push(`${id}钻到话筒底下`);
  }
  // 名字牌不被头顶的「!」「✓」压住；挤了往下让最多一格、往边上让不过半，不然看着像别组的名字
  const marks = [...document.querySelectorAll('.fig-badge')].filter((e) => e.offsetParent).map(box).filter((b) => b.width);
  for (const [id, a] of tags) if (marks.some((b) => cross(a, b))) out.push(`${id}被头顶标记压着`);
  const far = [...document.querySelectorAll('.seat')].filter((e) => {
    const top = parseFloat(e.style.marginTop) || 0, left = parseFloat(e.style.marginLeft) || 0;
    return top > 34 || Math.abs(left) > e.offsetWidth / 2 + 1;
  }).map((e) => `${e.dataset.id}离自己的组太远`);
  return { count: tags.length, out: [...out, ...far] };
}

// 样例里的项目不够多时照着添到 n 组
export function many(snap, n) {
  const base = snap.组, names = ['照片整理', 'recipe-box', '旅行手账', 'pocket-radio', '植物日记', 'travel-planner', '单词本', '天气预报站'];
  const more = names.map((名, i) => ({ ...structuredClone(base[i % base.length]), 名, 楼: 8 + i, 在等你: [] }));
  return { ...snap, 组: [...base, ...more].slice(0, n) };
}

// 停稳以后一拍一拍看这么多秒（钟由测试推）：哪几块牌子挪过地方
export async function watchTags(几秒) {
  const tags = [...document.querySelectorAll('.seat')], moves = tags.map(() => [0, 0]);
  const where = () => tags.map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top]; });
  let was = where();
  for (let 拍 = 0; 拍 < 几秒 * 60; 拍++) {
    await window.__走拍(1);
    const now = where();
    now.forEach(([x, y], i) => {
      const d = Math.max(Math.abs(x - was[i][0]), Math.abs(y - was[i][1]));
      if (d > 0.5) moves[i] = [moves[i][0] + 1, Math.max(moves[i][1], Math.round(d))];
    });
    was = now;
  }
  return tags.flatMap((e, i) => (moves[i][0] ? [`${e.dataset.id} 挪了 ${moves[i][0]} 次，最多 ${moves[i][1]}px`] : []));
}

// 名字被截短的牌子，鼠标停上去要看得到全名；没截的不用提示。回不合这条的
export function namesCut() {
  return [...document.querySelectorAll('.seat')].filter((e) => {
    const b = e.querySelector('b');
    return e.title !== (b.scrollWidth > b.clientWidth ? b.textContent : '');
  }).map((e) => e.dataset.id);
}

const 长名 = (snap) => ({ ...snap, 组: snap.组.map((g) => ({ ...g, 名: `${g.名}和老客户端后台` })) });

// 换一份快照、换一种窗口大小，都停稳了再量。窗口先变，快照后到
const 摆上 = async ({ page, f, 推 }, 快照, [width, height]) => {
  await page.setViewportSize({ width, height });
  await f.evaluate(async (宽) => { do await window.__真帧(); while (Math.abs(innerWidth - 宽) > 40); }, width);
  await 推(快照);
};
const 几组 = (组数们) => async (场) => {
  const { f, eq, 拍 } = 场;
  for (const n of 组数们) {
    for (const [w, h] of 大小们) {
      await 摆上(场, many(样例(), n), [w, h]);
      const bad = await f.evaluate(crowded);
      eq([bad.count, bad.out], [n, []], `${n} 组 ${w}×${h}：名字不叠、不出框、认得出是哪组的`);
      eq(await f.evaluate(covered), [], `${n} 组 ${w}×${h}：牌子不压别组组长的脸、头身和头顶的牌子`);
      eq(await f.evaluate(underBar), [], `${n} 组 ${w}×${h}：谁的头和头顶牌子都没被「在等你」那一叠压着`);
      await 拍(`7-${String(n).padStart(2, '0')}组-${w}`);
    }
  }
};
const 长名几组 = (组数们) => async (场) => {
  const { f, eq, 拍 } = 场;
  for (const n of 组数们) {
    for (const [w, h] of 大小们) {
      await 摆上(场, 长名(many(样例(), n)), [w, h]);
      const bad = await f.evaluate(crowded);
      eq([bad.count, bad.out], [n, []], `长名字 ${n} 组 ${w}×${h}：名字不叠、不出框、认得出是哪组的`);
      eq(await f.evaluate(covered), [], `长名字 ${n} 组 ${w}×${h}：牌子不压别组组长的脸、头身和头顶的牌子`);
      eq(await f.evaluate(namesCut), [], `长名字 ${n} 组 ${w}×${h}：截短的名字停上去看得到全名`);
      if (n === 8) {
        const wide = () => [...document.querySelectorAll('.seat')].map((e) => {
          const { maxWidth, fontSize } = getComputedStyle(e);
          return parseFloat(maxWidth) / parseFloat(fontSize);
        });
        eq([...new Set(await f.evaluate(wide))], [16], `长名字 8 组 ${w}×${h}：名字牌还是原来那么宽`);
      }
      await 拍(`8-长名字${String(n).padStart(2, '0')}组-${w}`);
    }
  }
};
// 单开一页：牌子记着上回摆在哪，接着前面的场景看，会恰好停在不跳的那一种摆法上
const 一动不动 = (什么, 快照, [w, h]) => async (场) => {
  const { f, eq, 推, 走 } = 场;
  await 摆上(场, 样例(), [w, h]);
  await 推(快照);
  await 走(1);
  eq(await f.evaluate(watchTags, 6), [], `${什么} ${w}×${h}：看 6 秒，位置一次都没变`);
};
async function 走了又回来({ f, eq, 推 }) {
  const 形状数 = async (n) => { await 推(many(样例(), n)); return f.evaluate(() => window.__m.meeting.stage.renderer.info.memory.geometries); };
  const 见过 = [await 形状数(4), await 形状数(8), await 形状数(4), await 形状数(8)];
  eq(见过[3], 见过[1], '同样这 8 组走掉再回来，画面里的形状数和原来一样');
}

const 看牌子 = { 只要会场: true, 只摆: true };
// 打开一页比查一遍还久，所以组数少的跟着多的在同一页里接着看，一页最多两样；先后是照分给三台摆匀的
export const 名字牌的段 = {
  '名字牌：14 组': [看牌子, 几组([14])],
  '长名字：14 组': [看牌子, 长名几组([14])],
  '名字牌：12、5 组': [看牌子, 几组([12, 5])],
  '长名字：12 组': [看牌子, 长名几组([12])],
  '停稳以后一动不动：8 组长名字': [看牌子, 一动不动('8 组长名字', 长名(many(样例(), 8)), 大小们[0])],
  '名字牌：10、8 组': [看牌子, 几组([10, 8])],
  '停稳以后一动不动：14 组': [看牌子, 一动不动('14 组', many(样例(), 14), 大小们[3])],
  '长名字：10、8 组': [看牌子, 长名几组([10, 8])],
  '名字牌：4、1 组': [看牌子, 几组([4, 1])],
  组走了又回来: [{ 只要会场: true }, 走了又回来],
};

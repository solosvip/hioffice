// 早会名字牌的走查，真数据早会.mjs 的几段：组多组少、几种窗口大小下，地、名字牌、头顶的牌子、分类圆牌谁也不压谁，都在自己那块地里；放不下时滚得到。
// covered、挡着眼睛、underBar、crowded、watchTags、namesCut、滚着看 整个函数交给页面去跑（f.evaluate），里面不能引用外面的东西。
import { 样例, 大小们 } from './早会底子.mjs';

// 哪块名字牌压住了人（自己组的也不许压）：按小人真实的轮廓量（网格顶点投到屏幕上），和摆牌子的代码各算各的。
// 回 ['相册牌压住记账本-e5', …]。贴边不算压：轮廓 2 像素以内（小人一呼一吸，轮廓自己就动这么多）。
export function covered() {
  const { seats, stage } = window.__m.meeting, { left, top, width, height } = document.querySelector('#people').getBoundingClientRect();
  const M = new stage.THREE.Matrix4(), 人们 = seats.flatMap((s) => [s.boss, ...s.members]).map(({ body, person }) => {
    const a = body.geometry.attributes.position, at = new Float64Array(a.count * 2);
    let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity;
    body.updateWorldMatrix(true, false);
    const m = M.multiplyMatrices(stage.camera.projectionMatrix, stage.camera.matrixWorldInverse).multiply(body.matrixWorld).elements;
    for (let i = 0; i < a.count; i++) { // 一个小人两万个点，三步并成一步，不在里头问浏览器
      const x = a.getX(i), y = a.getY(i), z = a.getZ(i);
      const px = left + ((m[0] * x + m[4] * y + m[8] * z + m[12] + 1) / 2) * width, py = top + ((1 - (m[1] * x + m[5] * y + m[9] * z + m[13])) / 2) * height;
      at[2 * i] = px; at[2 * i + 1] = py;
      l = Math.min(l, px); r = Math.max(r, px); t = Math.min(t, py); b = Math.max(b, py);
    }
    return { 名: person.name, at, l, r, t, b };
  });
  return [...document.querySelectorAll('.seat')].flatMap((tag) => {
    const box = tag.getBoundingClientRect(), l = box.left + 2, r = box.right - 2, t = box.top + 2, b = box.bottom - 2;
    return 人们.filter((人) => {
      if (人.r <= l || 人.l >= r || 人.b <= t || 人.t >= b) return false; // 整个人都碰不着，不用一个一个点看
      for (let i = 0; i < 人.at.length; i += 2) if (人.at[i] > l && 人.at[i] < r && 人.at[i + 1] > t && 人.at[i + 1] < b) return true;
      return false;
    }).map((人) => `${tag.dataset.id}牌压住${人.名}`);
  });
}

// 谁的眼睛被同组别人的身子、被谁的小牌挡着：从镜头朝他的眼睛看过去，先碰到的得是他自己。回 ['相册-2 被 相册-3 的身子挡着', …]
export function 挡着眼睛() {
  const { seats, stage } = window.__m.meeting, { THREE, camera } = stage, 场 = document.querySelector('#people').getBoundingClientRect();
  const v = new THREE.Vector3(), 看 = new THREE.Raycaster(), out = [], 组们 = seats.map((s) => [s.boss, ...s.members]);
  const 牌们 = 组们.flat().filter((f) => f.badge.visible).map((f) => {
    const b = f.badgeEl.querySelector('.b-face').getBoundingClientRect();
    return [f.person.name, b.left + b.width / 2, b.top + b.height / 2, b.width / 2];
  });
  for (const 组 of 组们) for (const f of 组) for (const e of f.eyes) {
    e.group.getWorldPosition(v).project(camera);
    const x = 场.left + ((v.x + 1) / 2) * 场.width, y = 场.top + ((1 - v.y) / 2) * 场.height, 我 = f.person.name;
    看.setFromCamera(new THREE.Vector2(v.x, v.y), camera);
    const 先 = 看.intersectObjects(组.map((g) => g.body), false)[0], 挡 = 先 && 组.find((g) => g.body === 先.object);
    if (挡 && 挡 !== f) out.push(`${我} 被 ${挡.person.name} 的身子挡着`);
    for (const [名, bx, by, r] of 牌们) if (Math.hypot(bx - x, by - y) < r) out.push(`${我} 被 ${名} 的小牌挡着`);
  }
  return [...new Set(out)];
}

// 谁的头或头顶的牌子被「在等你」那一叠压着：回被压着的人（会场没往下滚的时候看）
export function underBar() {
  const { seats, stage } = window.__m.meeting, view = document.querySelector('#people').getBoundingClientRect();
  const cards = [...document.querySelectorAll('.waits > *')].map((e) => e.getBoundingClientRect()).filter((r) => r.height > 20);
  const 压 = (l, r, t, b) => cards.some((c) => Math.min(r, c.right) - Math.max(l, c.left) > 1 && Math.min(b, c.bottom) - Math.max(t, c.top) > 1);
  const v = new stage.THREE.Vector3();
  return seats.flatMap((s) => [s.boss, ...s.members]).filter(({ body, badge, badgeEl }) => {
    const a = body.geometry.attributes.position, 牌 = badge.visible && badgeEl.getBoundingClientRect();
    if (牌 && 压(牌.left, 牌.right, 牌.top, 牌.bottom)) return true;
    body.updateWorldMatrix(true, false);
    for (let i = 0; i < a.count; i += 7) {
      v.fromBufferAttribute(a, i).applyMatrix4(body.matrixWorld).project(stage.camera);
      const x = view.left + ((1 + v.x) / 2) * view.width, y = view.top + ((1 - v.y) / 2) * view.height;
      if (压(x - 1, x + 1, y - 1, y + 1)) return true;
    }
    return false;
  }).map((f) => f.person.name);
}

// 地、名字牌、分类圆牌、头顶的牌子谁也不压谁，都在自己那块地里；键盘走的先后和看到的先后一样：回 { count 几张名字牌, out 哪儿不对, 要滚 }
export function crowded() {
  const box = (e) => { const { left, right, top, bottom } = e.getBoundingClientRect(); return { left, right, top, bottom }; };
  const cross = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
  const all = (q) => [...document.querySelectorAll(q)], people = document.querySelector('#people'), 场 = box(people), out = [];
  const 要滚 = document.querySelector('.venue').hasAttribute('data-roll'), stack = box(document.querySelector('.waits'));
  const 地们 = all('.field').map(box).sort((a, b) => a.top - b.top || a.left - b.left);
  const tags = all('.seat').map((e) => [`${e.dataset.id}的名字牌`, box(e)]);
  const 圆们 = all('.medal').map((e) => [`圆牌「${e.querySelector('b').textContent}」`, box(e)]);
  const 头顶 = all('.fig-badge').filter((e) => e.offsetParent).map((e) => ['头顶的牌子', box(e.querySelector('.b-face'))]).filter(([, b]) => b.right > b.left);
  const 压着 = (甲, 乙) => { for (const [a, x] of 甲) for (const [b, y] of 乙) if (x !== y && cross(x, y)) out.push(`${a}压着${b}`); };
  压着(tags, tags); 压着(tags, 圆们); 压着(tags, 头顶); 压着(圆们, 圆们); 压着(圆们, 头顶);
  地们.forEach((a, i) => { if (地们.slice(i + 1).some((b) => cross(a, b))) out.push('两块地叠着'); });
  if (地们.some((a) => a.left < 场.left + 8 || a.right > 场.right - 8)) out.push('地出了会场左右两边');
  const 哪块 = ([, b]) => 地们.findIndex((d) => b.left >= d.left + 2 && b.right <= d.right - 2 && b.top >= d.top - 1 && b.bottom <= d.bottom - 2);
  for (const x of [...tags, ...圆们, ...头顶]) if (哪块(x) < 0) out.push(`${x[0]}不在哪一块地里`);
  // 先看哪一块，再看第几排，再从左到右：键盘一路按下去也得是这个先后
  const 先后 = tags.map((x) => [哪块(x), Math.round(x[1].top), Math.round(x[1].left)]);
  if (先后.some((a, i) => i && (先后[i - 1][0] - a[0] || 先后[i - 1][1] - a[1] || 先后[i - 1][2] - a[2]) > 0)) out.push('键盘走的先后和看到的不一样');
  if (!要滚) {
    // 话筒在外面那一页，框铺满整窗，位置对得上。它说的话有长有短，照最宽的 272 算
    const at = box(window.top.document.querySelector('.mic')), mid = (at.left + at.right) / 2, 话筒 = { ...at, left: mid - 136, right: mid + 136 };
    for (const [名, b] of [...tags, ...圆们]) if (cross(b, 话筒) || cross(b, stack) || b.top < 场.top || b.bottom > 场.bottom) out.push(`${名}钻到话筒、在等你底下，或者出了框`);
  }
  return { count: tags.length, out: [...new Set(out)], 要滚 };
}

// 会场放不下、要上下滚：拿键盘一张一张走过去，每一张都得自己滚到露得全的地方（在「在等你」和话筒中间）；滚轮推回最上面。回哪几张不对
export async function 滚着看() {
  const { meeting } = window.__m, people = document.querySelector('#people'), out = [], 框 = (e) => e.getBoundingClientRect();
  const 上 = 框(document.querySelector('.waits')).bottom, 场 = 框(people), 筒 = 框(window.top.document.querySelector('.mic'));
  const 下 = 筒.left < 场.right && 筒.top < 场.bottom ? 筒.top : 场.bottom;
  for (const e of document.querySelectorAll('.seat')) {
    e.focus();
    await window.__走拍(4);
    const { boss } = meeting.seats.find((s) => s.el === e), 顶 = 框(boss.badge.visible ? boss.badgeEl : e).top;
    if (框(e).bottom > 下 || 顶 < 上) out.push(`${e.dataset.id} 走到了也露不全`);
    if (people.scrollTop || document.querySelector('.tags').scrollTop) out.push('浏览器自己把牌子那一层滚走了');
  }
  document.activeElement.blur();
  const 滚 = (deltaY) => {
    document.querySelector('.venue').dispatchEvent(new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true }));
    return meeting.滚;
  };
  const 一共 = meeting.位.总 - meeting.位.有, 到底 = 滚(1e5), 回头 = 滚(-1e5);
  if (到底 !== 一共 || 回头) out.push(`滚轮推不到头（该滚 ${一共}，往下到 ${到底}，往回到 ${回头}）`);
  return out;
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

// 名字被截短的牌子，鼠标停上去要看得到全名；牌子有余地、没截的不用提示。回 { 不对, 截了几张 }
export function namesCut() {
  const 们 = [...document.querySelectorAll('.seat')].map((e) => {
    const b = e.querySelector('b');
    return { 名: e.dataset.id, 提示: e.title, 截了: b.scrollWidth > b.clientWidth, 有余: e.parentElement.clientWidth - e.offsetWidth > 2 };
  });
  return { 不对: 们.filter((x) => (x.截了 ? x.提示 !== x.名 : x.提示 && x.有余)).map((x) => x.名), 截了: 们.filter((x) => x.截了).length };
}

// 项目多：12 组，组组有组员举着小牌（人人闲着）
function 组员都挂牌() {
  const s = many(样例(), 12);
  for (const g of s.组) {
    g.人 = [0, 1, 2, 3].map((k) => ({ ...structuredClone(g.人[0]), 名: `${g.名}-${k}`, 组长: !k, 状态: '闲着', 忙: false, 话: '' }));
    g.在等你 = [];
  }
  return s;
}
async function 看一眼(场, 叫, n) { // 一种窗口里该成立的都量一遍
  const { f, eq } = 场, 样 = await f.evaluate(crowded);
  eq([样.count, 样.out], [n, []], `${叫}：地、名字牌、圆牌、头顶的牌子谁也不压谁，都在自己那块地里`);
  eq(await f.evaluate(covered), [], `${叫}：名字牌不压着人`);
  eq(await f.evaluate(underBar), [], `${叫}：谁的头和头顶牌子都没被「在等你」那一叠压着`);
  if (样.要滚) eq(await f.evaluate(滚着看), [], `${叫}：放不下，键盘走到哪张哪张就露全，滚轮推得回去`);
}
async function 组员都举牌(场) {
  for (const [w, h] of [[1280, 1307], [1440, 900], [900, 900], [960, 640]]) {
    await 场.换大小([w, h], 组员都挂牌());
    场.eq(await 场.f.evaluate(() => document.querySelectorAll('.fig-badge.mini .b-face').length) >= 36, true, `12 组 ${w}×${h}：每个组员都举着小牌`);
    场.eq(await 场.f.evaluate(挡着眼睛), [], `12 组 ${w}×${h}：四十八个人，谁的眼睛都没被别人的身子、小牌挡着`);
    await 看一眼(场, `12 组都举牌 ${w}×${h}`, 12);
    await 场.拍(`10-小牌-${w}`);
  }
}

// 一个都没分类：只有一块地，左边没有圆牌
function 都没分类() {
  const s = 样例(), 人 = structuredClone(s.组[0].人[0]);
  const 段 = () => Array.from({ length: 7 }, (_, i) => ({ 名: `第${i + 1}段`, 说: '', 态: i < 4 ? '做完' : '没做', 做完: 0, 一共: 1, 完: null }));
  s.组 = s.组.sort((a, b) => a.楼 - b.楼).slice(0, 5);
  s.组.forEach((g, i) => Object.assign(g, {
    分类: '没分类', 总计划: 段(), 在等你: [], 人: Array.from({ length: i === 4 ? 1 : 3 }, (_, k) => ({ ...structuredClone(人), 名: `${g.名}-${k}`, 组长: !k })),
  }));
  s.组[0].名 = '读书笔记归类';
  return s;
}
async function 没有圆牌(场) {
  const { f, eq, 换大小, 拍 } = 场;
  for (const [w, h] of 大小们) {
    await 换大小([w, h], 都没分类());
    eq(await f.evaluate(() => ['.field', '.medal'].map((q) => document.querySelectorAll(q).length)), [1, 0], `一个都没分类 ${w}×${h}：一块地，没有圆牌`);
    await 看一眼(场, `一个都没分类 ${w}×${h}`, 5);
    await 拍(`11-没分类-${w}`);
  }
}

const 长名 = (snap) => ({ ...snap, 组: snap.组.map((g) => ({ ...g, 名: `${g.名}和老客户端后台` })) });

const 几组 = (组数们) => async (场) => {
  for (const n of 组数们) {
    for (const [w, h] of 大小们) {
      await 场.换大小([w, h], many(样例(), n));
      await 看一眼(场, `${n} 组 ${w}×${h}`, n);
      await 场.拍(`7-${String(n).padStart(2, '0')}组-${w}`);
    }
  }
};
const 长名几组 = (组数们) => async (场) => {
  for (const n of 组数们) {
    for (const [w, h] of 大小们) {
      await 场.换大小([w, h], 长名(many(样例(), n)));
      await 看一眼(场, `长名字 ${n} 组 ${w}×${h}`, n);
      场.eq((await 场.f.evaluate(namesCut)).不对, [], `长名字 ${n} 组 ${w}×${h}：截短的名字停上去看得到全名`);
      await 场.拍(`8-长名字${String(n).padStart(2, '0')}组-${w}`);
    }
  }
};
// 用户的窗口又窄又高：组不多时宁可折一行、缩一号，名字不许截
async function 窄高也写全名({ f, eq, 换大小, 拍 }) {
  for (const 大小 of [[1280, 1307], [1579, 1567]]) for (const n of [4, 5]) {
    await 换大小(大小, 长名(many(样例(), n)));
    eq(await f.evaluate(namesCut), { 不对: [], 截了: 0 }, `又窄又高 ${大小.join('×')}，${n} 组长名字：都写全`);
    await 拍(`9-又窄又高${n}组-${大小[0]}`);
  }
}
const 一动不动 = (什么, 快照, [w, h]) => async (场) => {
  const { f, eq, 走, 换大小 } = 场;
  await 换大小([w, h], 快照);
  await 走(1);
  eq(await f.evaluate(watchTags, 6), [], `${什么} ${w}×${h}：看 6 秒，位置一次都没变`);
};
async function 走了又回来({ f, eq, 推 }) {
  const 占着 = async (n) => {
    await 推(many(样例(), n));
    return f.evaluate(() => {
      const { stage, 小人地 } = window.__m.meeting, { memory, programs } = stage.renderer.info;
      return [memory.geometries, memory.textures, programs.length, stage.figures.length, 小人地.size];
    });
  };
  const 见过 = [await 占着(4), await 占着(8), await 占着(4), await 占着(8)];
  eq([见过[3], 见过[2][3]], [见过[1], 见过[0][3]], '同样这 8 组走掉再回来，画面里的形状、贴图、着色、人都和原来一样多');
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
  '组员都举着小牌：12 组': [看牌子, 组员都举牌],
  一个都没分类: [看牌子, 没有圆牌],
  又窄又高时名字写全: [看牌子, 窄高也写全名],
};

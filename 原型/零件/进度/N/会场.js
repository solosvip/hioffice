// 会场：舞台在最上面，下面一类一块方方正正的地，从上往下摞（排位.js 按像素排好，人照着站）。点了谁，他从传送门到台上去（传送.js），不走路。
// 地、名字牌、分类圆牌都是网页元素，只有小人、脚下的进度环、舞台和传送门是 3D；镜头不带远近，所以一块地就是一个正的长方形，和网页元素严丝合缝。
// 只管人站哪、怎么过去，不认识项目看板和问题内容。对外：createMeeting(host, model, { onPick(id, 名), say(id, 名), 顶, foot(), drop }) →
//   onPick          点了小人两样都给；点了名字牌只给组。say 指着一个人时说什么（指着.js）
//   顶、foot()      上面、底下各有多少像素要让开（「在等你」那一叠；话筒）
//   drop            一开场人一个个从门里冒出来（从极简换回来时）；不写就直接站好
//   setSpeaker(id)  请他上台，台上原来那个回座位；id 为空就是台上空着
//   raise(id)、cheer(id)  有事要你定，组长跳一下；做完一项，一组人都跳一下。eager(id) 指着侧栏里这组：组长一下一下地蹦，id 为空就停
//   syncAll()、syncRoster()  状态变了；在工作的组变了（model.groups）
//   frame()、停住(要)、dispose()  会场变了大小；外面开着设置，停住不画（stage.js）；收摊
//   speaker、where(id)  台上是谁；那个组长在屏幕上哪儿。忙 还有东西在动；位、seats、stage、传、台地、小人地 给测试看
import * as THREE from 'three';
import { PALETTE } from '../../../办公楼/figure.js';
import { setupStage, LEAD } from '../M/stage.js';
import { current, counts, progress, stateOf, lineStats, lead } from '../M/model.js';
import { createPoint } from '../M/指着.js';
import { esc } from '../M/shell.js';
import { 排位, 头 } from './排位.js';
import { girth, 冠高 } from './身量.js';
import { 造传送 } from './传送.js';
import { 造圆牌 } from './圆牌.js';

const 仰 = 0.78, 正 = Math.sin(仰), 侧 = Math.cos(仰);   // 镜头从多高往下看（约 45 度：低一点看得见脸）；地上往前一米、人高一米，在屏幕上各有多长
const 坐 = 0.6, 上台 = 1.05, 组员 = 0.38;              // 坐着的组长、台上的组长、组员多大
const 环外 = 0.46, 环里 = 0.32;                       // 脚下进度环（米）
const 台 = 0.75;                                      // 舞台半径
const 牌隔 = 8, 小牌 = 20;                            // 头顶的牌子离头多远；组员的牌子平常多大（像素），人小了它也小，最小七成
const 顶带 = 28, 淡 = 32;                             // 往下滚时，最上面拖窗口的那一条不画；没看到的那头淡掉多长
// 组员站在组长右手边（米，往右、往前），从后往前排：像拍集体照，高的站后面，矮的站前面，谁的眼睛也不挡
const 站哪 = { 1: [[0.7, -0.34]], 2: [[0.58, -0.64], [0.7, 0.08]], 3: [[0.46, -0.9], [0.7, -0.38], [0.66, 0.28]] };
const 滑多久 = 0.52;                                  // 有人来了走了，地和人平着滑过去
const 蹦 = { 高: 0.5, 歇: 0.1 };
const 神态 = { moving: 'working', need: 'waiting', stuck: 'idle', done: 'done' };
const css = getComputedStyle(document.documentElement), 令 = (名) => css.getPropertyValue(名).trim();
const 滑 = (k) => 1 - (1 - k) ** 4;
const 冠 = 冠高(仰); // 头顶离脚下圆心多高，大小是 1 时（屏幕上量）

export function createMeeting(host, model, { onPick, say = () => null, 顶 = 36, foot = () => 0, drop = false } = {}) {
  host.classList.add('venue');
  const 地层 = document.createElement('div'); 地层.className = 'fields'; host.append(地层); // 比画布先放：垫在底下
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 200);
  camera.position.set(0, 正 * 80, 侧 * 80); camera.lookAt(0, 0, 0);
  const 镜 = { camera, 好了: false, 忙: () => 传.动着 || 滑着 < 1, 对准: () => 镜.好了 && 排(false) };
  const stage = setupStage(host, { 镜 }), { scene } = stage;
  const 牌层 = document.createElement('div'); 牌层.className = 'labels tags'; host.append(牌层);
  const 传 = 造传送(THREE, stage, { 仰 });

  // —— 舞台：地上的光圈，颜色跟着台上的人；空着时是灰的，一圈圈往外扩 ——
  const 平 = (几何, 色, 层, y) => {
    const m = new THREE.Mesh(几何, new THREE.MeshBasicMaterial({ color: 色, transparent: true, depthWrite: false, toneMapped: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = 层; scene.add(m);
    return m;
  };
  // 门开着的地方不画：不然这层淡淡的颜色会盖在刚冒头的人身上
  const 空洞 = { value: 0 };
  const 留洞 = (m) => {
    m.material.onBeforeCompile = (s) => {
      s.uniforms.uDoor = 空洞;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFlat;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvFlat = (modelMatrix * vec4(transformed, 1.0)).xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFlat; uniform float uDoor;')
        .replace('void main() {', 'void main() {\n  if (length(vFlat) < uDoor) discard;');
    };
    m.material.customProgramCacheKey = () => '留洞';
    return m;
  };
  const 墨 = 令('--ink');
  const 盘 = 留洞(平(new THREE.CircleGeometry(台, 96), 墨, -1.5, 0.004)), 晕 = 留洞(平(new THREE.RingGeometry(台 + 0.02, 台 + 0.08, 96), 墨, -1.5, 0.006));
  const 台色 = new THREE.Color(墨), 台要 = 台色.clone();
  let 台上有 = 0;
  const 台地 = 传.地方({ 名: '台', x: 0, z: 0, 大: 上台, 圈: 台, 色: 墨 });

  // —— 座位 ——
  const seats = [], 小人地 = new Map(); // 小人地：每个小人自己的座位（传送.js 的「地方」）
  const 环几何 = (p) => { const 长 = Math.max(0.001, p) * Math.PI * 2; return new THREE.RingGeometry(环里, 环外, 64, 1, (3 * Math.PI) / 2 - 长, 长); };
  function 造人(p, 是组长, g) {
    const f = stage.make({ look: p.look, lead: 是组长 });
    f.person = p; f.groupId = g.id; f.新 = true;
    f.badge.center.set(0.5, 1); f.badgeEl.classList.toggle('mini', !是组长);
    传.认(f); 传.设色(f, 令(`--c-${g.color}`));
    小人地.set(f, 传.地方({ 名: g.id, x: 0, z: -99, 大: 是组长 ? 坐 : 组员, 圈: 是组长 ? 环外 : 0.2, 色: 令(`--c-${g.color}`) }));
    return f;
  }
  function 收人(f) {
    f.要牌 = f.badge.visible = false; f.badgeEl.hidden = true;
    传.走掉(f, () => { 传.拆(小人地.get(f)); 小人地.delete(f); stage.remove(f); });
  }
  function 配人(s) { // 一组里画出来的人：组长，加最多 3 个组员；人来人走只动那一个
    const { g } = s, 旧 = new Map(s.boss ? [s.boss, ...s.members].map((f) => [f.person.name, f]) : []);
    const 要 = [lead(g), ...g.people.filter((p) => !p.lead).slice(0, 3)];
    const [boss, ...members] = 要.map((p, k) => {
      const f = 旧.get(p.name);
      if (!f || f.lead !== !k) return 造人(p, !k, g); // 组员升了组长：换一个人出来
      旧.delete(p.name);
      if (f.person.look[1] !== p.look[1]) { const { hex } = PALETTE[p.look[1]]; f.body.material.color.set(hex); f.body.material.emissive.set(hex); }
      f.person = p;
      return f;
    });
    for (const f of 旧.values()) 收人(f);
    Object.assign(s, { boss, members, 列: [...members].sort((a, b) => 冠(b) - 冠(a)) }); // 列：从后往前站的先后
  }
  function 造座(g) {
    const 色 = 令(`--c-${g.color}`), el = document.createElement('button');
    el.className = 'seat'; el.dataset.id = g.id; el.style.setProperty('--g', `var(--c-${g.color})`);
    const 框 = document.createElement('div'); 框.className = 'slot'; 框.append(el); 牌层.append(框);
    const 环 = { 底: 平(new THREE.RingGeometry(环里, 环外, 64), 色, -0.5, 0.005), 亮: 平(环几何(0), 色, -0.5, 0.006), p: 0, 要: 0, 画了: 0 };
    const s = { g, el, 框, 环, boss: null, members: [], x: 0, y: 0, 名y: 0, 从: null, 到: null };
    配人(s);
    return s;
  }
  function 收座(s) {
    for (const f of [s.boss, ...s.members]) 收人(f);
    for (const m of [s.环.底, s.环.亮]) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); }
    s.框.classList.add('bye'); setTimeout(() => s.框.remove(), 300); seats.splice(seats.indexOf(s), 1);
  }
  const 座of = (id) => seats.find((s) => s.g.id === id);

  // —— 一类一块地 ——
  const 块们 = new Map(); // 类 → { el, 牌, 从, 到, x, y, 宽, 高 }
  function 造块() {
    const el = document.createElement('div'); el.className = 'field'; 地层.append(el);
    return { el, 牌: null, x: 0, y: 0, 宽: 0, 高: 0, 牌x: 0, 牌y: 0, 从: null, 到: null };
  }
  const 送走 = (...们) => { for (const el of 们) el.classList.add('bye'); setTimeout(() => 们.forEach((el) => el.remove()), 300); };
  function 配圆牌(b, 类) { // 分了类的都走光了、只剩「没分类」：圆牌收掉；有分了类的来了，再放回来
    if (!!b.牌 === !类.quiet) return;
    if (b.牌) { 送走(b.牌.el); b.牌 = null; } else { b.牌 = 造圆牌(类.name); b.牌新 = true; 牌层.append(b.牌.el); }
  }

  // —— 排：照排位.js 算好的摆。slide：平着滑过去；不滑就直接到位（窗口在变大小，或者刚打开） ——
  let 位 = null, 滑着 = 1, 台y = 0, 台从 = 0, 台到 = 0, 米 = 84, 滚 = 0, 能滚 = 0, 小半 = 小牌 / 2;
  const 名样 = (密, 省) => { 牌层.toggleAttribute('data-dense', 密); 牌层.toggleAttribute('data-bare', 省); };
  const 量名 = () => { // 每张名字牌写全了多宽：平时、小一号、小一号还不写做完几项（排位.js 的 名宽）
    牌层.toggleAttribute('data-full', true);
    const 三样 = [[false, false], [true, false], [true, true]].map((样) => { 名样(...样); return seats.map((s) => s.el.offsetWidth + 1); }); // 量出来是取整的，多给 1
    牌层.toggleAttribute('data-full', false);
    return Object.fromEntries(seats.map((s, i) => [s.g.id, 三样.map((宽们) => 宽们[i])]));
  };
  let 名宽 = {};
  function 排(slide) {
    const 宽 = host.clientWidth, 高 = host.clientHeight;
    if (!宽 || !高) return;
    const 类们 = model.lines.map((l) => ({ 类: l.id, 无牌: !!l.quiet, 们: model.groups.filter((g) => g.line === l.id).map((g) => g.id) })).filter((l) => l.们.length);
    位 = 排位(类们, { 宽, 高, 顶, 底: Math.max(foot(), 16), 名宽, 仰 });
    能滚 = Math.max(0, 位.总 - 位.有); 滚 = Math.min(滚, 能滚); host.toggleAttribute('data-roll', 能滚 > 0);
    const 滑动 = slide && 镜.好了 && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    滑着 = 滑动 ? 0 : 1; 台从 = 滑动 ? 台y + 滚 : 位.台.y; 台到 = 位.台.y; 米 = 位.米;
    小半 = Math.round((小牌 / 2) * Math.min(1, Math.max(0.7, (米 * 位.缩) / 75))); host.style.setProperty('--mini', 小半 / (小牌 / 2));
    名样(位.密, 位.省);
    for (const b of 位.块) {
      const k = 块们.get(b.类), 到 = { x: b.x, y: b.y, 宽: b.宽, 高: b.高, 牌x: b.牌?.x ?? 0, 牌y: b.牌?.y ?? 0 };
      k.从 = 滑动 && k.到 ? { x: k.x, y: k.y, 宽: k.宽, 高: k.高, 牌x: k.牌新 ? 到.牌x : k.牌x, 牌y: k.牌新 ? 到.牌y : k.牌y } : 到;
      k.到 = 到; k.牌新 = false;
      if (k.牌) k.牌.大 = 位.牌大;
      for (const 座 of b.座) {
        const s = 座of(座.id), 新 = { x: 座.x, y: 座.y, 名y: 座.名y };
        s.从 = 滑动 && s.到 ? { x: s.x, y: s.y, 名y: s.名y } : 新; s.到 = 新;
        s.框.style.setProperty('--slot', `${座.名宽}px`);
        if (座.名宽 < 名宽[座.id][位.密 + 位.省]) s.el.title = s.g.name; else s.el.removeAttribute('title'); // 名字没写全：停上去看全名
      }
    }
    挪();
  }
  const 混 = (a, b, k) => a + (b - a) * k;
  const 滚到 = (y) => { const 新 = Math.min(能滚, Math.max(0, y)); if (新 === 滚) return false; 滚 = 新; 挪(); return true; };
  host.addEventListener('wheel', (e) => { if (能滚 && Math.abs(e.deltaY) > Math.abs(e.deltaX) && 滚到(滚 + e.deltaY)) e.preventDefault(); }, { passive: false });
  // 键盘走到看不见的那张名字牌：滚过去，连他的头顶一起露出来
  牌层.addEventListener('focusin', (e) => {
    const s = 能滚 && seats.find((x) => x.el === e.target);
    if (!s) return;
    const 上 = s.y - 头 * 位.缩 * 米 - 40 - 顶, 下 = s.名y + 40 - (host.clientHeight - Math.max(foot(), 16));
    if (滚 > 上) 滚到(上); else if (滚 < 下) 滚到(下);
  });
  // 照现在滑到几成，把地、牌子、人、镜头都放到位
  function 挪() {
    const k = 滑(滑着), 宽 = host.clientWidth, 高 = host.clientHeight;
    台y = 混(台从, 台到, k) - 滚;
    host.style.setProperty('--up', `${Math.min(顶带, 滚 - 淡)}px`); host.style.setProperty('--down', `${Math.min(0, 能滚 - 滚 - 淡)}px`); // 滚到头就全露出来（n.css）
    Object.assign(camera, { left: -宽 / 2 / 米, right: 宽 / 2 / 米, top: 台y / 米, bottom: -(高 - 台y) / 米 });
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    for (const b of 块们.values()) {
      if (!b.到) continue;
      for (const 名 of ['x', 'y', '宽', '高', '牌x', '牌y']) b[名] = 混(b.从[名], b.到[名], k);
      Object.assign(b.el.style, { transform: `translate(${b.x}px, ${b.y - 滚}px)`, width: `${b.宽}px`, height: `${b.高}px` });
      b.牌?.摆(b.牌x, b.牌y - 滚);
    }
    const 缩 = 位.缩, 世 = (x, y) => [(x - 宽 / 2) / 米, (y - 台y) / (米 * 正)];
    for (const s of seats) {
      if (!s.到) continue;
      for (const 名 of ['x', 'y', '名y']) s[名] = 混(s.从[名], s.到[名], k);
      s.框.style.transform = `translate(${s.x}px, ${s.名y - 滚}px)`;
      const [x, z] = 世(s.x, s.y - 滚);
      for (const m of [s.环.底, s.环.亮]) { m.position.x = x; m.position.z = z; }
      s.缩 = 缩;
      Object.assign(小人地.get(s.boss), { x, z, 大: 坐 * 缩 });
      s.列.forEach((f, i) => { const [右, 前] = 站哪[s.列.length][i]; Object.assign(小人地.get(f), { x: x + 右 * 缩, z: z + 前 * 缩, 大: 组员 * 缩 }); });
    }
    照影子(宽, 高);
  }
  // 影子只照画面里这一块地，照得越小越清楚
  let 影印 = '';
  function 照影子(宽, 高) {
    const 印 = [宽, 高, Math.round(台y), 米].join();
    if (印 === 影印) return;
    影印 = 印;
    const { sun } = stage, 中 = (高 / 2 - 台y) / (米 * 正), 半宽 = 宽 / 2 / 米 + 1.5, 半深 = 高 / 2 / (米 * 正) + 1.5;
    sun.target.position.set(0, 0, 中); sun.position.set(-8, 18, 中 + 12);
    if (!sun.target.parent) scene.add(sun.target);
    sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
    const cam = sun.shadow.camera;
    cam.position.copy(sun.position); cam.lookAt(sun.target.position); cam.updateMatrixWorld();
    const v = new THREE.Vector3(), 盒 = new THREE.Box3();
    for (const x of [-半宽, 半宽]) for (const z of [中 - 半深, 中 + 半深]) for (const y of [0, 1.6]) 盒.expandByPoint(v.set(x, y, z).applyMatrix4(cam.matrixWorldInverse));
    Object.assign(cam, { left: 盒.min.x, right: 盒.max.x, bottom: 盒.min.y, top: 盒.max.y, near: Math.max(0.5, -盒.max.z - 1), far: -盒.min.z + 1 });
    cam.updateProjectionMatrix();
  }

  // —— 每帧 ——
  let speaker = null, 想说 = null, 再蹦 = 0, 钟 = 0;
  const 站好了 = (f) => 传.相(f) === '站'; // 正在门里进出的人不蹦
  const point = createPoint(host, (f) => say(f.groupId, f.person.name));
  const 在台上 = (f) => 传.在(f) === 台地;
  // 头顶和脚底在画面里哪儿
  function top(f) {
    const v = new THREE.Vector3(f.root.position.x, 0, f.root.position.z).project(camera), 大 = f.root.scale.x;
    const x = ((v.x + 1) / 2) * host.clientWidth, y = ((1 - v.y) / 2) * host.clientHeight, 蹦了 = f.hopper.position.y * 大 * 侧 * 米;
    const 高 = f.lead && f.badge.visible ? 头 * 位.缩 * 米 + 牌隔 + 32 : 冠(f) * 大 * 米 + (f.badge.visible ? 6 : 0);
    return { x, y: y - 高 - 蹦了, foot: y + girth(f)[0] * 大 * 正 * 米 };
  }
  stage.onFrame((dt, t) => {
    钟 = t;
    if (滑着 < 1) { 滑着 = Math.min(1, 滑着 + dt / 滑多久); 挪(); }
    point.place(top);
    const ef = 想说 && 座of(想说)?.boss;
    if (ef && !ef.jump && 站好了(ef) && t >= 再蹦) ef.hop({ height: 蹦.高, onLand: () => { 再蹦 = 钟 + 蹦.歇; } });
    for (const s of seats) { // 进度环：人上台了座位亮着一闪一闪；指着侧栏里这组时闪得快；门开着的时候让给门
      const r = s.环, 亮 = speaker === s.g.id ? 1.3 + Math.sin(t * 3) * 0.5 : 想说 === s.g.id ? 1.4 + Math.sin(t * 8) * 0.7 : 1;
      const 开 = Math.max(0, 小人地.get(s.boss).开), 让 = Math.max(0, 1 - 开 * 1.6), 大 = s.缩 * (1 + 开 * 0.12);
      r.底.material.opacity = Math.min(1, 0.2 * 亮) * 让; r.亮.material.opacity = Math.min(1, 0.75 * 亮) * 让;
      r.底.scale.setScalar(大); r.亮.scale.setScalar(大);
      r.p += (r.要 - r.p) * (1 - Math.exp(-2.5 * dt));
      if (Math.abs(r.p - r.画了) > 0.002) { r.画了 = r.p; r.亮.geometry.dispose(); r.亮.geometry = 环几何(r.p); }
    }
    台色.lerp(台要, 1 - Math.exp(-7 * dt)); 盘.material.color.copy(台色); 晕.material.color.copy(台色);
    台上有 += ((speaker ? 1 : 0) - 台上有) * (1 - Math.exp(-6 * dt));
    const k = (t * 0.7) % 1, 台开 = Math.max(0, 台地.开);
    晕.scale.setScalar(1 + k * 0.35);
    晕.material.opacity = (0.12 + 0.43 * 台上有) * (1 - k) * (1 - 0.8 * Math.min(1, 台开));
    盘.material.opacity = 0.05 + 0.17 * 台上有; 空洞.value = 台地.半径 * 台开;
    for (const b of 块们.values()) b.牌?.走(dt);
  });
  // 小人自己动完以后：传送接着动他，头顶的牌子跟着挂好
  stage.后来((dt) => {
    传.走(dt, 米);
    for (const s of seats) for (const f of [s.boss, ...s.members]) {
      const 大 = f.root.scale.x || 1;
      const 站着 = 站好了(f) && !在台上(f);
      f.badge.visible = f.要牌 && 站着; if (f.badgeEl.hidden === f.badge.visible) f.badgeEl.hidden = !f.badge.visible;
      if (!f.badge.visible) continue;
      // 组长头顶的牌子不看各人多高，同一排挂在一条线上（阵列要齐）；它挂在小人身上，蹦起来自己会跟着。组员的贴着头的右上角
      f.badge.position.y = (f.lead ? (头 * s.缩 * 米 + 牌隔) / (大 * 米) : 冠(f) * f.squash.scale.y) / 侧;
      if (f.lead) continue;
      const r = girth(f)[0] * 大 * 米, 眼 = Math.max(0.97 * r, 0.72 * 冠(f) * 大 * 米); // 眼：他转到最右边时，眼睛离头顶最近多少（各种身子都量过）
      const 下 = Math.min(0.3 * r, 眼 - 小半 - 3); // 人小到牌子会碰着眼睛，就往角外让；平常不动
      f.badge.center.set(0.5 - (0.35 * r + 0.75 * 小半 + 0.9 * (0.3 * r - 下)) / 小牌, 0.5 - 下 / 小牌);
    }
  });

  // —— 状态：神态、头顶的牌子、名字牌、进度环 ——
  function 样(f, status, 牌) {
    f.setStatus(status, { quiet: f.person.st === 'duty' && status === 'done' });
    f.要牌 = 牌;
  }
  function sync(s) {
    const { g } = s, st = stateOf(g), c = current(g), { done, total } = counts(g);
    for (const f of [s.boss, ...s.members]) f.person = g.people.find((p) => p.name === f.person.name) ?? f.person;
    const own = s.boss.person.st === 'error' ? s.boss.person.mood : null;
    样(s.boss, own ?? g.mood ?? 神态[st], speaker !== g.id && g.badge !== false);
    for (const f of s.members) 样(f, f.person.mood ?? 神态[st], !!f.person.badge);
    s.el.dataset.state = st;
    s.el.classList.toggle('speaking', speaker === g.id);
    const said = g.stateText ?? { need: '在等你', stuck: '停了', moving: '在动', done: '做完了' }[st];
    s.el.setAttribute('aria-label', `请 ${g.floor} ${g.name} 上台：${said}，${total ? `总计划 ${total} 项做完 ${done} 项` : '还没有总计划'}${c ? `，正在做 ${c.t}` : ''}`);
    const html = `<small>${g.floor}</small><b>${esc(g.name)}</b>${total ? `<i>${done}/${total}</i>` : ''}`;
    if (s.html !== html) s.el.innerHTML = s.html = html;
    s.环.要 = progress(g);
  }
  function syncAll() {
    seats.forEach(sync);
    for (const [类, b] of 块们) {
      if (!b.牌) continue;
      const { groups, done, total, p } = lineStats(model.groups, 类), 在做 = groups.filter((g) => current(g)).length;
      b.牌.设({ 做完: total ? done / total : 0, 连在做: total ? (done + 在做) / total : 0, 说: `${Math.round(p * 100)}% · 做完 ${done}/${total} 项` });
    }
  }

  // —— 换人：台上的沉下去、从自己座位冒出来；被请的沉下去、从台上冒出来，两边同时走 ——
  function setSpeaker(id) {
    if (id === speaker) { const f = id && 座of(id)?.boss; if (f && 站好了(f)) f.react(); return; }
    const 下 = speaker && 座of(speaker), 上 = 座of(id);
    if (上) 滚到(0); // 窗口太小、会场滚下去了：有人上台就回到最上面
    speaker = id;
    if (下) 传.去(下.boss, 小人地.get(下.boss));
    if (上) { 传.去(上.boss, 台地); 台要.set(令(`--c-${上.g.color}`)); } else 台要.set(墨);
    seats.forEach(sync);
  }
  function eager(id) { 想说 = id || null; seats.forEach((s) => s.el.classList.toggle('eager', s.g.id === 想说)); }
  const raise = (id) => { const f = 座of(id)?.boss; if (f && 站好了(f)) f.hop({ height: 0.4 }); };
  function cheer(id) {
    const s = 座of(id);
    for (const f of s ? [s.boss, ...s.members] : []) if (站好了(f)) { if (f.lead) f.react(); else f.hop({ height: 0.3 }); }
  }

  // —— 在工作的组变了：地和人平着滑到新位置，新来的从自己座位的门里冒出来，走了的沉下去；换了类的从旧座位传到新座位 ——
  function syncRoster(first = false) {
    const 有人的 = model.lines.filter((l) => model.groups.some((g) => g.line === l.id));
    for (const [id, b] of 块们) if (!有人的.some((l) => l.id === id)) { 送走(...[b.el, b.牌?.el].filter(Boolean)); 块们.delete(id); }
    for (const l of 有人的) { if (!块们.has(l.id)) 块们.set(l.id, 造块()); 配圆牌(块们.get(l.id), l); }
    if (speaker && !model.groups.some((g) => g.id === speaker)) { speaker = null; 台要.set(墨); }
    for (const s of [...seats]) if (!model.groups.some((g) => g.id === s.g.id)) 收座(s);
    const 新来 = [], 先后 = 有人的.flatMap((l) => model.groups.filter((g) => g.line === l.id)); // 从上到下、从左到右
    for (const g of 先后) {
      let s = 座of(g.id);
      if (!s) { s = 造座(g); seats.push(s); } else {
        s.g = g; 配人(s);
        if (s.类 !== undefined && s.类 !== g.line) { // 换了类：座位换一个新的，人传过去
          s.到 = null;
          for (const f of [s.boss, ...s.members]) if (!f.新) {
            const 旧 = 小人地.get(f), 新 = 传.地方({ 名: g.id, x: 旧.x, z: 旧.z, 大: 旧.大, 圈: 旧.圈, 色: 旧.色 });
            小人地.set(f, 新); if (传.要(f) === 旧) f.搬 = 新;
            setTimeout(() => 传.拆(旧), 1600);
          }
        }
      }
      s.类 = g.line;
      for (const f of [s.boss, ...s.members]) if (f.新) { f.新 = false; 新来.push(f); }
    }
    seats.sort((a, b) => 先后.indexOf(a.g) - 先后.indexOf(b.g));
    const 框们 = 牌层.querySelectorAll('.slot:not(.bye)'), 焦 = document.activeElement; // 键盘照画面上的先后走：先后变了，名字牌在网页里也跟着换，手停着的那张还停着
    if (seats.some((s, i) => s.框 !== 框们[i])) { 牌层.append(...seats.map((s) => s.框)); if (牌层.contains(焦)) 焦.focus({ preventScroll: true }); }
    syncAll();
    名宽 = 量名();
    排(!first);
    新来.forEach((f, i) => { const 地 = 小人地.get(f); if (first) 传.站(f, speaker === f.groupId && f.lead ? 台地 : 地); else 传.来(f, 地, 0.1 + i * 0.045); });
    for (const s of seats) for (const f of [s.boss, ...s.members]) if (f.搬) { 传.去(f, f.搬); f.搬 = null; }
  }

  stage.onPick = (f) => onPick(f.groupId, f.person.name);
  stage.onHover = (f) => { point.at(f); seats.forEach((s) => s.el.classList.toggle('hover', !!f && s.g.id === f.groupId)); };
  牌层.addEventListener('click', (e) => { const b = e.target.closest('.seat'); if (b) onPick(b.dataset.id); });

  镜.好了 = true;
  syncRoster(!drop);
  document.fonts?.ready.then(() => { 名宽 = 量名(); 排(false); });
  传.热身(台地); // 门和流光的着色先编好：头一回传送才不卡
  return {
    setSpeaker, raise, cheer, eager, syncAll, syncRoster, frame: () => 排(false), 停住: stage.停住,
    dispose() { 传.dispose(); stage.dispose(); 地层.remove(); 牌层.remove(); host.classList.remove('venue'); },
    get speaker() { return speaker; }, get 位() { return 位; }, get 忙() { return 传.动着 || 滑着 < 1; }, get 滚() { return 滚; },
    seats, stage, 传, 台地, 小人地,
    where: (id) => { const s = 座of(id); return s && stage.screenOf(s.boss); },
  };
}

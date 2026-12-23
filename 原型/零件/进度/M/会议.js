// 3D 的会场：在工作的组 5 组以上围成马蹄形坐一圈（开口朝你——镜头就是你的座位），1～4 组排成一排、发言台在后面（摆法.js）；组员站在各自组长身后。
// 圈中间是台子（拍板的那块光圈）：点开哪组的项目看板，他从座位直线走到台上、越走越大；关掉看板直线走回座位、越走越小。
// 每个工作分类在地上有一片很淡的分区（分区.js），分区中线上一块圆牌（圆牌.js）：外圈是这一类的进度（和侧栏卡片的环同色同算法），中间写分类名（用户 11-07，名字最多 4 个字）；座位底下一圈这组的颜色，同时是这组的进度环：做完几成就亮几成（用户 11-07），人上台了座位就空着亮着。
// 在工作的组变了（syncRoster）：新来的从天上落进座位，走了的消失，其余的人走到新座位，镜头慢慢跟过去。
// 工作分类看 model.lines（真数据里会变；quiet 的那类不画分区和圆牌）。组和人可以自带 mood（小人神态）、badge: false（不挂牌子）、stateText。
// 摆法（用户 11-06）：名字牌在组长正下方、不压脚下的圈；组员排成一段弧站在组长背后（屏幕上方），不挡名字牌、彼此不碰；头顶的牌子和头之间留一段固定的空。
// 头顶的牌子和楼层一样四种都挂（用户 11-07）：在动「…」、等你「!」、停了「zz」、做完了「✓」；台上的人不挂。名字牌后面写「做完几项/一共几项」。
// 只管人怎么站、怎么走，不认识「发言顺序」和问题内容；对外：createMeeting(host, model, { onPick(id) }) →
//   setSpeaker(id)    请他上台（台上原来那个走回座位）；id 为空就是台上的人回座位、台上空着
//   happy(id, label)  你定了：台上的人冒出「✓ 你选的」、跳一下
//   raise(id)         有事要你定：他举手（跳一下）
//   cheer(id)         这组做完一项：一组人都跳一下
//   eager(id)         鼠标指着侧栏里这组的卡片：组长原地一下一下地蹦，像举手想发言（只是指着，不算请上台）；id 为空就停
//   syncAll()         状态变了：头顶的牌子、醒着还是打瞌睡、座位牌、进度环
//   syncRoster()      在工作的组变了（model.groups）：重新排座位
//   frame(opts)       按格子取景；where(id) 那个组长在屏幕上的位置（测试用）
//   dispose()         收摊：不画了（换成极简时）
import { CSS2DObject } from 'three/addons/CSS2DRenderer.js';
import { PALETTE } from '../../../办公楼/figure.js';
import { setupStage, LEAD } from './stage.js';
import { current, counts, progress, stateOf, lineStats, lead } from './model.js';
import { layoutFor, onGround, shapeAt, tightFor, SPOT_R, ZONE_IN } from './摆法.js';
import { badgeR } from './圆牌摆位.js';
import { spreadTags } from './名字牌让位.js';
import { createFigureBlocks } from './小人占位.js';
import { createZone } from './分区.js';
import { createBadge } from './圆牌.js';
import { esc } from './shell.js';

// 镜头照 G：长焦（透视平、不夸张），高低跟着这块 3D 区的形状——宽的低（约 35°），方的 49°，竖的 60°（用户 11-06：拉长圈会变形，不用）
const FOV = 20, ELEV0 = 0.68; // ELEV0：一开始（还没量格子）和分座位时按的镜头高低
const elevFor = (w, h) => { const r = w / (h || 1); return r >= 1.3 ? 0.62 : r >= 1 ? 0.85 - (0.23 * (r - 1)) / 0.3 : r > 0.56 ? 1.05 - (0.2 * (r - 0.56)) / 0.44 : 1.05; };
const SEAT = 0.6, HERO = 1.05, MEMBER = 0.38; // 坐着的组长、台上的组长、组员多大
const RING_IN = SPOT_R - 0.14; // 脚下进度环的里沿（外沿是 SPOT_R；台上那组按光圈放大）
const RING_DIM = 0.2, RING_LIT = 0.75; // 进度环没做的那段、做完的那段多亮
const STEP = 1.4; // 走路一步多远（和拍板一样：快）
const TAG_GAP_PX = 4;     // 名字牌离圈的最低点多远（屏幕上的像素）
const BADGE_GAP_PX = 8;   // 头顶的牌子离头顶的轮廓多远（屏幕上的像素）
const GENTLE = 8; // 这么多组以内，名字牌只在真盖到别组的人时才为小人挪（摆法.js 的圈也是这个数以内不变）
const DENSE = 10, DENSE_H = 620, EACH_W = 70; // 名字牌缩一号、名字收短：8 组起平均每组分不到 EACH_W 宽，或多于 DENSE 组、会场又比 DENSE_H 矮
const TALL = 26; // 多于 DENSE 组时取景更紧，最上排高个子的头和头顶牌子会顶到「在等你」那一叠，多空这么多
const EAGER_HOP = 0.5, EAGER_REST = 0.1; // 想发言时一下蹦多高、落地后歇多久再蹦（一下约 0.75 秒；坐着的人只有 0.7 倍大，蹦低了看不出来）
const STATUS = { moving: 'working', need: 'waiting', stuck: 'idle', done: 'done' };
const css = getComputedStyle(document.documentElement);
const tok = (name) => css.getPropertyValue(name).trim();

// headroom：顶上空出多少像素给叠在上面的东西（人不会被「在等你」那一叠压着；地面照样铺满）
// spread：名字牌挤在一起时往下错开、出画面的往回收（真数据里项目多、名字长）。会场又窄又高时不写也开，名字牌还缩一号
// drop：一开场人从天上落进座位（从极简换回来时）；不写就直接坐好
export function createMeeting(host, model, { onPick, headroom = 0, spread = false, drop = false }) {
  const stage = setupStage(host, { fov: FOV, eye: [0, Math.sin(ELEV0) * 14, Math.cos(ELEV0) * 14], look: [0, 0.3, 0] });
  const { THREE, scene } = stage;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const order = () => model.lines.flatMap((l) => model.groups.filter((g) => g.line === l.id)); // 同一工作分类挨着坐
  // 会场有多挤（摆法.js）。会场一下变窄、变宽时，人花两百毫秒滑过去，不跳
  const wantTight = () => tightFor(host.clientWidth, host.clientHeight - headroom), still = matchMedia('(prefers-reduced-motion: reduce)');
  let tight = 0, framed = false;
  const seatNow = () => layoutFor(order(), { eye: stage.camera.position, elev: ELEV0, ...shapeAt(tight) });
  let L = seatNow(); // 现在的摆法

  // —— 发言台：地上的光圈，颜色跟着台上的人 ——
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.75, 64), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.22, depthWrite: false }));
  disc.rotation.x = -Math.PI / 2; disc.position.y = 0.004;
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.77, 0.83, 64), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false }));
  halo.rotation.x = -Math.PI / 2; halo.position.y = 0.006;
  disc.renderOrder = halo.renderOrder = -1.5; // 分区（-2）上面、圆牌（-1）下面：窄会场里圆牌挨着台子，那圈线从它底下过
  scene.add(disc, halo);
  const discColor = new THREE.Color(tok('--ink')), discTarget = discColor.clone();
  let stageOn = 0; // 台上有人 1、空着 0（渐变）

  // —— 每个工作分类一片分区：地上一块很淡的底 + 中线上一块圆牌（圆牌.js；位置摆法.js 给，定死不动：不躲人，人蹦它也不跟着跳） ——
  // 圆牌画在 3D 里（人走过时挡住它）；同一个地方再放一块看不见的网页块，只给读屏和测试用（写着名字和几成）
  const BADGE_PX = 84; // 圆牌直径（用户 11-07 加大：字和外圈之间宽松点）
  const badgeColors = { white: tok('--white'), ink: tok('--ink'), go: tok('--st-working'), font: tok('--font') }; // 绿：和侧栏卡片的环一样
  let zones = [], zonesKey = null;
  function buildZones() {
    const key = JSON.stringify(model.lines);
    if (key === zonesKey) return;
    zonesKey = key;
    for (const a of zones) { a.vis?.dispose(); a.badge.dispose(); scene.remove(a.label); a.el.remove(); }
    zones = model.lines.map((l) => {
      const el = document.createElement('div'); el.className = 'ln'; el.setAttribute('role', 'img');
      el.innerHTML = `${esc(l.name)}<span class="tip"></span>`;
      const label = new CSS2DObject(el);
      scene.add(label);
      const badge = createBadge(THREE, scene, l.name, { px: BADGE_PX, colors: badgeColors });
      return { l, el, label, badge, shape: null, vis: null, dn: 0, p: 0, want: [0, 0] };
    });
  }

  // —— 脚下的进度环：底下一整圈淡的，上面亮的一段从正前方（名字牌那边）起顺时针走到做完几成 ——
  const flat = (m) => { m.rotation.x = -Math.PI / 2; scene.add(m); return m; };
  const ringMat = (color) => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false });
  const arcGeo = (p) => { const len = Math.max(0.001, p) * Math.PI * 2; return new THREE.RingGeometry(RING_IN, SPOT_R, 48, 1, (3 * Math.PI) / 2 - len, len); };
  function makeRing(color) {
    const back = flat(new THREE.Mesh(new THREE.RingGeometry(RING_IN, SPOT_R, 48), ringMat(color)));
    const front = flat(new THREE.Mesh(arcGeo(0), ringMat(color)));
    back.position.y = 0.005; front.position.y = 0.006;
    return { back, front, p: 0, target: 0, drawn: 0 };
  }

  // —— 座位：只给在工作的组建（地上一圈这组的颜色兼进度环、组长、组员、名字牌按钮）。
  //     今天没开工的组整个拿走、回来时重新建（用户 11-07）：场上不留看不见的人——藏起来的人照样挡鼠标、每帧照样在动 ——
  const seats = [];
  // 一组里画出来的人：组长，加最多 3 个组员。人来人走只动那一个，别的原地不动（新来的记 fresh，重排时落下来）
  function cast(s) {
    const g = s.g, old = new Map(s.boss ? [s.boss, ...s.members].map((f) => [f.person.name, f]) : []);
    const [boss, ...members] = [lead(g), ...g.people.filter((p) => !p.lead).slice(0, 3)].map((p, k) => {
      let f = old.get(p.name);
      if (f) {
        old.delete(p.name);
        if (f.person.look[1] !== p.look[1]) { const { hex } = PALETTE[p.look[1]]; f.body.material.color.set(hex); f.body.material.emissive.set(hex); }
        if (f.lead !== !k) f.size = k ? MEMBER : SEAT;
      } else {
        f = stage.make({ look: p.look, lead: !k });
        f.size = k ? MEMBER : SEAT; f.fresh = true;
      }
      f.person = p; f.lead = !k; f.groupId = g.id;
      if (k) { f.badge.visible = false; f.badgeEl.hidden = true; } else f.badge.center.set(0.5, 1); // 牌子按底边挂
      return f;
    });
    for (const f of old.values()) { stage.remove(f); tops.delete(f); }
    s.boss = boss; s.members = members;
  }
  function makeSeat(g) {
    const color = tok(`--c-${g.color}`);
    const ring = makeRing(color);
    const el = document.createElement('button');
    el.className = 'seat'; el.dataset.id = g.id;
    el.style.setProperty('--g', `var(--c-${g.color})`);
    const label = new CSS2DObject(el);
    label.center.set(0.5, 0); // 每一帧按屏幕摆到组长正下方（placeTags）
    scene.add(label);
    const s = { g, pos: V(0, 0, 0), yaw: 0, crewK: 1, rim: SPOT_R, boss: null, members: [], ring, el, label };
    cast(s);
    return s;
  }
  function dropSeat(s) {
    for (const f of [s.boss, ...s.members]) { stage.remove(f); tops.delete(f); }
    scene.remove(s.ring.back, s.ring.front, s.label);
    for (const m of [s.ring.back, s.ring.front]) { m.geometry.dispose(); m.material.dispose(); }
    s.el.remove();
    seats.splice(seats.indexOf(s), 1);
  }
  const seatOf = (id) => seats.find((s) => s.g.id === id);

  // —— 大小：只看离发言台多远（越近越大，台上最大）。走回座位的人按两倍远算、只缩不长，一离台就变小 ——
  const sizeAt = (p) => {
    const k = Math.min(1, Math.max(0, 1 - Math.hypot(p.x - L.stage.x, p.z - L.stage.z) / L.reach));
    const seat = SEAT * (L.size ?? 1); // 组太多时坐着的人缩一点（摆法.js），上了台还是原来那么大
    return seat + (HERO - seat) * k * k * (3 - 2 * k);
  };
  // 名字牌按屏幕摆：左右对准座位中心，上边缘在脚下那圈最低点下面一点（镜头斜着看，在地上往前挪会被透视带歪）
  const ray = new THREE.Raycaster(), ground = new THREE.Plane(V(0, 1, 0), 0), _q = V(0, 0, 0), _n = new THREE.Vector2();
  const px = (v) => { _q.copy(v).project(stage.camera); return [((_q.x + 1) / 2) * host.clientWidth, ((1 - _q.y) / 2) * host.clientHeight]; }; // 地上一点在这块画面里的像素位置
  const RIM = Array.from({ length: 24 }, (_, i) => [Math.cos((i / 24) * Math.PI * 2), Math.sin((i / 24) * Math.PI * 2)]); // 单位圆，乘上这个座位的 rim
  // 别组组长的脸、身子和头顶的「!」「✓」挪不动，名字牌挤在一起时先给它们占着位（小人占位.js）
  const figureBlocks = createFigureBlocks(THREE, stage.camera, (s) => (s.boss.root.scale.x / (s.boss.size || 1)) * sizeAt(s.pos));
  let tagInput = ''; // 上一帧摆牌子用的输入：没变就不重排（挤的时候要试很多位置）
  function placeTags() {
    const h = host.clientHeight || 1, spots = [], small = wantTight() > 0, apart = spread || small;
    // 会场又窄又高，或组多、会场又小：名字牌缩一号（样子见 m.css）
    const n = seats.length, packed = (n >= GENTLE && host.clientWidth < n * EACH_W) || (n > DENSE && h < DENSE_H);
    host.toggleAttribute('data-dense', small || (spread && packed));
    host.toggleAttribute('data-bare', spread && packed && n > DENSE); // 组还多：连「2/4」也收起来，脚下那圈已经在说
    // 组多：长名字截短（收到多宽见 真数据.css），停上去看得到全名
    if (spread) host.toggleAttribute('data-crowded', seats.length > GENTLE);
    for (const s of seats) {
      _q.copy(s.pos).project(stage.camera);
      const cx = _q.x;
      let low = 1;
      for (const [dx, dz] of RIM) { _q.set(s.pos.x + dx * s.rim, 0, s.pos.z + dz * s.rim).project(stage.camera); low = Math.min(low, _q.y); }
      _n.set(cx, low - (2 * TAG_GAP_PX) / h);
      const x = ((_n.x + 1) / 2) * host.clientWidth, y = ((1 - _n.y) / 2) * h;
      if (apart) {
        const name = s.el.querySelector('b'), full = name && name.scrollWidth > name.clientWidth ? s.g.name : '';
        if (s.el.title !== full) s.el.title = full;
        spots.push({ s, id: s.g.id, x, y, w: s.el.offsetWidth, h: s.el.offsetHeight, last: s.nudge });
      }
      ray.setFromCamera(_n, stage.camera);
      if (ray.ray.intersectPlane(ground, _q)) s.label.position.copy(_q);
    }
    if (!apart) { // 又宽回来了：挪过的名字牌都放回原处
      if (tagInput) for (const s of seats) { s.nudge = undefined; s.el.style.margin = ''; }
      tagInput = '';
      return;
    }
    const W = host.clientWidth, gentle = seats.length <= GENTLE;
    const blocks = figureBlocks(seats.filter((s) => s.g.id !== speaker), W, h, { exact: gentle, gap: BADGE_GAP_PX });
    const at = (t) => [t.id, Math.round(t.x), Math.round(t.y), t.w], box = (b) => [Math.round(b.l), Math.round(b.t), Math.round(b.r)];
    const input = JSON.stringify([W, spots.map(at), blocks.map(box)]);
    if (input === tagInput) return;
    tagInput = input;
    for (const [{ s }, move] of spreadTags(spots, blocks, W, { gentle })) {
      s.nudge = move;
      const [dx, dy] = move.map(Math.round);
      const margin = dy || dx ? `${dy}px 0 0 ${dx}px` : '';
      if (s.el.style.margin !== margin) s.el.style.margin = margin;
    }
  }
  // 头顶的牌子：按屏幕摆——牌子底边在头顶轮廓（从斜上方看，方块的顶面、圆球的上沿都比头顶那一点高）上面 BADGE_GAP_PX
  const _v = V(0, 0, 0), _w = V(0, 0, 0);
  const tops = new Map(); // 组长 → 身体上半截的顶点（第一次用时取一次）
  function topVerts(f) {
    if (tops.has(f)) return tops.get(f);
    const out = [];
    f.root.updateMatrixWorld(true);
    f.hopper.traverse((o) => {
      if (!o.isMesh || o.material?.transparent) return;
      const a = o.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) if (a.getY(i) > 0) out.push([o, i]);
    });
    tops.set(f, out);
    return out;
  }
  function placeBadge(s) {
    const f = s.boss, h = host.clientHeight || 1, sc = f.root.scale.y || 1;
    let top = -1;
    for (const [o, i] of topVerts(f)) { _v.fromBufferAttribute(o.geometry.attributes.position, i).applyMatrix4(o.matrixWorld).project(stage.camera); top = Math.max(top, _v.y); }
    const want = top + (2 * BADGE_GAP_PX) / h; // 屏幕上想挂到的高度
    f.hopper.getWorldPosition(_w);
    const y0 = _w.y + f.shape.top * sc;
    const a = _v.set(_w.x, y0, _w.z).project(stage.camera).y, b = _v.set(_w.x, y0 + 1, _w.z).project(stage.camera).y;
    f.badge.position.y = f.shape.top + ((want - a) / (b - a || 1)) / sc;
  }
  stage.onFrame((dt, t) => {
    clock = t;
    const to = wantTight();
    if (framed && tight !== to) {
      tight = still.matches || Math.abs(to - tight) < 0.004 ? to : tight + (to - tight) * (1 - Math.exp(-14 * dt));
      frame();
    }
    placeTags();
    for (const s of seats) if (s.boss.badge.visible) placeBadge(s);
    const ef = eagerId && seatOf(eagerId)?.boss;
    if (ef && !ef.jump && !ef.path && t >= eagerNext) ef.hop({ height: EAGER_HOP, onLand: () => { eagerNext = clock + EAGER_REST; } });
    for (const s of seats) {
      const f = s.boss, p = f.root.position;
      const want = f.leaving ? Math.min(f.size, sizeAt(V(p.x * 2, 0, p.z * 2))) : sizeAt(p);
      f.size += (want - f.size) * Math.min(1, dt * 8);
      if (f.leaving && !f.path && !f.jump) f.leaving = false;
      // 人上台了座位亮着一闪一闪；指着侧栏里这组时闪得快
      const r = s.ring, k = speaker === s.g.id ? 1.3 + Math.sin(t * 3) * 0.5 : eagerId === s.g.id ? 1.4 + Math.sin(t * 8) * 0.7 : 1;
      r.back.material.opacity = Math.min(1, RING_DIM * k); r.front.material.opacity = Math.min(1, RING_LIT * k);
      r.p += (r.target - r.p) * (1 - Math.exp(-2.5 * dt));
      if (Math.abs(r.p - r.drawn) > 0.002) { r.drawn = r.p; r.front.geometry.dispose(); r.front.geometry = arcGeo(r.p); }
    }
    discColor.lerp(discTarget, 1 - Math.exp(-6 * dt));
    disc.material.color.copy(discColor); halo.material.color.copy(discColor);
    const k = (t * 0.7) % 1;
    // 台上没人时光圈照样一圈圈往外扩，颜色和分区一样淡（用户 11-07）
    stageOn += ((speaker ? 1 : 0) - stageOn) * (1 - Math.exp(-6 * dt));
    halo.scale.setScalar(1 + k * 0.35);
    halo.material.opacity = (0.12 + 0.43 * stageOn) * (1 - k); disc.material.opacity = 0.05 + 0.17 * stageOn;
    // 圆牌：外圈慢慢转到新的长度；每帧按镜头摆（镜头会慢慢移）。小格子地上放不下，和网页块一样藏起来
    const small = !!host.closest('.small');
    // 马蹄形里几块圆牌按屏幕上看着的离台边一样远（圆牌摆位.js），慢慢挪过去，不跟着跳
    const arcs = small ? [] : zones.filter((a) => a.shape?.kind === 'arc');
    if (arcs.length) {
      const hr = host.getBoundingClientRect();
      const tags = seats.map((s) => { const r = s.el.getBoundingClientRect(); return { left: r.left - hr.left, right: r.right - hr.left, top: r.top - hr.top, bottom: r.bottom - hr.top }; });
      for (const a of arcs) {
        const phi = (a.shape.a0 + a.shape.a1) / 2;
        const r = badgeR({ px, phi, rIn: ZONE_IN, rSide: L.labelR, rMax: L.labelR * 1.6, radius: BADGE_PX / 2 + 6, tags, wide: L.wide, deep: L.deep });
        a.r = a.r == null ? r : a.r + (r - a.r) * (1 - Math.exp(-6 * dt));
        onGround(a.shape.labelAt, phi, a.r, L.wide, L.deep);
        a.label.position.copy(a.shape.labelAt); // 读屏和测试用的网页块跟着
      }
    }
    for (const a of zones) {
      a.badge.visible = !!a.shape && !small;
      if (!a.shape || small) continue;
      const e = 1 - Math.exp(-2.5 * dt);
      a.dn += (a.want[0] - a.dn) * e; a.p += (a.want[1] - a.p) * e;
      a.badge.set(a.dn, a.p);
      a.badge.place(stage.camera, a.shape.labelAt, host.clientHeight - headroom);
    }
  });

  // —— 状态：头顶的牌子、做这一项的组员醒着、座位牌、进度环 ——
  function sync(s) {
    const g = s.g, st = stateOf(g), c = current(g), { done, total } = counts(g);
    s.boss.setStatus(g.mood ?? STATUS[st]);
    const showBadge = speaker !== g.id && g.badge !== false; // 台上的人不挂牌子：侧栏的项目看板里写着
    s.boss.badge.visible = showBadge; s.boss.badgeEl.hidden = !showBadge;
    s.members.forEach((f) => f.setStatus(f.person.mood ?? (st === 'moving' && c && !c.who.includes(f.person.name) ? 'idle' : STATUS[st])));
    s.el.dataset.state = st;
    s.el.classList.toggle('speaking', speaker === g.id);
    const said = g.stateText ?? { need: '在等你', stuck: '停了', moving: '在动', done: '做完了' }[st];
    s.el.setAttribute('aria-label', `请 ${g.floor} ${g.name} 上台：${said}，${total ? `总计划 ${total} 项做完 ${done} 项` : '还没有总计划'}${c ? `，正在做 ${c.t}` : ''}`);
    s.el.innerHTML = `<small>${g.floor}</small><b>${esc(g.name)}</b>${total ? `<i>${done}/${total}</i>` : ''}`; // 没有总计划就不写几分之几
    s.ring.target = progress(g);
  }
  function syncAll() {
    seats.forEach(sync);
    for (const a of zones) {
      if (!a.shape) continue;
      // 和侧栏卡片的环一样算：做完的项实心，每组正在做的那一项整段淡色
      const { groups, done, total, p } = lineStats(model.groups, a.l.id), doing = groups.filter((g) => current(g)).length;
      const dn = total ? done / total : 0, on = total ? (done + doing) / total : 0;
      a.want = [dn, on];
      a.el.dataset.done = dn; a.el.dataset.p = p;
      a.el.setAttribute('aria-label', `${a.l.name}：做完 ${done}/${total} 项，${Math.round(p * 100)}%`);
      a.el.querySelector('.tip').textContent = `${a.l.name} ${Math.round(p * 100)}% · 做完 ${done}/${total} 项`;
    }
  }

  // —— 换人：台上的人直线走回座位，被请的人直线走上台。两条线只在台上碰头；
  //     万一走得太近，走回座位的人原地停下让行，等上台的人过去再走（拍板的规矩） ——
  let speaker = null, swapping = 0;
  function setSpeaker(id) {
    if (id === speaker) { if (id) seatOf(id)?.boss.react(); return; } // id 为空：请台上的人回座位，台上空着
    const me = ++swapping;
    const out = speaker && seatOf(speaker), up = seatOf(id);
    speaker = id;
    if (out) { out.boss.leaving = true; giveWay(out, up?.boss, me); }
    if (up) { up.boss.leaving = false; stage.walkVia(up.boss, [L.stage], { step: STEP, face: 0 }); discTarget.set(tok(`--c-${up.g.color}`)); }
    else discTarget.set(tok('--ink')); // 台上空着：和分区一样的灰
    seats.forEach(sync);
  }
  async function giveWay(s, upFig, me) {
    const f = s.boss;
    stage.walkVia(f, [s.pos], { step: STEP, face: s.yaw });
    f.held = []; // 停下来时还没走的那几步
    while (me === swapping && (f.path || f.held.length)) {
      const tooClose = upFig && (upFig.path || upFig.jump) && f.root.position.distanceTo(upFig.root.position) < (f.size + upFig.size) * 0.6;
      // 停：只留正在跳的这一步（跳到一半不能把路清空），落地就站住
      if (tooClose && !f.held.length && f.path?.length > 1) { f.held = f.path.slice(1); f.path = f.path.slice(0, 1); }
      else if (!tooClose && f.held.length) { f.path = [...(f.path || []), ...f.held]; f.held = []; }
      await wait(60);
    }
    // 被新的换人打断时：这一次让行作废，但人总要回到座位上
    if (me !== swapping && speaker !== s.g.id && !f.path) stage.walkVia(f, [s.pos], { step: STEP, face: s.yaw });
  }

  // 你定了：台上的人冒出「✓ 你选的」，开心地跳一下
  function happy(id, label) {
    const f = seatOf(id)?.boss;
    if (!f) return;
    f.react();
    const el = document.createElement('div'), inner = document.createElement('span');
    inner.className = 'done-bubble'; inner.textContent = `✓ ${label}`;
    el.append(inner);
    const o = new CSS2DObject(el);
    o.center.set(0.5, 1);
    o.position.set(f.root.position.x, f.shape.top * f.root.scale.y + 0.35, f.root.position.z);
    scene.add(o);
    setTimeout(() => { scene.remove(o); el.remove(); }, 1700);
  }
  // 鼠标指着侧栏里这组的卡片：组长一下一下地蹦，座位牌亮起来
  let eagerId = null, eagerNext = 0, clock = 0;
  function eager(id) {
    eagerId = id || null;
    seats.forEach((s) => s.el.classList.toggle('eager', s.g.id === eagerId));
  }
  const raise = (id) => seatOf(id)?.boss.hop({ height: 0.4 });
  const cheer = (id) => { const s = seatOf(id); if (!s) return; s.boss.react(); s.members.forEach((f) => f.hop({ height: 0.3 })); };

  // 小人身子最宽的地方：离正中多远、在多高（大小是 1 时；他转来转去、一呼一吸都不超出它）
  const girths = new WeakMap();
  function girth({ body: { geometry } }) {
    if (!girths.has(geometry)) {
      const a = geometry.attributes.position;
      let most = 0, at = 0;
      for (let i = 0; i < a.count; i++) { const r = Math.hypot(a.getX(i), a.getZ(i)); if (r > most) { most = r; at = i; } }
      girths.set(geometry, [most * 1.02, a.getY(at)]);
    }
    return girths.get(geometry);
  }
  // —— 取景：所有座位（连组员和名字牌）+ 台上的人（连头顶）都进画面 ——
  function frame(opts = {}) {
    if (!framed) { framed = true; tight = wantTight(); } // 刚打开：直接站好
    squeeze();
    if (!opts.smooth) for (const a of zones) a.r = null; // 会场变了大小：圆牌直接到新地方，慢慢挪会飘在台子边上
    const c = L.stage, pts = [V(c.x, HERO * 1.9, c.z), V(c.x - 0.8, 0, c.z + 0.9), V(c.x + 0.8, 0, c.z + 0.9), ...L.span];
    for (const a of zones) if (a.shape) pts.push(a.shape.labelAt.clone().add(V(0, 0, 0.45)), a.shape.labelAt.clone().add(V(0, 0, -0.45))); // 圆牌上下沿
    for (const a of zones) if (a.shape?.kind === 'bar') pts.push(V(a.shape.x0, 0, a.shape.z), V(a.shape.x1, 0, a.shape.z)); // 一排时分区的两头
    const rims = [], body = (f, at, k) => { const [half, y] = girth(f); rims.push({ at: V(at.x, y * k, at.z), half: half * k }); }; // 身子、脚下的圈、名字牌：站在最边上也不切掉半个
    for (const s of seats) {
      rims.push({ at: s.pos, half: s.rim, px: spread ? 0 : s.el.offsetWidth / 2 }); // spread 时名字牌出了画面会自己往里挪，不为它把人缩小
      body(s.boss, s.pos, LEAD * sizeAt(s.pos)); for (const f of s.members) body(f, f.home, f.size);
      pts.push(s.pos.clone().add(V(0, 0, s.rim + 0.9))); // 名字牌挂在圈下面，多留一截
      pts.push(s.pos.clone().add(V(0, 1.0, 0)));          // 组长头顶和牌子
      for (const f of s.members) pts.push(f.home.clone(), f.home.clone().add(V(0, 0.6, 0)));
    }
    const top = headroom && headroom + (seats.length > DENSE ? TALL : 0);
    // 台子永远对准会场正中：和「在等你」那一叠、话筒同一条中线，哪边多几个组员都不偏。又窄又高时两边多留一点
    stage.frame(pts, { margin: 0.06 + 0.05 * tight, centered: true, rims, elev: elevFor, top, ...opts });
  }

  // —— 会场变窄变宽：马蹄形跟着收、拉。人、脚下的圈、分区平着滑过去，不跳；正在走的那个，没走完的路一起挪 ——
  function squeeze() {
    const to = seatNow();
    if (to.kind !== 'arc' || L.kind !== 'arc' || Math.abs(to.wide - L.wide) + Math.abs(to.deep - L.deep) < 0.002) return;
    L = to;
    const slide = (f, p, face) => {
      const dx = p.x - f.home.x, dz = p.z - f.home.z;
      for (const v of new Set([f.root.position, f.jump?.from, f.jump?.to, ...(f.path ?? []), ...(f.held ?? [])])) if (v) { v.x += dx; v.z += dz; }
      f.home.copy(p); f.baseYaw = face;
    };
    for (const s of seats) {
      const at = L.seats.get(s.g.id);
      if (!at) continue;
      s.pos.copy(at.pos); s.yaw = at.yaw;
      for (const m of [s.ring.back, s.ring.front]) { m.position.x = at.pos.x; m.position.z = at.pos.z; }
      if (speaker !== s.g.id) slide(s.boss, at.pos, at.yaw); // 台上的人不动
      s.members.forEach((f, k) => slide(f, at.crew[k], at.yaw));
    }
    scene.updateMatrixWorld(); // 这一帧还没画：先算好新位置，头顶的牌子才跟得上
    drawZones();
  }
  function drawZones() {
    for (const a of zones) {
      a.vis?.dispose();
      a.shape = (!a.l.quiet && L.lines.find((x) => x.line === a.l.id)) || null;
      a.vis = a.shape && createZone(THREE, scene, a.shape, { color: tok('--ink'), opacity: 0.045 });
      a.label.visible = !!a.shape;
      if (a.shape) a.label.position.copy(a.shape.labelAt);
    }
  }

  // —— 在工作的组变了：重新排座位、重画分区。first：刚打开页面，人直接站到位 ——
  // 新来的从天上落进座位；走了的整个拿走；其余的人（连台上的）走到新位置；镜头慢慢跟过去
  function syncRoster(first = false) {
    tagInput = ''; // 座位换过了，名字牌重排一遍
    buildZones();
    L = seatNow();
    swapping++; // 正在让行的人作废让行（不然他让完会接着走回老座位），下面直接走去新座位
    if (speaker && !L.seats.has(speaker)) speaker = null; // 台上那组今天不在工作了
    disc.position.set(L.stage.x, 0.004, L.stage.z); halo.position.set(L.stage.x, 0.006, L.stage.z);
    for (const s of [...seats]) if (!L.seats.has(s.g.id)) dropSeat(s);
    const fresh = new Set();
    for (const id of L.seats.keys()) if (!seatOf(id)) { const s = makeSeat(model.byId(id)); seats.push(s); fresh.add(s); }
    for (const s of seats) {
      if (!fresh.has(s)) cast(s);
      const at = L.seats.get(s.g.id), was = !fresh.has(s);
      s.pos.copy(at.pos); s.yaw = at.yaw; s.rim = at.rim;
      // 只有一组时他站在台上：环放大到台上光圈那么大
      for (const m of [s.ring.back, s.ring.front]) { m.position.x = at.pos.x; m.position.z = at.pos.z; m.scale.setScalar(s.rim / SPOT_R); }
      const go = (f, to, face) => {
        const born = first || !was || f.fresh;
        f.fresh = false;
        if (born) { f.placeAt(to.x, to.z, face); f.home.copy(to); if (!first) stage.drop(f, to.x, to.z); }
        else stage.walkVia(f, [to], { step: STEP, face });
      };
      if (speaker === s.g.id) go(s.boss, L.stage, 0); else go(s.boss, at.pos, at.yaw);
      s.members.forEach((f, k) => { f.size = MEMBER * at.crewK; go(f, at.crew[k], at.yaw); });
    }
    drawZones();
    syncAll();
    frame({ smooth: !first });
  }

  stage.onPick = (f) => onPick(f.groupId);
  let overFig = null;
  stage.onHover = (f) => { overFig = f; seats.forEach((s) => s.el.classList.toggle('hover', !!f && s.g.id === f.groupId)); };
  // 鼠标指着圆牌（没被人挡着时）：冒出分类名和精确的几成（网页块不接鼠标，免得挡住点人，所以自己算离圆心多远）
  host.addEventListener('pointermove', (e) => {
    const r = host.getBoundingClientRect();
    for (const a of zones) {
      let on = false;
      if (a.shape && !overFig) { const [x, y] = px(a.shape.labelAt); on = Math.hypot(e.clientX - r.left - x, e.clientY - r.top - y) <= BADGE_PX / 2; }
      a.el.classList.toggle('on', on);
    }
  });
  host.addEventListener('pointerleave', () => zones.forEach((a) => a.el.classList.remove('on')));
  host.addEventListener('click', (e) => { const b = e.target.closest('.seat'); if (b) onPick(b.dataset.id); });

  syncRoster(!drop);
  return {
    setSpeaker, happy, raise, cheer, eager, syncAll, syncRoster, frame, dispose: stage.dispose,
    get speaker() { return speaker; },
    get layout() { return L; }, // 现在的摆法（测试用）
    seats, stage, // stage 只给测试用
    badges: () => zones.filter((a) => a.shape).map((a) => ({ name: a.l.name, want: a.want, shown: a.badge.shown, at: a.shape.labelAt })), // 测试用
    where: (id) => { const s = seatOf(id); return s && stage.screenOf(s.boss); },
  };
}

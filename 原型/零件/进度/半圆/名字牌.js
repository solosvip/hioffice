// 挂在小人身上的两样牌子，每一帧按镜头算好挂在哪：
//   名字牌      只有组长有。左右对准座位中心，上边缘在脚下那圈最低点下面一点。会场挤了先互相让位（名字牌让位.js），
//               再缩一号、截短长名字、收起「2/4」（样子见 m.css、真数据.css）。底下正中浮着话筒的，绕开它
//   头顶的牌子  组长的底边在头顶轮廓上面一点。组员的小一号（样子见 m.css 的 .mini），贴在头顶靠外那个角上，像头像上的小红点：
//               挂在头顶正上方的话，正好盖住站在他身后那个组员的脸。那个角会盖到别组的名字牌、组长的牌子、别人的脸或另一块小牌时，
//               换里侧的角，再不行换别处（下面 几处；组多的时候才会碰上），实在躲不开名字牌、组长的牌子就垫到它们底下
// createTags(host, stage, { spread, sizeAt, tight, foot, roof }) → {
//   clear(seats)           名字牌挂在原处，碰不碰得到底下的话筒：取景时问（stage.js），碰得到就整屋人往上让
//   over(seats)            坐定以后，谁的头（连牌子）顶进顶上那一叠了，最多顶进去多少像素；没有是负数。也是取景时问
//   place(seats, speaker)  每帧调；speaker 是台上那组，他的座位空着，别人的名字牌不用躲
//   badges(seats)          每帧调：头顶牌子露着的挂好。组长的先挂，组员的躲着它
//   top(f)                 他头顶（挂着牌子的算到牌子）和脚底在这块画面里的哪 { x, y, foot }，像素。指着他冒的小条照它摆（指着.js）
//   renew()                座位换过了，下一帧重排一遍 }
// spread 见 会议.js；sizeAt(p) 站在那儿的组长多大；tight() 会场现在有多挤（摆法.js）；foot() 话筒从会场底边往上占多少像素，没有是 0；
// roof 顶上那一叠 { bottom 底边在哪, wide 最多多宽 }，没有就不写
import { spreadTags } from './名字牌让位.js';
import { createFigureBlocks, createCrown, createTop, createSole, createEyes } from './小人占位.js';
import { girth } from '../N/身量.js';
import { LEAD } from '../M/stage.js';

const TAG_GAP_PX = 4;     // 名字牌离圈的最低点多远（屏幕上的像素）
const BADGE_GAP_PX = 8;   // 头顶的牌子离头顶的轮廓多远（屏幕上的像素）
const BADGE_PX = 32, MINI_PX = 20; // 头顶的牌子多大：组长的（base.css 的 .b-face）、组员的（m.css 的 .mini）
const OUT = 0.7, IN = 0.3; // 组员的牌子圆心：从头顶往外挪身子半宽的几成、往下压几成
// 组员的牌子能挂的几处（圆心离头顶正中：往外几像素、往下几像素，r 是身子半宽），按先后挑：外侧角、里侧角、头顶正中、整块在头顶上面；
// 这四处都碍事（组很多时，后排的人正好在前排名字牌边上）再试：外侧再往外、外侧靠下、里侧靠下
const 几处 = [(r) => [OUT * r, IN * r], (r) => [-OUT * r, IN * r], (r) => [0, IN * r], () => [0, -MINI_PX / 2],
  (r) => [r + MINI_PX / 4, IN * r], (r) => [OUT * r, IN * r + MINI_PX / 2], (r) => [-OUT * r, IN * r + MINI_PX / 2]];
const 眼距 = MINI_PX / 2 + 2, 眼珠 = 3; // 牌子圆心离眼睛中心至少这么远；换到别处时再多留几像素：眼珠会转
const 回来 = 4; // 换了地方以后，原来更靠前的那处要多空出这么多才挪回去：小人一呼一吸、眼珠一转，牌子不能跟着来回跳
const GENTLE = 8; // 这么多组以内，名字牌只在真盖到别组的人时才为小人挪（摆法.js 的圈也是这个数以内不变）
export const DENSE = 10; // 名字牌缩一号、名字收短：GENTLE 组起平均每组分不到 EACH_W 宽，或多于 DENSE 组、会场又比 DENSE_H 矮
const DENSE_H = 620, EACH_W = 70;
const FULL_W = 170;       // 缩了一号的名字牌写全名、带「几项/几项」大约这么宽
const MIC_HALF = 144; // 话筒说得最长时 272 宽，两边各空 8，这是一半
const TAG_HALF = 48, TAG_H = 30; // clear 用的牌子大小（半宽；高 28 加让位要的 2 像素空）：按估的算，刚打开时样式没定，前后量得不一样，人会跳一下
const EDGE = 12; // 名字牌离画面左右两边至少这么远（名字牌让位.js 同一个数）

export function createTags(host, stage, { spread = false, sizeAt, tight, foot = () => 0, roof = null }) {
  const { THREE, camera } = stage, V = () => new THREE.Vector3();
  const ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), _q = V(), _n = new THREE.Vector2();
  // 单位圆上的 24 个点，乘上这个座位的 rim 就是脚下那圈
  const RIM = Array.from({ length: 24 }, (_, i) => [Math.cos((i / 24) * Math.PI * 2), Math.sin((i / 24) * Math.PI * 2)]);
  // 别组组长的脸、身子和头顶的「!」「✓」挪不动，名字牌挤在一起时先给它们占着位（小人占位.js）
  const figureBlocks = createFigureBlocks(THREE, camera, (s) => (s.boss.root.scale.x / (s.boss.size || 1)) * sizeAt(s.pos));
  let input = ''; // 上一帧摆牌子用的输入：没变就不重排（挤的时候要试很多位置）

  // 名字牌的上沿正中该在画面上哪一点（-1～1）：左右对准座位，在脚下那圈最低点下面一点
  function under(s, h) {
    _q.copy(s.pos).project(camera);
    const cx = _q.x;
    let low = 1;
    for (const [dx, dz] of RIM) { _q.set(s.pos.x + dx * s.rim, 0, s.pos.z + dz * s.rim).project(camera); low = Math.min(low, _q.y); }
    return _n.set(cx, low - (2 * TAG_GAP_PX) / h); // 镜头斜着看，在地上往前挪会被透视带歪，所以按屏幕算
  }
  // 会场又窄又高，或组多、会场又小：名字牌缩一号（样子见 m.css）；组多：长名字截短（收到多宽见 真数据.css）。
  // 只是又窄又高、组不多的不截短（data-roomy）：所有组站成一横排，每张都写全名也放得下
  function dress(seats) {
    const W = host.clientWidth, h = host.clientHeight || 1, small = tight() > 0;
    const n = seats.length, packed = (n >= GENTLE && W < n * EACH_W) || (n > DENSE && h < DENSE_H);
    host.toggleAttribute('data-dense', small || (spread && packed));
    host.toggleAttribute('data-roomy', !packed && n * FULL_W <= W);
    host.toggleAttribute('data-bare', spread && packed && n > DENSE); // 组还多：连「2/4」也收起来，脚下那圈已经在说
    if (spread) host.toggleAttribute('data-crowded', n > GENTLE); // 停上去看得到全名
  }
  function clear(seats) {
    dress(seats);
    const W = host.clientWidth, h = host.clientHeight || 1, line = h - foot();
    return seats.every((s) => {
      const { x, y } = under(s, h), off = (Math.abs(x) * W) / 2; // off：牌子正中离话筒正中多远
      if (((1 - y) / 2) * h + TAG_H <= line) return true; // 整张在话筒上面
      if (off < MIC_HALF + TAG_HALF) return false;
      // 牌子比估的宽（名字长又带进度）：压到话筒、往边上又挪不开，也得往上让。窄的照旧按估的算，人一个像素不动
      const half = s.el.offsetWidth / 2, need = MIC_HALF + half - off + 2; // 往边上挪这么多才离得开话筒
      return need <= 0 || Math.ceil(need / 4) * 4 <= Math.min(half, W / 2 - off - half - EDGE + 1); // 让位一次挪 4 像素（名字牌让位.js）
    });
  }

  function place(seats, speaker) {
    const W = host.clientWidth, h = host.clientHeight || 1, spots = [], apart = spread || tight() > 0, n = seats.length;
    dress(seats);
    for (const s of seats) {
      under(s, h);
      const x = ((_n.x + 1) / 2) * W, y = ((1 - _n.y) / 2) * h;
      if (apart) {
        const name = s.el.querySelector('b'), full = name && name.scrollWidth > name.clientWidth ? s.g.name : '';
        if (s.el.title !== full) s.el.title = full;
        spots.push({ s, id: s.g.id, x, y, w: s.el.offsetWidth, h: s.el.offsetHeight, last: s.nudge });
      }
      ray.setFromCamera(_n, camera);
      if (ray.ray.intersectPlane(ground, _q)) s.label.position.copy(_q);
    }
    if (!apart) { // 又宽回来了：挪过的名字牌都放回原处
      if (input) for (const s of seats) { s.nudge = undefined; s.el.style.margin = ''; }
      input = '';
      return;
    }
    const gentle = n <= GENTLE;
    const blocks = figureBlocks(seats.filter((s) => s.g.id !== speaker), W, h, { exact: gentle, gap: BADGE_GAP_PX });
    const mic = foot();
    if (mic) blocks.push({ l: W / 2 - MIC_HALF, r: W / 2 + MIC_HALF, t: h - mic, b: h });
    const at = (t) => [t.id, Math.round(t.x), Math.round(t.y), t.w], box = (b) => [Math.round(b.l), Math.round(b.t), Math.round(b.r)];
    const now = JSON.stringify([W, h, spots.map(at), blocks.map(box)]);
    if (now === input) return;
    input = now;
    for (const [{ s }, move] of spreadTags(spots, blocks, W, { gentle, H: h })) {
      s.nudge = move;
      const [dx, dy] = move.map(Math.round);
      const margin = dy || dx ? `${dy}px 0 0 ${dx}px` : '';
      if (s.el.style.margin !== margin) s.el.style.margin = margin;
    }
  }

  // 头顶轮廓：从斜上方看，方块的顶面、圆球的上沿都比头顶那一点高
  const _v = V(), _w = V(), crown = createCrown(THREE, camera), topOf = createTop(THREE, camera);
  // 身子半宽在屏幕上是多少像素
  function halfOf(f) {
    f.body.getWorldPosition(_v).applyMatrix4(camera.matrixWorldInverse);
    return (girth(f)[0] * f.root.scale.x * camera.projectionMatrix.elements[0] * host.clientWidth) / (-2 * _v.z);
  }
  // 抬到头顶上：牌子挂的那一点抬到画面里他头顶轮廓那么高（组长的再高一截空），回那一点在画面里的 [x, y]，像素
  function hang(f) {
    const W = host.clientWidth, h = host.clientHeight || 1, sc = f.root.scale.y || 1;
    const want = crown(f) + (f.lead ? (2 * BADGE_GAP_PX) / h : 0); // 屏幕上想挂到的高度
    f.hopper.getWorldPosition(_w);
    const y0 = _w.y + f.shape.top * sc;
    const a = _v.set(_w.x, y0, _w.z).project(camera).y, b = _v.set(_w.x, y0 + 1, _w.z).project(camera).y;
    f.badge.position.y = f.shape.top + ((want - a) / (b - a || 1)) / sc;
    _v.set(_w.x, _w.y + f.badge.position.y * sc, _w.z).project(camera);
    return [((_v.x + 1) / 2) * W, ((1 - want) / 2) * h];
  }
  const square = (x, y, size) => ({ l: x - size / 2, r: x + size / 2, t: y - size / 2, b: y + size / 2 });
  // 两块叠进去多少（多留 more 像素的空）：贴边 1 像素不算
  function cross(a, b, more = 0) {
    const w = Math.min(a.r, b.r) - Math.max(a.l, b.l) + more, h = Math.min(a.b, b.b) - Math.max(a.t, b.t) + more;
    return w > 1 && h > 1 ? w * h : 0;
  }
  const eyes = createEyes(THREE, camera);
  function eyesOf(f) {
    const W = host.clientWidth, h = host.clientHeight || 1;
    return eyes(f).map(([x, y]) => [f, ((x + 1) / 2) * W, ((1 - y) / 2) * h]);
  }
  // 挂在这儿有多碍事，0 是一点不碍：脸最要紧，再是组长的牌子、别组的名字牌、别的小牌。
  // 默认那个角（at 是 0）不为别的小牌、也不为自己的眼睛挪：它本来就在自己眼睛斜上方
  function harm(box, f, s, at, more, around) {
    const x = (box.l + box.r) / 2, y = (box.t + box.b) / 2;
    let bad = 0;
    for (const [who, ex, ey] of around.eyes) if ((who !== f || at) && Math.hypot(ex - x, ey - y) < 眼距 + more + (at ? 眼珠 : 0)) bad += 1e6;
    for (const b of around.big) bad += cross(box, b, more) && 1e4 + cross(box, b, more);
    for (const [t, b] of around.tags) if (t !== s) bad += cross(box, b, more) && 1e2 + cross(box, b, more);
    for (const b of at ? around.small : []) bad += cross(box, b, more) && 1 + cross(box, b, more) / 1e3;
    return bad;
  }
  function pin(s, f, [ax, ay], around) { // (ax, ay) 头顶正中在画面里哪儿
    const r = halfOf(f), side = f.home.x < s.pos.x - 0.01 ? -1 : 1; // 往离组长远的那边是「外」
    const spot = (k) => { const [out, down] = 几处[k](r); return [side * out, down]; };
    const weigh = (k, more = 0) => { const [dx, dy] = spot(k); return harm(square(ax + dx, ay + dy, MINI_PX), f, s, k, more, around); };
    let at = f.pinned ?? 0;
    for (let k = 0; k < at; k++) if (!weigh(k, 回来)) { at = k; break; }
    const now = weigh(at);
    if (now) {
      const all = 几处.map((_, k) => weigh(k)), least = Math.min(...all); // 有空着的就是头一个空着的；都碍事挑最不碍事的
      if (least < now / 2) at = all.indexOf(least); // 好不到一倍就不挪：差一点就换的话，一呼一吸牌子就来回跳
    }
    f.pinned = at;
    const [dx, dy] = spot(at);
    f.badge.center.set(0.5 - dx / MINI_PX, 0.5 - dy / MINI_PX);
    f.rise = Math.max(0, MINI_PX / 2 - dy); // 牌子比头顶高出多少
    const box = square(ax + dx, ay + dy, MINI_PX);
    around.small.push(box);
    // 实在没处躲名字牌、组长的牌子：垫到它们底下（CSS2DRenderer 先照 renderOrder 排层级），项目名和组长的牌子永远看得全
    f.badge.renderOrder = [...around.big, ...around.tags.filter(([t]) => t !== s).map(([, b]) => b)].some((b) => cross(box, b)) ? -1 : 0;
  }
  function badges(seats) {
    const big = [], minis = [];
    for (const s of seats) {
      if (s.boss.badge.visible) {
        const [x, y] = hang(s.boss);
        big.push(square(x, y - BADGE_PX / 2, BADGE_PX));
        s.boss.rise = BADGE_GAP_PX + BADGE_PX;
        s.boss.badge.renderOrder = 0; // 组员升了组长：不再垫底
      }
      for (const f of s.members) if (f.badge.visible) minis.push([s, f]);
    }
    if (!minis.length) return;
    const view = host.getBoundingClientRect();
    const tags = seats.map((s) => {
      const r = s.el.getBoundingClientRect();
      return [s, { l: r.left - view.left, r: r.right - view.left, t: r.top - view.top, b: r.bottom - view.top }];
    });
    const around = { big, tags, small: [], eyes: seats.flatMap((s) => [s.boss, ...s.members].flatMap(eyesOf)) };
    for (const [s, f] of minis) pin(s, f, hang(f), around);
  }
  const sole = createSole(THREE, camera);
  function top(f) {
    const h = host.clientHeight || 1;
    f.hopper.getWorldPosition(_w);
    _w.y += f.shape.top * (f.root.scale.y || 1);
    const x = ((_w.project(camera).x + 1) / 2) * host.clientWidth, y = ((1 - crown(f)) / 2) * h;
    return { x, y: y - (f.badge.visible ? f.rise ?? 0 : 0), foot: ((1 - sole(f)) / 2) * h };
  }

  // 没挂牌子的也照挂着算：牌子挂上摘下，人不能跟着一会儿大一会儿小
  function over(seats) {
    if (!roof) return -1;
    const W = host.clientWidth, h = host.clientHeight || 1;
    const deep = (f, at, yaw, size, up) => {
      if (Math.abs(_q.copy(at).project(camera).x) * W > Math.min(roof.wide, W) + BADGE_PX) return -1; // 站在那一叠旁边，不在它底下
      return roof.bottom + BADGE_GAP_PX / 2 - ((1 - topOf(f, at, yaw, size)) / 2) * h + up;
    };
    return Math.max(...seats.flatMap((s) => [
      deep(s.boss, s.pos, s.yaw, LEAD * sizeAt(s.pos), BADGE_GAP_PX + BADGE_PX), ...s.members.map((f) => deep(f, f.home, s.yaw, f.size, MINI_PX / 2)),
    ]), -1);
  }

  return { clear, over, place, badges, top, renew: () => { input = ''; } };
}

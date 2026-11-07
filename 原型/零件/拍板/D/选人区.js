// 选人区：3D 小人排队，舞台上站着现在要你拍板的那个；点队里的人，他直线走上舞台，舞台上的去队首或队尾。
// 只管人怎么站、怎么走，不管问题内容（内容区的事）；镜头只按自己这一格取景，格子什么形状都装得下。
// 对外：createPeople(host, q, { onPick(id) }) →
//   layout({ out })   队伍顺序变了以后调：人各自走到新位置；out 是换人时从舞台上下来的那个人的 id
//   leave(id, label)  拍完了：舞台上那个人冒出「✓ 你选的」再离开
//   dropIn(id)        新来的：从天上落进队伍
//   react(id)         冲你笑一下
//   setRoom(k)        只用左边 k 那一截取景（卡片浮在右边时）
//   where(id)         那个人在屏幕上的位置（测试用）
import { setupStage } from './stage.js';
import { PALETTE } from '../../../办公楼/figure.js';
import { createLoop } from './路线.js';
import { createLeave } from './离场.js';
import { esc } from './panel.js';

const HERO = { x: -3.3, z: 0.2, size: 1.6 };
const ROW = { x: -3.15, z: 5.6, gap: 0.88, size: 0.56 };
const STEP = 1.4; // 走路一步多远（用户挑的「快」）
const MIN_N = 4; // 取景至少按 4 个人排开算，人少时舞台不会被放得特别大

export function createPeople(host, q, { onPick }) {
  const stage = setupStage(host, { fov: 30, eye: [0, 3.6, 15], look: [0, 0.75, 0.6] });
  const { THREE } = stage;
  const loop = createLoop(THREE, { HERO, ROW });
  const exit = createLeave(stage);
  const figs = new Map();
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // 取景范围：舞台上最大的那个（连头顶）+ 现在这一整排（连脚下的名字牌）；队伍变长变短，镜头慢慢跟过去
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  let room = 1, framedN = 0;
  function reframe(smooth = false) {
    framedN = Math.max(q.size, MIN_N);
    const rowEnd = ROW.x + (framedN - 2) * ROW.gap;
    stage.frame([
      V(HERO.x - 1, 0, HERO.z - 0.9), V(HERO.x + 1, 0, HERO.z - 0.9), V(HERO.x, 2.4, HERO.z),
      V(ROW.x - 0.5, 0, ROW.z + 1), V(rowEnd + 0.5, 0, ROW.z + 1), V(rowEnd + 0.5, 1, ROW.z),
    ], { room, smooth });
  }
  reframe();

  // 每个人的大小只看他离舞台多远；far 是走远了（排在队里）的大小
  stage.onFrame((dt) => {
    for (const f of figs.values()) {
      if (!f.far) continue;
      // 下台的人：按两倍远算、只缩不长——一下舞台就变小，从舞台边上走过也不再变大
      const want = f.leaving ? Math.min(f.size, loop.sizeAt(f.root.position.clone().sub(loop.slot(0)).multiplyScalar(2).add(loop.slot(0)), f.far)) : loop.sizeAt(f.root.position, f.far);
      f.size += (want - f.size) * Math.min(1, dt * 8);
    }
  });

  // —— 光圈：舞台上那个人站的地方，颜色跟着这个人 ——
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.75, 64), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.22, depthWrite: false }));
  disc.rotation.x = -Math.PI / 2; disc.position.set(HERO.x, 0.004, HERO.z);
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.77, 0.83, 64), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false }));
  halo.rotation.x = -Math.PI / 2; halo.position.set(HERO.x, 0.006, HERO.z);
  stage.scene.add(disc, halo);
  const discColor = new THREE.Color(), discTarget = new THREE.Color();
  stage.onFrame((dt, t) => {
    discColor.lerp(discTarget, 1 - Math.exp(-6 * dt));
    disc.material.color.copy(discColor); halo.material.color.copy(discColor);
    const k = (t * 0.7) % 1;
    halo.scale.setScalar(1 + k * 0.35); halo.material.opacity = 0.55 * (1 - k) * (q.current ? 1 : 0);
    disc.material.opacity = q.current ? 0.22 : 0;
  });

  function figFor(it) {
    let f = figs.get(it.id);
    if (!f) {
      const tag = document.createElement('div');
      tag.className = 'tag';
      f = stage.make({ look: it.look, lead: it.lead, tag });
      f.itemId = it.id;
      f.fresh = true; // 刚出生：第一次排位直接站到位，不从原点跳过去
      figs.set(it.id, f);
    }
    return f;
  }

  // 排队顺序 → 每个人该站在哪：各自直接跳到新位置，离得远的晚一点出发，像一个接一个往前挪
  let swapping = 0;
  function layout({ out = null, stagger = 70 } = {}) {
    const me = ++swapping; // 有新动作，上一次还没走完的让行就作废
    const outFig = out && figs.get(out);
    q.line.forEach((it, i) => {
      const f = figFor(it);
      const to = loop.slot(i);
      f.labelObj.element.className = 'tag' + (i === 0 ? ' hero' : '');
      f.labelObj.element.innerHTML = `<i>${i + 1}</i>${esc(it.who)}<span class="peek">${esc(it.q)}</span>`;
      f.far = ROW.size; f.slot = i; f.leaving = f === outFig;
      if (f.fresh) { f.fresh = false; f.placeAt(to.x, to.z, 0); f.size = loop.sizeAt(to, ROW.size); return; }
      if (f === outFig) return giveWay(f, figs.get(q.line[0].id), to, me);
      if (i === 0 && outFig) return stage.walkVia(f, [to], { step: STEP }); // 被挑中的直接上舞台
      setTimeout(() => stage.walkVia(f, [to], { step: STEP }), Math.min(i, 6) * stagger);
    });
    if (q.current) discTarget.set(PALETTE[q.current.look[1]].hex);
    if (Math.max(q.size, MIN_N) !== framedN) reframe(true);
  }

  // 换人：舞台、队首、队尾是个三角形，舞台上的人沿边直线走去队首或队尾，挑中的人从他的位置直线走上舞台。
  // 这几条线只在舞台那一点碰头，一般撞不上；万一走得太近，下台的人原地停下让行，等上来的人过去再走
  async function giveWay(f, up, to, me) {
    stage.walkVia(f, [to], { step: STEP });
    let held = []; // 停下让行时还没走的路
    while (me === swapping && (f.path || held.length)) {
      const tooClose = up && (up.path || up.jump) && f.root.position.distanceTo(up.root.position) < (f.size + up.size) * 0.6;
      // 停：只留正在跳的这一步（跳到一半不能把路清空），落地就站住
      if (tooClose && !held.length && f.path?.length > 1) { held = f.path.slice(1); f.path = f.path.slice(0, 1); }
      else if (!tooClose && held.length) { f.path = [...(f.path || []), ...held]; held = []; }
      await wait(60);
    }
  }

  function leave(id, label) {
    const f = figs.get(id);
    if (!f) return;
    figs.delete(id);
    exit(f, label);
  }
  async function dropIn(id) {
    const f = figs.get(id);
    if (!f) return;
    f.labelObj.element.style.opacity = 0;
    await stage.drop(f, f.home.x, f.home.z, 5);
    f.labelObj.element.style.opacity = '';
    f.react();
  }

  stage.onPick = (f) => onPick(f.itemId);
  stage.onHover = (f) => {
    host.querySelectorAll('.tag.hover').forEach((t) => t.classList.remove('hover'));
    if (f && f.itemId !== q.current?.id) f.labelObj.element.classList.add('hover');
  };

  // 开场：大家从天上一个个落进队伍
  layout({ stagger: 0 });
  for (const [k, it] of q.line.entries()) {
    const f = figs.get(it.id);
    f.root.position.y = 6;
    setTimeout(() => stage.drop(f, f.home.x, f.home.z, 6), 200 + k * 110);
  }

  return {
    layout, leave, dropIn,
    react: (id) => figs.get(id)?.react(),
    setRoom: (k) => { room = k; reframe(); },
    where: (id) => figs.has(id) && stage.screenOf(figs.get(id)),
    figs,
  };
}

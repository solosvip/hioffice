// 下面那层：看板里楼层号紧挨着的下一层（看 12F，下面就是 8F；已经是最底下一层，下面是一间空着的办公室）。
// 里面的人和上面这层一样会走动、坐电梯，规则全用 crew.js 那一套；不同的只有：
//   人从看板里那一层来，状态跟着看板变（看板里有人进来、走了，下层也有人坐电梯上来、离开）
//   不显示名字，只显示头顶的状态牌；被上面这层的楼板挡住的人，状态牌也藏起来（牌子是浮在画面最上面的网页元素，
//   不藏会飘在上层的地板上）；只有隔着玻璃看得见的人才能点
// 对外：LOWER_Y 下层地面的高度；floorBelow(board, 楼层 id) → 看板里的下一层或 null；
//      setupLowerFloor({ scene, board, below }) → { crew, update(dt, camera) }
import * as THREE from 'three';
import { Crew } from './crew.js';
import { FLOOR, X0, X1, Z0, Z1, CORE_OUT } from './layout.js';
import { PALETTE } from '../figure.js';

export const LOWER_Y = -(FLOOR.h + FLOOR.slab); // 下层的吊顶就是上层楼板的底面
// 下层先坐靠镜头这排（中间先坐），再坐里面那排：里面那排被上层楼板挡着，坐那儿就看不见了
const FRONT_FIRST = [4, 3, 5, 1, 0, 2];

const num = (f) => parseInt(f.label, 10);
export function floorBelow(board, id) {
  const here = num(board.floor(id));
  return board.floors.filter((f) => num(f) < here).sort((a, b) => num(b) - num(a))[0] ?? null;
}

// 别的楼层的人还没有自己选的样子：按名字固定挑一个形状和颜色（同一个名字每次都一样）
const SHAPES = ['dango', 'cube', 'egg', 'sphere', 'pill', 'marshmallow', 'mochi'];
const COLORS = Object.keys(PALETTE);
function looks(name) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return { shape: SHAPES[h % SHAPES.length], color: COLORS[(h >>> 8) % COLORS.length] };
}

// 从镜头看过去，这一点是不是被上面这层的楼板挡着：视线穿过楼板底面的地方落在楼板范围里，就是挡着
const SLAB_BOTTOM = -FLOOR.slab - 0.05, EDGE = 0.25, CORE = X0 - CORE_OUT;
const BODY_MID = 0.3; // 小人身子中间离脚底多高（楼层里的小人约 0.6 高）
function underSlab(cam, p) {
  if (cam.y <= SLAB_BOTTOM || p.y >= SLAB_BOTTOM) return false;
  const t = (cam.y - SLAB_BOTTOM) / (cam.y - p.y);
  const x = cam.x + (p.x - cam.x) * t, z = cam.z + (p.z - cam.z) * t;
  return x > X0 - CORE - EDGE && x < X1 + EDGE && z > Z0 - EDGE && z < Z1 + EDGE;
}

export function setupLowerFloor({ scene, board, below }) {
  const root = new THREE.Group();
  root.position.y = LOWER_Y;
  scene.add(root);
  const crew = new Crew(root, { seatOrder: FRONT_FIRST });
  crew.floorId = below?.id;
  crew.setShowNames(false);
  const all = () => [crew.lead, ...crew.members].filter(Boolean);

  // 看板里这一层有谁、什么状态 → 下层的小人照着来
  function sync() {
    const f = below && board.floor(below.id);
    if (!f) return;
    for (const d of f.members) {
      const m = crew.byName(d.name);
      const def = { name: d.name, status: d.status, ...looks(d.name) };
      if (!m) { if (d.lead && !crew.lead) crew.setLead(def); else if (!d.lead) crew.add(def, { fromLift: true }); }
      else if (m.status !== d.status) crew.setStatus(m, d.status);
    }
    for (const m of crew.members) if (!m.leaving && !f.members.some((d) => d.name === m.name)) crew.remove(m);
  }
  // 开场时大家已经坐在工位上，不用坐电梯上来
  for (const d of below ? board.floor(below.id).members : []) {
    const def = { name: d.name, status: d.status, ...looks(d.name) };
    if (d.lead) crew.setLead(def); else crew.add(def);
  }
  board.subscribe(sync);

  const v = new THREE.Vector3();
  const ctx = { camera: null, pointerRay: null };
  return {
    crew,
    update(dt, camera) {
      crew.update(dt, camera);
      ctx.camera = camera;
      for (const f of crew.figures) f.update(dt, ctx);
      // 按身子中间那一点算：身子露出来了就显示牌子（牌子顶多压在上层楼板的前沿上，不会飘进上层屋里）
      for (const m of all()) {
        m.f.root.getWorldPosition(v);
        v.y += BODY_MID;
        const hide = underSlab(camera.position, v);
        if (m.occluded !== hide) { m.occluded = hide; m.f.badgeEl.style.visibility = hide ? 'hidden' : ''; }
      }
    },
  };
}

// 半圆的旧会场（进度/半圆）地上的分类圆牌不许叠在一起（v0.1.28）：窗口小或者接近方形、挨着的两类又各只有一个项目时，「探索研究」压着「知识库」。
// 只算 圆牌摆位.js 和 摆法.js，不开浏览器。会场多宽多高、镜头离多远抬多高、名字牌多宽，都是从真页面里量来的。
// 只用 node，不用开预览：node 原型/零件/测试/圆牌规则.mjs（工具/跑检查.sh 的「早会」会跑它）
import './接three.mjs';

const THREE = await import('three');
const { layoutFor, shapeAt, tightFor, onGround, SPOT_R, STAGE_RIM, ZONE_IN } = await import('../进度/半圆/摆法.js');
const { placeBadges } = await import('../进度/半圆/圆牌摆位.js');

const res = [], check = (ok, what, got = '') => res.push([ok, what, got]);
const 大小 = [84, 72, 66]; // 和 会议.js 的 BADGES 一样
// 窗口 → 会场宽、高，9 组和 14 组时镜头离多远，抬多高
const 窗口 = {
  '960×640': [552, 640, { 9: 23.6, 14: 32.6 }, 0.92], '1280×800': [771, 800, { 9: 23.6, 14: 31.7 }, 0.91],
  '1440×900': [874, 900, { 9: 23.7, 14: 31.6 }, 0.9], '1440×1426': [874, 1426, { 9: 30.5, 14: 44.9 }, 1.05],
};
const 隔 = ([ax, ay], [bx, by]) => Math.hypot(ax - bx, ay - by);
const 最近 = (点) => Math.min(...点.flatMap((a, i) => 点.slice(0, i).map((b) => 隔(a, b))));

// 分法 [4, 1]：第一类 4 个项目、第二类 1 个。牌宽：名字牌多宽
function 会场(窗, 分法, 牌宽 = 66) {
  const [w, h, 远, 抬] = 窗口[窗], n = 分法.reduce((a, b) => a + b, 0);
  const order = 分法.flatMap((几个, 类) => Array.from({ length: 几个 }, (_, i) => ({ id: `${类}-${i}`, line: 类, people: [] })));
  const 镜 = new THREE.PerspectiveCamera(20, w / h, 0.1, 200);
  镜.position.set(0, Math.sin(抬) * 远[n], Math.cos(抬) * 远[n]); 镜.lookAt(0, 0.3, 0); 镜.updateMatrixWorld();
  const L = layoutFor(order, { eye: 镜.position, elev: 抬, ...shapeAt(tightFor(w, h)) });
  const px = (v) => { const p = v.clone().project(镜); return [((p.x + 1) / 2) * w, ((1 - p.y) / 2) * h]; };
  const tags = [...L.seats.values()].map(({ pos }) => {
    const [x, y] = px(new THREE.Vector3(pos.x, 0, pos.z + SPOT_R)); // 挂在脚下那圈的底下
    return { left: x - 牌宽 / 2, right: x + 牌宽 / 2, top: y + 1, bottom: y + 25 };
  });
  const 片 = L.lines.map((l) => ({ phi: (l.a0 + l.a1) / 2 }));
  const 料 = { px, rIn: ZONE_IN, rSide: L.labelR, rMax: L.labelR * 1.6, rStage: STAGE_RIM, tags, wide: L.wide, deep: L.deep };
  const 点 = (spots) => spots.map(({ r, phi }) => px(onGround(new THREE.Vector3(), phi, r, L.wide, L.deep)));
  const 碰牌 = ([x, y], 半) => tags.some((t) => 隔([Math.max(t.left - x, 0, x - t.right), Math.max(t.top - y, 0, y - t.bottom)], [0, 0]) < 半);
  return {
    说: `${窗} ${分法.join('+')}`, 点, 碰牌,
    离台沿: (p, phi) => 隔(p, px(new THREE.Vector3())) - 隔(px(onGround(new THREE.Vector3(), phi, STAGE_RIM, 1, 1)), px(new THREE.Vector3())), // 圆心离台子的光圈还有几像素
    放: (上回) => placeBadges(片.map((b, i) => ({ ...b, was: 上回?.spots[i].r })), { ...料, sizes: 大小, now: 上回?.size }),
    单放: () => 片.flatMap((b) => placeBadges([b], { ...料, sizes: 大小 }).spots), // 一块一块各放各的，谁也不躲谁：没有这条规矩时就摆在这儿
  };
}
const 报 = (出) => `${出.length} 处，如 ${出.slice(0, 3).join('；')}`;

// 三种真会叠的：接近方形的窗口、最小的窗口（14 个项目分五类），和前后怎么错都不够、要小一号的（9 个项目分六类）
for (const [窗, 分法, 大] of [['1440×1426', [4, 2, 1, 1, 6], 84], ['960×640', [4, 2, 1, 1, 6], 84], ['960×640', [4, 1, 1, 1, 1, 1], 66]]) {
  const 场 = 会场(窗, 分法), 原 = 最近(场.点(场.单放())), 出 = 场.放(), 新 = 最近(场.点(出.spots));
  check(原 < 84, `${场.说}：各放各的会叠（这一条不成立，下面那条就白测了）`, `最近的两块隔 ${原.toFixed(1)}`);
  check(出.size === 大 && 新 >= 大, `${场.说}：错开了，圆牌 ${大} 大`, `${出.size} 大，最近的两块隔 ${新.toFixed(1)}`);
}

// 扫一遍：四种窗口，9 组、14 组，分成 2～7 类；平均分、一大几小、小的夹在中间
const 叠 = [], 小了 = [], 压牌 = [], 压台 = [], 乱动 = [], 又动 = [];
for (const 窗 of Object.keys(窗口)) for (const n of [9, 14]) for (let k = 2; k <= 7; k++) {
  const 均 = Array.from({ length: k }, (_, i) => Math.floor(n / k) + (i < n % k ? 1 : 0)), 大 = [n - k + 1, ...Array(k - 1).fill(1)];
  for (const 分法 of [均, 大, [...大].reverse(), [1, 大[0], ...大.slice(2)]]) {
    const 场 = 会场(窗, 分法), 单 = 场.单放(), 单点 = 场.点(单), 出 = 场.放(), 点 = 场.点(出.spots), 又 = 场.放(出);
    if (最近(点) < 出.size) 叠.push(`${场.说}：${出.size} 大，隔 ${最近(点).toFixed(1)}`);
    if (窗 !== '960×640' && 出.size !== 84) 小了.push(`${场.说}：${出.size}`);
    点.forEach((p, i) => {
      if (场.碰牌(p, 出.size / 2) && !场.碰牌(单点[i], 42)) 压牌.push(`${场.说} 第 ${i + 1} 块`);
      if (出.spots[i].r < 单[i].r && 场.离台沿(p, 出.spots[i].phi) < 出.size / 2) 压台.push(`${场.说} 第 ${i + 1} 块`);
    });
    if (最近(单点) >= 92 && 出.spots.some((s, i) => s.r !== 单[i].r || s.phi !== 单[i].phi)) 乱动.push(场.说);
    if (又.size !== 出.size || 又.spots.some((s, i) => Math.abs(s.r - 出.spots[i].r) + Math.abs(s.phi - 出.spots[i].phi) > 1e-9)) 又动.push(场.说);
  }
}
check(!叠.length, '四种窗口、各种分法：没有两块叠在一起', 报(叠));
check(!小了.length, '1280 宽以上：圆牌一直是原来那么大', 报(小了));
check(!压牌.length, '躲开的时候没有压到名字牌上', 报(压牌));
check(!压台.length, '往里躲的时候没有盖住台子', 报(压台));
check(!乱动.length, '本来就隔得开的：一像素不动', 报(乱动));
check(!又动.length, '接着再摆一回，都待在原地（不会来回跳）', 报(又动));

// 名字牌很宽、地方实在不够：夹在中间的会被两边来回推，要停得下来（头一版在这儿卡死过），也不能越躲越挤
for (const 分法 of [[3, 1, 1, 1, 1, 1, 1], [4, 1, 1, 1, 1, 1], [5, 1, 1, 1, 1]]) {
  const 场 = 会场('960×640', 分法, 130), 原 = 最近(场.点(场.单放())), 出 = 场.放(), 新 = 最近(场.点(出.spots));
  check(新 - 出.size >= 原 - 84, `${场.说}、名字牌很宽：停得下来，也没有越躲越挤`, `原来差 ${(原 - 84).toFixed(1)}，现在差 ${(新 - 出.size).toFixed(1)}`);
}

for (const [ok, what, got] of res) console.log(ok ? '✓' : '✗', what, ok ? '' : `（实际：${got}）`);
process.exit(res.every(([ok]) => ok) ? 0 : 1);

// 会场地上挨着的两片分区（扇形）不许叠在一起：叠的那条颜色深一截，像一根从台子射出去的灰柱子（v0.1.26，组多、分类多才看得见）。
// 只算 摆法.js，不画：扇形在摆法里就是一段角度，会场左右收、前后拉是整体缩放，角度上不叠，画出来就不叠。
// 只用 node，不用开预览：node 原型/零件/测试/扇形规则.mjs（工具/跑检查.sh 的「早会」会跑它）
import { register } from 'node:module';

// 网页里的 'three' 靠 index.html 的对照表找到，node 里自己接上
const three = new URL('../../办公楼/vendor/three.module.js', import.meta.url).href;
register(`data:text/javascript,${encodeURIComponent(`export const resolve = (s, c, next) => (s === 'three' ? { url: ${JSON.stringify(three)}, shortCircuit: true } : next(s, c));`)}`);
const THREE = await import('three');
const { layoutFor, shapeAt, SPOT_R } = await import('../进度/M/摆法.js');

const res = [], check = (ok, what, got = '') => res.push([ok, what, got]);
const 缝 = 0.02, 垫 = 0.28; // 两片之间至少留多宽（弧度）；不挤的时候，一片比自己两头的组多垫出去多少
// 分法 [4, 1]：第一类 4 组、第二类 1 组。镜头远近、会场多挤（0 平时～1 最窄）都会改变各组分到的角度
const 摆 = (分法, 镜, 挤) => {
  const order = 分法.flatMap((n, 类) => Array.from({ length: n }, (_, i) => ({ id: `${类}-${i}`, line: 类, people: [] })));
  return { order, ...layoutFor(order, { eye: new THREE.Vector3(0, Math.sin(0.68) * 镜, Math.cos(0.68) * 镜), elev: 0.68, ...shapeAt(挤) }) };
};
// 地上一点在扇形里是哪个角度（摆法.js 的 onGround 反过来算）
const 角 = (L, x, z) => Math.atan2(x / L.wide, -z / L.deep);
const 坐 = (L, g) => { const p = L.seats.get(g.id).pos; return 角(L, p.x, p.z); };

// 一种摆法查三样，返回不对的地方
function 毛病(分法, 镜, 挤) {
  const L = 摆(分法, 镜, 挤), 说 = `${分法.join('+')} 镜${镜} 挤${挤}`, 出 = [];
  L.lines.forEach((l, i) => {
    const 前 = L.lines[i - 1];
    if (前 && l.a0 - 前.a1 < 缝 - 1e-9) 出.push(`${说}：第 ${i}、${i + 1} 片隔 ${(l.a0 - 前.a1).toFixed(3)}`);
    for (const g of l.groups) {
      const p = L.seats.get(g.id).pos;
      const 圈 = Array.from({ length: 48 }, (_, k) => 角(L, p.x + SPOT_R * Math.cos((k * Math.PI) / 24), p.z + SPOT_R * Math.sin((k * Math.PI) / 24)));
      if (Math.min(...圈) < l.a0 || Math.max(...圈) > l.a1) 出.push(`${说}：${g.id} 脚下的圈出了自己那片`);
    }
    if (Math.abs(角(L, l.labelAt.x, l.labelAt.z) - (l.a0 + l.a1) / 2) > 1e-9) 出.push(`${说}：第 ${i + 1} 片的圆牌不在正中`);
  });
  return 出;
}
const 查 = (分法们) => 分法们.flatMap((分法) => [14, 20, 35].flatMap((镜) => [0, 0.5, 1].flatMap((挤) => 毛病(分法, 镜, 挤))));
const 报 = (出) => `${出.length} 处，如 ${出.slice(0, 3).join('；')}`;

const 复现 = 查([[4, 1, 5, 3], [2, 6, 1, 4], [1, 4, 4, 4]]);
check(!复现.length, '13 组 4 类、其中一类只有一组：相邻两片不叠、留着缝，每片包住自己的圈，圆牌在正中', 报(复现));

// 扫一遍：9～24 组、2～6 类；几种典型分法（平均、一大几小、小的夹在中间）
const 扫 = [];
for (let n = 9; n <= 24; n++) for (let k = 2; k <= 6; k++) {
  const 均 = Array.from({ length: k }, (_, i) => Math.floor(n / k) + (i < n % k ? 1 : 0)), 大 = [n - k + 1, ...Array(k - 1).fill(1)];
  扫.push(均, 大, [...大].reverse(), [...大.slice(1, 2), 大[0], ...大.slice(2)]);
}
const 全 = 查(扫);
check(!全.length, `9～24 组、2～6 类的 ${扫.length} 种分法：都不叠、都包得住`, 报(全));

// 组少、间距够的版面是用户一个个定过的：两头照旧比自己的组多垫出去那么多，一像素不变
const 变了 = [];
for (const 分法 of [[3, 2], [2, 1, 2], [2, 2, 2], [3, 2, 2], [2, 1, 3, 1], [2, 2, 2, 2]]) for (const 镜 of [14, 20, 35]) for (const 挤 of [0, 0.5, 1]) {
  const L = 摆(分法, 镜, 挤);
  const 原样 = (l) => Math.abs(l.a0 - (坐(L, l.groups[0]) - 垫)) < 1e-9 && Math.abs(l.a1 - (坐(L, l.groups.at(-1)) + 垫)) < 1e-9;
  if (!L.lines.every(原样)) 变了.push(`${分法.join('+')} 镜${镜} 挤${挤}`);
}
check(!变了.length, '5～8 组、不挤的版面：扇形和原来一样大', 报(变了));

for (const [ok, what, got] of res) console.log(ok ? '✓' : '✗', what, ok ? '' : `（实际：${got}）`);
process.exit(res.every(([ok]) => ok) ? 0 : 1);

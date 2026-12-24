// 那栋楼外头的东西：地、大堂里的前台和绿植、门口的树、屋顶上的水箱和招牌腿、墙上的影子。都从楼层页的零件箱里拿。
// 点缀(地盘) → { 摆(排法) }
import * as THREE from 'three';
import { C, mat, metal, box, cyl, group } from '../../../办公楼/office/kit.js';
import { leafyPlant, puffTree } from '../../../办公楼/office/props.js';
import { mergeStatic } from '../../../办公楼/office/merge.js';
import { 没分类 } from '../共用/楼类.js';
import { 深 } from './格.js';

const 一米 = 36; // 零件箱里一个单位画成多少像素

export function 点缀(地盘) {
  const 件 = (造) => { const g = group(地盘); 造(g); mergeStatic(g); g.scale.setScalar(一米); return g; };
  // 树冠不投影子（最后那九团）：落不到地上，只在楼角柱子上露半个圆，像块脏印。盆和树干的影子留着，树才站得住
  const 种 = (大, 样) => 件((g) => puffTree(g, 0, 0, 0, 大, 样).children.slice(-9).forEach((团) => { 团.castShadow = false; }));
  const 树 = [种(1, 2), 种(0.8, 5)];
  const 盆 = 件((g) => leafyPlant(g, 0, 0, 0, 0.8, 3));
  const 前台 = 件((g) => {
    box(g, 2.4, 0.9, 0.6, mat(C.oak), 0, 0, 0, 0.06);
    box(g, 2.5, 0.06, 0.7, mat(C.white), 0, 0.9, 0, 0.03);
  });
  const 门 = 件((g) => { // 对开的玻璃门：细深框，玻璃淡淡一层
    const 框 = mat(C.mullion, { rough: 0.5 }), 玻 = mat(C.glass, { rough: 0.2, transparent: true, opacity: 0.35 });
    for (const x of [-0.92, 0, 0.92]) box(g, 0.05, 1.62, 0.06, 框, x, 0, 0, 0.01);
    box(g, 1.9, 0.06, 0.06, 框, 0, 1.62, 0, 0.01);
    for (const x of [-0.46, 0.46]) box(g, 0.86, 1.6, 0.02, 玻, x, 0, 0, 0.005, { cast: false });
    for (const x of [-0.12, 0.12]) box(g, 0.03, 0.5, 0.05, metal(C.steel), x, 0.55, 0.06, 0.01);
  });
  const 水箱 = 件((g) => {
    for (const [x, z] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) cyl(g, 0.03, 0.03, 0.5, mat(C.mullion), x, 0, z);
    cyl(g, 0.46, 0.46, 0.75, mat(C.oakLight), 0, 0.5, 0);
    cyl(g, 0.03, 0.5, 0.3, mat(C.stoneDark), 0, 1.25, 0);
  });
  const 地 = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat(0xf4f2ed, { rough: 0.95 }));
  地.receiveShadow = true;
  const 纸 = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.07 })); // 楼后面那张纸，只接影子
  纸.receiveShadow = true;
  地盘.add(地, 纸);
  const 腿们 = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat(C.mullion, { rough: 0.5 }), 64);
  腿们.castShadow = true; 腿们.frustumCulled = false;
  地盘.add(腿们);
  const M = new THREE.Matrix4();
  let 门在 = null;

  function 摆(法) {
    const { 列, 井, 顶, 地: 底, 总高 } = 法, 附 = 列.get(没分类), 左 = 井[0] - 44, 右 = 附[1] + 32, 中 = (左 + 右) / 2, 长 = 右 - 左;
    地.scale.set(长, 10, 深 + 120); 地.position.set(中, -底 - 5, -深 / 2 + 44);
    纸.scale.set(长 * 3, 总高 * 2, 1); 纸.position.set(中, -底 + 总高 - 2, -深 - 90); // 只到地为止，地台底下不漏影子。离这么远，影子的右边才伸得到玻璃底下，不贴着它的边
    // 大堂一跨一样东西：门在正中间那一跨，前台在最后一跨，盆栽在头一跨。跨多了少了，门自己滑过去
    const 跨 = [...列].filter(([类]) => 类 !== 没分类).map(([, 段]) => 段), 正 = 跨[(跨.length - 1) >> 1], 末 = 跨.at(-1);
    门.visible = 盆.visible = !!正; 前台.visible = 跨.length > 1 && 末[1] - 末[0] > 一米 * 3.4;
    if (正) { const x = (正[0] + 正[1]) / 2; 门.position.set(门在 === null ? x : 门在 + (x - 门在) * 0.2, -底, -14); 门在 = 门.position.x; }
    if (末) 前台.position.set((末[0] + 末[1]) / 2, -底, -深 + 30);
    盆.position.set(井[1] + 26, -底, -深 + 36);
    树[0].position.set(井[0] - 24, -底, 26); 树[1].position.set(附[1] + 20, -底, 18); 树[1].visible = !法.挤;
    水箱.position.set((井[0] + 井[1]) / 2 + 4, -顶 + 13, -深 + 40); 水箱.visible = !正 || 正[1] - 正[0] > 130; // 单元窄了，招牌会伸到它跟前
    let n = 0;
    for (const [类, [a, b]] of 列) { // 招牌腿：没分类那栋的牌子直接搁在屋顶上，不立腿
      if (类 === 没分类) continue;
      const 撑 = Math.max(4, Math.min(28, 法.牌.get(类) / 2 - 14)); // 站在牌子底边直的那一截里：圆角 10，腿粗 3
      for (const x of [(a + b) / 2 - 撑, (a + b) / 2 + 撑]) { M.makeScale(3, 18, 3).setPosition(x, -顶 + 13 + 9, -20); 腿们.setMatrixAt(n++, M); }
    }
    腿们.count = n; 腿们.instanceMatrix.needsUpdate = true;
  }
  return { 摆 };
}

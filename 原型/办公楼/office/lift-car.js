// 玻璃轿厢：外面和两侧是玻璃（朝门那面敞着，进出走这边），底和顶是实心的。颜色跟楼体走：
// 底和顶用楼板的米白，四根角柱和核心筒墙同一种暖白，扶手浅灰金属，玻璃和幕墙一样；顶上一块灯板，
// 板下一盏真的灯照亮轿厢（白天关、夜里亮，由 daylight.js 按 userData.k 开；走到楼下淡出时跟着暗）。
// 灯不放进轿厢那组：轿厢看不见时整组不画，灯也会跟着没了，场景里灯的数目一变，所有材质都要重新编一遍（会卡一下）
// 会上下走：move(y, k) 摆到离这层地面 y 高的地方，k 是淡出的程度（走到楼下时整个淡出去）。
// 用自己的材质（淡出要调透明，不能连累楼里别的东西）；零件先拼起来少画几次，整个轿厢再标成会动的
// 对外：liftCar(root, zc) → { move(y, k) }
import * as THREE from 'three';
import { C, put, rboxGeo } from './kit.js';
import { FLOOR, X0, LIFT } from './layout.js';
import { mergeStatic } from './merge.js';
import { fadeMats } from './fade.js';

const T = 0.1;    // 底板、顶板厚
const LAMP = 12;  // 夜里轿厢灯多亮

export function liftCar(root, zc) {
  const { width: CW, back, carH } = LIFT;
  const x1 = X0 - FLOOR.core - 0.03; // 朝门那边：离墙外皮留一道缝
  const depth = x1 - back;
  const g = new THREE.Group();
  g.position.set((x1 + back) / 2, 0, zc);
  root.add(g);
  const solid = new THREE.MeshStandardMaterial({ color: C.white, roughness: 0.85 });
  const frame = new THREE.MeshStandardMaterial({ color: C.warmWhite, roughness: 0.9 });
  const rail = new THREE.MeshStandardMaterial({ color: C.steel, metalness: 0.75, roughness: 0.32 });
  const lamp = new THREE.MeshStandardMaterial({ color: 0xfff4e0, emissive: 0xfff4e0, emissiveIntensity: 0.9, roughness: 0.5 });
  const glass = new THREE.MeshPhysicalMaterial({
    color: C.glass, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.16,
    envMapIntensity: 1.4, depthWrite: false, side: THREE.DoubleSide,
  });
  glass.userData.glass = true;

  put(g, rboxGeo(depth, T, CW, 0.02), solid, 0, -T / 2, 0);        // 底：上面和楼层地面一样高
  put(g, rboxGeo(depth, T, CW, 0.02), solid, 0, carH + T / 2, 0);  // 顶
  put(g, rboxGeo(depth - 0.3, 0.02, CW - 0.4, 0.005), lamp, 0, carH - 0.01, 0, { cast: false });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    put(g, rboxGeo(0.05, carH, 0.05, 0.01), frame, sx * (depth / 2 - 0.025), carH / 2, sz * (CW / 2 - 0.025));
  }
  put(g, rboxGeo(0.03, 0.03, CW - 0.3, 0.012), rail, -depth / 2 + 0.07, 0.9, 0); // 外侧扶手
  const pane = (w, x, z, ry) => put(g, new THREE.PlaneGeometry(w, carH), glass, x, carH / 2, z, { ry, cast: false, receive: false });
  pane(CW - 0.05, -depth / 2 + 0.025, 0, Math.PI / 2);
  for (const s of [-1, 1]) pane(depth - 0.05, 0, s * (CW / 2 - 0.025), 0);

  mergeStatic(g);
  g.userData.noMerge = true; // 会动，不拼进楼层的大网格
  const light = new THREE.PointLight(0xffe6c4, 0, 4.5, 2);
  light.position.set(g.position.x, carH - 0.35, zc);
  light.userData.k = LAMP;
  root.add(light);
  const mats = [solid, frame, rail, lamp, glass];
  return {
    move(y, k) {
      g.position.y = y;
      g.visible = k > 0.01;
      fadeMats(mats, k);
      light.position.y = y + carH - 0.35;
      light.userData.dim = k;
      light.intensity = (light.userData.lit ?? 0) * k;
    },
  };
}

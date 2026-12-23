// 头像.js 用的那台「照相机」：搭一个小 3D 场景，把一个小人拍成透明底的照片。要拍才装它（3D 库很大）。
// 拍([形状, 颜色], { px, 状态, 转 }) → 图片地址。整页只开一个画布，同一个样子只拍一次
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { Figure, PALETTE } from '../../办公楼/figure.js';

let 台 = null;
const 拍过 = new Map();

function 搭台() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.86; // 和早会、楼层页同一套光
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.3;
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9cfbf, 0.72));
  const 主 = new THREE.DirectionalLight(0xfff0dc, 2.2), 补 = new THREE.DirectionalLight(0xf3f6ff, 0.42);
  主.position.set(-4, 9, 6); 补.position.set(8, 9, 14);
  scene.add(主, 补);
  const camera = new THREE.PerspectiveCamera(18, 1, 0.1, 50);
  return { renderer, scene, camera };
}

export function 拍([形状, 颜色], { px = 48, 状态 = 'done', 转 = 0.32 } = {}) {
  const 钥匙 = `${形状}|${颜色}|${px}|${状态}|${转}`;
  if (拍过.has(钥匙)) return 拍过.get(钥匙);
  台 ??= 搭台();
  const { renderer, scene, camera } = 台, 边 = Math.round(px * Math.max(3, devicePixelRatio));
  renderer.setSize(边, 边, false);
  const f = new Figure({ shape: 形状, color: PALETTE[颜色].hex, status: 状态 });
  f.shadow.visible = false;
  f.body.material.emissiveIntensity = 0.1;
  scene.add(f.root);
  const 框 = new THREE.Box3().setFromObject(f.body), 中 = 框.getCenter(new THREE.Vector3()), 大 = 框.getSize(new THREE.Vector3());
  const 远 = (Math.max(大.x, 大.y) * 1.16) / (2 * Math.tan((camera.fov * Math.PI) / 360)) + 大.z / 2;
  camera.position.set(中.x, 中.y + 远 * 0.16, 中.z + 远);
  camera.lookAt(中);
  f.nextBlink = f.nextGaze = Infinity; f.setGaze(0, 0); // 不眨眼、看正前方，每次拍出来一样
  for (let i = 0; i < 24; i++) f.update(1 / 30, { camera, pointerRay: null });
  f.root.rotation.y = 转;
  renderer.render(scene, camera);
  const 图 = renderer.domElement.toDataURL('image/png');
  scene.remove(f.root);
  拍过.set(钥匙, 图);
  return 图;
}

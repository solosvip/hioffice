// 会场地上的记号，全画在 3D 里，人从上面过时压着它：要去的那片亮起来（圆牌跟着变黑）、调先后时插在哪儿的一道线、
// 还空着的那一类一个虚线圈、台子中间一块「加一类」。点、拖、改名不归它管。
// 地上(会, 台) → {
//   去哪(点)     地上这一点算哪儿：{ 类 }｜{ 加: true }｜null（哪儿都不是）
//   亮(去｜null)  插(角｜null)   空着(座位们)   开(要不要)   每帧(dt)
// }
import * as THREE from 'three';
import { createZone } from '../../进度/M/分区.js';
import { createBadge } from '../../进度/M/圆牌.js';

const 牌大 = 84, 顶上空 = 64; // 照会场的：圆牌直径、顶上空出来的那截（会议.js、真数据页.js）
const 边长 = 256, 留边 = 0.1; // 贴图多大、四周留给影子的空（圆牌.js）
const 加 = Symbol('加一类'), 台半径 = 0.95, 旁边也算 = 0.3; // 离台多近算「加一类」；两片中间、两头外面多宽还算旁边那片（弧度）

export function 地上(会, 台) {
  const { scene, camera } = 会.stage, css = getComputedStyle(document.documentElement), 色 = (名) => css.getPropertyValue(名).trim();
  const 墨 = 色('--ink'), 淡 = 色('--ink-3'), 白 = 色('--white'), 字体 = 色('--font');
  const 高 = () => 台.clientHeight - 顶上空;

  // —— 要去的那片 ——
  const 片料 = new THREE.MeshBasicMaterial({ color: 墨, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const 台亮 = new THREE.Mesh(new THREE.CircleGeometry(1.1, 64), 片料); // 放在台子中间也有一片亮起来
  台亮.rotation.x = -Math.PI / 2; 台亮.renderOrder = -1.9; 台亮.visible = false;
  scene.add(台亮);
  let 片 = null, 黑牌 = null, 亮着 = null, 照谁 = null;
  function 铺(类) {
    片?.dispose(); 黑牌?.dispose(); 片 = 黑牌 = null;
    const 形 = 类 && 会.layout.lines.find((x) => x.line === 类);
    台亮.visible = 类 === 加;
    if (类 === 加) { const { x, z } = 会.layout.stage; 台亮.position.set(x, 0.0035, z); 片 = { dispose() {} }; }
    if (!形) return;
    // 借会场画分区的那段算形状，料换成自己的（它那份几片共用，一改全变）
    let 网 = null;
    片 = createZone(THREE, { add: (m) => { 网 = m; scene.add(m); }, remove: (m) => scene.remove(m) }, 形, { color: 墨, opacity: 0.045 });
    网.material = 片料; 网.position.y = 0.0035; 网.renderOrder = -1.9;
    黑牌 = createBadge(THREE, scene, 类, { px: 牌大, colors: { white: 墨, ink: 白, go: 墨, font: 字体 } });
    黑牌.set(0, 0);
  }

  // —— 台子中间：加一类。和圆牌一样正对着你、一直在人后面 ——
  const 布 = document.createElement('canvas'), 笔 = 布.getContext('2d');
  布.width = 布.height = 边长;
  const 图 = new THREE.CanvasTexture(布);
  图.colorSpace = THREE.SRGBColorSpace;
  const 加牌 = new THREE.Sprite(new THREE.SpriteMaterial({ map: 图, sizeAttenuation: false, transparent: true, depthWrite: false, toneMapped: false }));
  加牌.renderOrder = -1; 加牌.visible = false; 加牌.userData.加 = true;
  scene.add(加牌);
  let 画的 = null;
  function 画加牌(态) {
    if (态 === 画的) return;
    画的 = 态;
    const c = 边长 / 2, k = (边长 * (1 - 2 * 留边)) / 牌大, R = (牌大 / 2 - 1.5) * k, 实 = 态 === '亮', 字 = 实 ? 白 : 态 === '指着' ? 墨 : 淡;
    笔.clearRect(0, 0, 边长, 边长);
    笔.beginPath(); 笔.arc(c, c, R, 0, Math.PI * 2);
    笔.fillStyle = 实 ? 墨 : 白; 笔.globalAlpha = 实 ? 1 : 0.7; 笔.fill(); 笔.globalAlpha = 1;
    笔.strokeStyle = 实 ? 墨 : 字; 笔.lineWidth = 1.5 * k; 笔.lineCap = 'round';
    const 段 = (R * Math.PI * 2) / 28;
    笔.setLineDash(实 ? [] : [段 * 0.5, 段 * 0.5]); 笔.stroke(); 笔.setLineDash([]);
    笔.strokeStyle = 笔.fillStyle = 字; 笔.lineWidth = 2 * k;
    const y = c - 11 * k, 臂 = 6.5 * k;
    笔.beginPath(); 笔.moveTo(c - 臂, y); 笔.lineTo(c + 臂, y); 笔.moveTo(c, y - 臂); 笔.lineTo(c, y + 臂); 笔.stroke();
    笔.textAlign = 'center'; 笔.textBaseline = 'middle'; 笔.font = `600 ${Math.round(12.5 * k)}px ${字体}`;
    笔.fillText(实 ? '新开一类' : '加一类', c, c + 13 * k);
    图.needsUpdate = true;
  }
  function 摆加牌() {
    const 在 = 会.layout.stage, d = 在.distanceTo(camera.position), k = Math.min(4, (camera.far * 0.9) / (d || 1));
    加牌.position.copy(camera.position).lerp(在, k);
    加牌.scale.setScalar((2 * Math.tan((camera.fov * Math.PI) / 360) * 牌大) / (高() || 1) / (1 - 2 * 留边));
  }

  // —— 调先后：插在哪儿，画一道，两头各一个点；远近看着一样细 ——
  const 线料 = new THREE.MeshBasicMaterial({ color: 墨, side: THREE.DoubleSide, depthWrite: false }), 线 = new THREE.Group();
  const 杆 = new THREE.Mesh(new THREE.BufferGeometry(), 线料), 头们 = [0, 1].map(() => new THREE.Mesh(new THREE.CircleGeometry(1, 24), 线料));
  线.add(杆, ...头们); 线.visible = false;
  for (const m of 线.children) { m.renderOrder = -1.4; if (m !== 杆) m.rotation.x = -Math.PI / 2; }
  scene.add(线);
  const 几像素 = (p) => (2 * Math.tan((camera.fov * Math.PI) / 360) * -p.clone().applyMatrix4(camera.matrixWorldInverse).z) / (高() || 1); // 那儿的一个像素有多大
  function 插(在) { // 在：马蹄形里是角度，一排时是左右多远
    线.visible = 在 != null;
    if (在 == null) return;
    const L = 会.layout, z = L.lines[0].zone, 弧 = L.kind === 'arc', 点 = (x, zz) => new THREE.Vector3(x, 0.007, zz);
    const 圈 = (r) => 点(Math.sin(在) * r * z.wide, -Math.cos(在) * r * z.deep), 缩 = 0.12;
    const [a, b] = 弧 ? [圈(z.rIn + 缩), 圈(z.rOut - 缩)] : [点(在, z.z0 + 缩), 点(在, z.z1 - 缩)];
    const 横 = b.clone().sub(a).setY(0).normalize(), 边 = new THREE.Vector3(-横.z, 0, 横.x);
    const 角们 = [a, b].flatMap((p) => { const w = 几像素(p) * 1.5; return [p.clone().addScaledVector(边, w), p.clone().addScaledVector(边, -w)]; });
    杆.geometry.dispose();
    杆.geometry = new THREE.BufferGeometry().setFromPoints(角们).setIndex([0, 1, 2, 2, 1, 3]);
    [a, b].forEach((p, i) => { 头们[i].position.copy(p); 头们[i].scale.setScalar(几像素(p) * 4.5); });
  }

  // —— 空座：虚线圈平放在地上 ——
  const 圈布 = document.createElement('canvas');
  圈布.width = 圈布.height = 边长;
  {
    const g = 圈布.getContext('2d'), r = 边长 * 0.46, 段 = (r * Math.PI * 2) / 22;
    g.strokeStyle = 淡; g.lineWidth = 边长 * 0.028; g.lineCap = 'round'; g.setLineDash([段 * 0.5, 段 * 0.5]);
    g.beginPath(); g.arc(边长 / 2, 边长 / 2, r, 0, Math.PI * 2); g.stroke();
  }
  const 圈图 = new THREE.CanvasTexture(圈布);
  圈图.colorSpace = THREE.SRGBColorSpace; 圈图.anisotropy = 8;
  const 圈料 = new THREE.MeshBasicMaterial({ map: 圈图, transparent: true, depthWrite: false, toneMapped: false }), 圈形 = new THREE.PlaneGeometry(1.04, 1.04);
  const 圈们 = [];
  function 空着(座们) {
    while (圈们.length < 座们.length) { const m = new THREE.Mesh(圈形, 圈料); m.rotation.x = -Math.PI / 2; scene.add(m); 圈们.push(m); }
    圈们.forEach((m, i) => { m.visible = !!座们[i]; if (座们[i]) m.position.set(座们[i].pos.x, 0.006, 座们[i].pos.z); });
  }

  function 去哪(点) {
    const L = 会.layout, z = L.lines[0]?.zone, 能去 = L.lines.length > 1 ? L.lines : []; // 一类都还没有：全在没分类里，只能新开
    if (!点) return null;
    if (Math.hypot(点.x - L.stage.x, 点.z - L.stage.z) < 台半径) return { 加: true };
    let 近 = null, 差 = 旁边也算;
    if (L.kind === 'arc') {
      const x = 点.x / L.wide, y = -点.z / L.deep, 角 = Math.atan2(x, y);
      if (Math.hypot(x, y) > (z?.rOut ?? 0) + 1.2) return null;
      for (const l of 能去) { const d = Math.max(l.a0 - 角, 角 - l.a1, 0); if (d < 差) { 差 = d; 近 = l; } }
    } else {
      差 = 0.6;
      if (点.z < z.z0 - 0.6 || 点.z > z.z1 + 0.6) return null;
      for (const l of 能去) { const d = Math.max(l.x0 - 点.x, 点.x - l.x1, 0); if (d < 差) { 差 = d; 近 = l; } }
    }
    return 近 && { 类: 近.line };
  }

  let 开着 = false, 指着加 = false;
  return {
    去哪, 插, 空着,
    亮(去) { 亮着 = 去; },
    指加(是) { 指着加 = 是; },
    开(要) { 开着 = 要; 加牌.visible = 要; if (!要) { 亮着 = null; 插(null); 空着([]); } },
    每帧(dt) {
      const 要 = 亮着?.加 ? 加 : 亮着?.类;
      if (照谁 !== 会.layout || (要 && 要 !== 片?.类)) { 照谁 = 会.layout; 铺(要); if (片) 片.类 = 要; 片料.opacity = 0; }
      片料.opacity += ((要 ? 0.1 : 0) - 片料.opacity) * (1 - Math.exp(-16 * dt));
      if (黑牌) {
        const 牌 = 会.badges().find((b) => b.name === 片.类);
        黑牌.visible = 要 === 片.类 && !!牌;
        if (牌) 黑牌.place(camera, 牌.at, 高());
      }
      if (!开着) return;
      画加牌(亮着?.加 ? '亮' : 指着加 ? '指着' : '平');
      摆加牌();
    },
  };
}

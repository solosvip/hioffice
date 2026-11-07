// 我的办公室：大屏、楼层引导板 + 电梯、办公桌（电话、控制板）、桌前排队位
import * as THREE from 'three';
import { room, box, at, desk, laptop, chair, plant, sofa, rug, elevator, canvasPanel, ROOM } from './furniture.js';
import { makeFigure } from './people.js';

const D2 = ROOM.d / 2, W2 = ROOM.w / 2;

export const OFFICE = {
  // 从电梯出来的点、绕过沙发的拐点、桌前队伍（第一个最靠近桌子）
  exit: [-W2 + 1.0, -3.8],
  bend: [-4.2, 0.6],
  slots: [[2.4, 0.9], [-0.2, 1.6], [-2.6, 2.6], [-4.6, 3.6], [-6.4, 4.6], [-6.6, 2.2]],
  deskFocus: [2.2, -1.6],
};

export function buildOffice() {
  const g = new THREE.Group();
  const pick = [];
  g.add(room());

  // 后墙：窗户 + 大屏 + 书架
  const win = box(3.2, 2.4, 0.08, 0xffffff, 0.02);
  win.position.set(-5.2, 2.9, -D2 + 0.02);
  g.add(win);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 2.1), new THREE.MeshBasicMaterial({ color: 0xbfe0f3 }));
  sky.position.set(-5.2, 2.9, -D2 + 0.08);
  g.add(sky);
  const bar = box(0.06, 2.1, 0.06, 0xffffff, 0);
  bar.position.set(-5.2, 2.9, -D2 + 0.1);
  g.add(bar);

  const frame = box(6.9, 4.0, 0.16, 0x1b1f27, 0.05);
  frame.position.set(2.3, 2.85, -D2 + 0.08);
  g.add(frame);
  const screen = canvasPanel(6.6, 3.7, 1600);
  screen.mesh.position.set(2.3, 2.85, -D2 + 0.17);
  screen.mesh.userData.action = 'screen';
  g.add(screen.mesh);
  pick.push(screen.mesh);

  const shelf = box(1.8, 3.2, 0.6, 0xe8dfd0, 0.04);
  shelf.position.set(6.7, 1.6, -D2 + 0.35);
  g.add(shelf);
  const bookColors = [0xe8794a, 0x3b82f6, 0x14b86f, 0xf2c94c, 0x9b8cf2, 0xe0474c];
  for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) {
    const b = box(0.22, 0.6 + ((i * 7 + r) % 3) * 0.1, 0.4, bookColors[(i + r) % 6], 0.02);
    b.position.set(6.05 + i * 0.3, 0.6 + r * 1.0, -D2 + 0.4);
    g.add(b);
  }

  // 左墙：电梯 + 楼层引导板
  const lift = elevator();
  lift.position.set(-W2 + 0.05, 0, -3.8);
  lift.traverse((m) => { if (m.isMesh) { m.userData.action = 'guide'; pick.push(m); } });
  g.add(lift);
  const guide = canvasPanel(1.8, 3.1, 520);
  guide.mesh.position.set(-W2 + 0.03, 2.5, -0.9);
  guide.mesh.rotation.y = Math.PI / 2;
  guide.mesh.userData.action = 'guide';
  g.add(guide.mesh);
  pick.push(guide.mesh);

  // 办公桌区
  g.add(at(rug(7.2, 6.4, 0xeadfcd), 2.2, 0, -0.6));
  const myDesk = desk(3.4, 1.5, 0xf6efe2);
  myDesk.position.set(2.2, 0, -1.6);
  g.add(myDesk);
  const myChair = chair(0x2f343d);
  myChair.position.set(2.2, 0, -3.0);
  g.add(myChair);
  const me = makeFigure({ id: 'me', name: '我', type: 'claude', status: 'idle' }, { label: false, me: true });
  me.position.set(2.2, 0, -2.6);
  g.add(me);
  const lap = laptop(0x2a3140, 0.2);
  lap.position.set(2.6, 0, -1.9);
  lap.rotation.y = Math.PI;
  g.add(lap);

  // 电话：点它打电话下任务
  const phone = new THREE.Group();
  phone.add(at(box(0.5, 0.12, 0.42, 0xe0474c, 0.04), 0, 1.11, 0));
  phone.add(at(box(0.56, 0.1, 0.14, 0x2b2f38, 0.04), 0, 1.22, 0));
  phone.position.set(1.0, 0, -1.3);
  phone.traverse((m) => { if (m.isMesh) { m.userData.action = 'phone'; pick.push(m); } });
  g.add(phone);

  // 控制板：点它打字下任务
  const pad = new THREE.Group();
  pad.add(at(box(0.9, 0.06, 0.62, 0x2b2f38, 0.03), 0, 1.1, 0));
  const padFace = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.52), new THREE.MeshStandardMaterial({ color: 0x5b8def, emissive: 0x5b8def, emissiveIntensity: 0.55 }));
  padFace.rotation.x = -Math.PI / 2;
  padFace.position.y = 1.14;
  pad.add(padFace);
  pad.position.set(3.7, 0, -1.2);
  pad.rotation.y = -0.3;
  pad.traverse((m) => { if (m.isMesh) { m.userData.action = 'panel'; pick.push(m); } });
  g.add(pad);

  const lamp = new THREE.Group();
  lamp.add(at(box(0.3, 0.06, 0.3, 0x2b2f38, 0.02), 0, 1.08, 0));
  lamp.add(at(box(0.05, 0.7, 0.05, 0x2b2f38, 0), 0, 1.45, 0));
  lamp.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.3, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0xf2c94c, side: THREE.DoubleSide })), 0, 1.85, 0));
  lamp.position.set(0.9, 0, -2.0);
  g.add(lamp);

  // 休息角
  const couch = sofa(0xd8d2c7);
  couch.position.set(6.6, 0, 3.0);
  couch.rotation.y = -Math.PI / 2;
  g.add(couch);
  const table = box(1.2, 0.5, 1.6, 0xf3ece0, 0.08);
  table.position.set(5.0, 0.25, 3.0);
  g.add(table);
  for (const [x, z, s] of [[-7.0, -5.6, 1.1], [7.2, -4.6, 0.9], [-7.1, 5.6, 1.2], [7.2, 5.6, 1.0]]) {
    const p = plant(s);
    p.position.set(x, 0, z);
    g.add(p);
  }

  return { group: g, pick, screen, guide };
}

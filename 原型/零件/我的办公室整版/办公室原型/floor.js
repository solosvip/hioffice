// 某个项目的楼层：主管坐最里面，组员按工位坐，都面朝你；去你办公室排队的，工位上留便签
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/CSS2DRenderer.js';
import { room, box, desk, laptop, chair, plant, elevator, canvasPanel, ROOM } from './furniture.js';
import { makeFigure } from './people.js';

const D2 = ROOM.d / 2, W2 = ROOM.w / 2;
const LEAD_SEAT = { desk: [1.5, -3.4], seat: [1.5, -4.4], face: 0 };
const SEATS = [];
for (const z of [0.2, 3.6]) for (const x of [-3.2, 1.0, 5.2]) SEATS.push({ desk: [x, z], seat: [x, z - 1.0], face: 0 });

export function buildFloor(floor, agents) {
  const g = new THREE.Group();
  const pick = [];
  const figures = [];
  g.add(room({ wall: floor.tint || 0xf3f1ec }));

  const lift = elevator();
  lift.position.set(-W2 + 0.05, 0, -3.8);
  g.add(lift);

  // 后墙门牌
  const sign = canvasPanel(4.6, 1.2, 900);
  const { ctx, canvas } = sign;
  ctx.fillStyle = '#2b2f38';
  ctx.beginPath();
  ctx.roundRect(0, 0, canvas.width, canvas.height, 30);
  ctx.fill();
  ctx.fillStyle = '#f4f1ea';
  ctx.font = '600 96px -apple-system,"PingFang SC",sans-serif';
  ctx.fillText(floor.name, 50, 140);
  ctx.font = '400 44px -apple-system,"PingFang SC",sans-serif';
  ctx.fillStyle = '#a7adba';
  ctx.fillText(floor.sub, canvas.width - 40 - ctx.measureText(floor.sub).width, 140);
  sign.tex.needsUpdate = true;
  sign.mesh.position.set(1.5, 3.7, -D2 + 0.02);
  g.add(sign.mesh);

  const members = agents.filter((a) => a.floor === floor.id);
  const lead = members.find((a) => a.lead);
  const rest = members.filter((a) => !a.lead);

  const place = (spot, agent, isLead) => {
    const d = desk(isLead ? 3.2 : 2.6, 1.2, isLead ? 0xf1e3c8 : 0xf3ece0);
    d.position.set(spot.desk[0], 0, spot.desk[1]);
    g.add(d);
    const c = chair(isLead ? 0x2f343d : 0xffffff);
    c.position.set(spot.seat[0], 0, spot.seat[1] + (spot.face === 0 ? -0.4 : 0.4));
    c.rotation.y = spot.face;
    g.add(c);
    const busy = agent && agent.status === 'working';
    const lap = laptop(busy ? 0x7ee2a8 : 0x2a3140, busy ? 0.7 : 0.1);
    lap.position.set(spot.desk[0], 0, spot.desk[1] + (spot.face === 0 ? -0.1 : 0.1));
    lap.rotation.y = spot.face === 0 ? Math.PI : 0;
    g.add(lap);
    if (!agent) return;
    if (agent.status === 'waiting') {
      const note = box(0.5, 0.02, 0.5, 0xf7d46b, 0);
      note.position.set(spot.desk[0] + 0.7, 1.06, spot.desk[1]);
      g.add(note);
      const el = document.createElement('div');
      el.className = 'tag3d note';
      el.innerHTML = `<b>${agent.name}</b><span>去你办公室排队了</span>`;
      const t = new CSS2DObject(el);
      t.position.set(spot.desk[0], 1.9, spot.desk[1]);
      g.add(t);
      return;
    }
    const fig = makeFigure(agent);
    fig.position.set(spot.seat[0], 0, spot.seat[1]);
    fig.rotation.y = spot.face === 0 ? 0 : Math.PI;
    fig.userData.faceY = fig.rotation.y;
    g.add(fig);
    figures.push(fig);
    fig.traverse((m) => { if (m.isMesh) { m.userData.action = 'agent'; m.userData.agentId = agent.id; pick.push(m); } });
  };

  place(LEAD_SEAT, lead, true);
  SEATS.forEach((s, i) => place(s, rest[i], false));

  for (const [x, z, s] of [[-7.0, -5.6, 1.1], [7.1, -5.6, 1.0], [7.2, 5.6, 1.1]]) {
    const p = plant(s);
    p.position.set(x, 0, z);
    g.add(p);
  }
  return { group: g, pick, figures };
}

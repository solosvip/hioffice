// 方案 A「选角台」：像游戏里选角色。轮到的人站上左边的光圈、放得很大；其他人在下面站成一排，
// 一个个蹦蹦跳跳等着。定了 → 他开心地跳起来、蹦出画面，下一个从队里跳上光圈，后面的人依次往前挪一格；
// 待定 → 他跳回队尾；搁置 → 他缩小飞进右上角的搁置栏。
import { mountDesk } from '../共用/desk.js';
import { THREE } from '../共用/stage.js';

const HERO = { x: -2.3, z: 0, s: 2.0 };
const ROW = { z: 2.4, s: 0.56 };

// 队伍在主角右前方站成一排；人多了挤一挤
function slot(i, n) { const gap = Math.min(0.82, 3.9 / Math.max(1, n)); return { x: -0.5 + i * gap, z: ROW.z }; }

const layout = {
  arrange(ctx, ev) {
    const { stage, q, look, need, tag, esc, ago } = ctx;
    const line = q.order.slice(1);
    const ensure = (id, at) => {
      let a = stage.actors.get(id);
      if (!a) {
        a = stage.add(id, look(id), { x: at.x, z: at.z, scale: at.s ?? ROW.s });
        const n = need(id);
        tag(a, `<b>${esc(n.who)}</b><small>等了 ${ago(n.since)}</small>`);
      }
      return a;
    };
    const tagFor = (a, front) => {
      const n = need(a.id);
      a.tagEl.classList.toggle('hide', front);
      a.tagEl.innerHTML = `<b>${esc(n.who)}</b>${q.isDeferred(a.id) ? '<small class="later">待定</small>' : `<small>等了 ${ago(n.since)}</small>`}`;
    };

    if (ev.type === 'init') {
      q.order.forEach((id, i) => {
        const a = ensure(id, i === 0 ? HERO : { ...slot(i - 1, line.length), s: 0.01 });
        if (i === 0) { a.scale(HERO.s); } else { a.scale(ROW.s); a.fig.hop({ height: 0.1 }); }
        a.fig.placeAt(...(i === 0 ? [HERO.x, HERO.z] : [slot(i - 1, line.length).x, ROW.z]));
      });
    }
    const leaving = stage.actors.get(ev.id);
    if (ev.type === 'decide' && leaving) {
      leaving.fig.setStatus('done');
      setTimeout(() => { leaving.scale(1.3); leaving.go(-7.5, -0.6, { step: 0.8 }); }, 650);
      leaving.leave(3200);
    }
    if (ev.type === 'shelve' && leaving) {
      const r = document.querySelector('.shelf').getBoundingClientRect();
      leaving.fig.react();
      setTimeout(() => leaving.fly(stage.along(r.left + 30, r.top + r.height / 2, 7), { ms: 800, s: 0.08, arc: 0.8 }), 250);
      leaving.leave(1150);
    }
    if (ev.type === 'restore') {
      const r = document.querySelector('.shelf').getBoundingClientRect();
      const a = ensure(ev.id, { x: 0, z: 0, s: 0.08 });
      a.fig.root.position.copy(stage.along(r.left + 30, r.top + r.height / 2, 7));
      const to = slot(line.length - 1, line.length);
      a.fly(new THREE.Vector3(to.x, 0, to.z), { ms: 850, s: ROW.s, arc: 0.6 });
    }
    if (ev.type === 'arrive') {
      ensure(ev.id, { x: 6.5, z: ROW.z, s: ROW.s }).fig.react();
    }

    // 所有人按新顺序站好：站第一个的上光圈，后面的依次排在下面；离得越远出发越晚，像一个接一个往前挪
    q.order.forEach((id, i) => {
      const a = ensure(id, { x: 6.5, z: ROW.z });
      if (a.flight) return;
      const to = i === 0 ? HERO : slot(i - 1, line.length);
      const P = a.fig.root.position;
      if (Math.hypot(P.x - to.x, P.z - to.z) > 0.05) {
        const back = i > 0 && P.z < 1.5; // 从光圈回到队里（待定）：从队伍后面绕过去，不挡别人
        a.go(to.x, to.z, { step: i === 0 ? 0.7 : 0.5, delay: ev.type === 'init' ? 0 : 0.25 + i * 0.09, via: back ? [new THREE.Vector3(to.x, 0, 1.2)] : null });
      }
      if (i === 0) a.grow(HERO.s); else a.scale(ROW.s);
      a.fig.setStatus(q.isDeferred(id) ? 'idle' : 'waiting', { quiet: true });
      tagFor(a, i === 0);
    });
    if (q.order[0]) stage.actors.get(q.order[0]).fig.attentionUntil = 1e9;
  },
};

// 光圈：主角脚下一块暖色的光，慢慢呼吸
function spotlight(stage) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grd.addColorStop(0, 'rgba(255,236,200,0.95)'); grd.addColorStop(0.45, 'rgba(255,226,180,0.45)'); grd.addColorStop(1, 'rgba(255,226,180,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(HERO.x, 0.005, HERO.z); stage.scene.add(m);
  let t = 0;
  stage.onTick((dt) => { t += dt; m.material.opacity = 0.75 + Math.sin(t * 1.6) * 0.18; });
}

const desk = mountDesk({
  host: document.getElementById('stage'), ask: document.getElementById('ask'), shelf: document.getElementById('shelf'), info: document.getElementById('info'),
  stage: { fov: 30, pos: [0, 2.5, 10.5], target: [0, 0.95, 0.6] }, layout,
});
spotlight(desk.stage);

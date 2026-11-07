// 方案 B「转盘」：等你的人站成一圈，面朝你的那个就是现在要处理的，最大、最靠前。
// 定了 → 他开心地跳出圈外，整圈一起往前转一格，下一个转到你面前；待定 → 整圈转一格，他被转到这一圈的最后（就在队尾）；
// 搁置 → 他缩小飞进右上角的搁置栏；新来的从圈外跳进来，圈子重新分匀。
import { mountDesk } from '../共用/desk.js';
import { THREE } from '../共用/stage.js';

const C = new THREE.Vector3(-2.1, 0, -0.7); // 圈中心
const R = 2.05;
const FRONT_S = 1.55, BACK_S = 0.8;
const TAU = Math.PI * 2;
const posAt = (ang) => new THREE.Vector3(C.x + Math.sin(ang) * R, 0, C.z + Math.cos(ang) * R);
// 角度差，走短的那边
const diff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

const layout = {
  arrange(ctx, ev) {
    const { stage, q, look, need, tag, esc, ago } = ctx;
    const N = q.order.length;
    const ensure = (id, at, s = BACK_S) => {
      let a = stage.actors.get(id);
      if (!a) {
        a = stage.add(id, look(id), { x: at.x, z: at.z, scale: s });
        const n = need(id);
        tag(a, `<b>${esc(n.who)}</b>`);
      }
      return a;
    };
    const leaving = stage.actors.get(ev.id);
    if (ev.type === 'decide' && leaving) {
      leaving.fig.setStatus('done');
      setTimeout(() => leaving.go(C.x - 6.5, C.z + R + 2.2, { step: 0.85 }), 600);
      leaving.leave(3000);
    }
    if (ev.type === 'shelve' && leaving) {
      const r = document.querySelector('.shelf').getBoundingClientRect();
      leaving.fig.react();
      setTimeout(() => leaving.fly(stage.along(r.left + 30, r.top + r.height / 2, 7), { ms: 800, s: 0.08, arc: 0.8 }), 250);
      leaving.leave(1150);
    }

    q.order.forEach((id, i) => {
      const target = -(i / Math.max(1, N)) * TAU; // 第 0 个在正前方，往后的顺时针排开
      let a = stage.actors.get(id);
      if (!a && ev.type === 'restore' && id === ev.id) {
        const r = document.querySelector('.shelf').getBoundingClientRect();
        a = ensure(id, { x: 0, z: 0 }, 0.08);
        a.fig.root.position.copy(stage.along(r.left + 30, r.top + r.height / 2, 7));
        a.ang = target; a.fly(posAt(target), { ms: 850, s: BACK_S, arc: 0.6 });
      }
      if (!a) {
        const out = posAt(target).sub(C).multiplyScalar(ev.type === 'init' ? 1 : 2.2).add(C); // 新来的从圈外跳进来
        a = ensure(id, out, ev.type === 'init' ? 0.01 : BACK_S);
        a.ang = target;
        if (ev.type === 'init') a.fig.placeAt(out.x, out.z);
      }
      if (a.flight) return;
      // 沿着圈走过去：每一小段弧一个落脚点
      const d = diff(a.ang, target), steps = Math.max(1, Math.ceil(Math.abs(d) * R / 0.8));
      const via = [];
      for (let k = 1; k < steps; k++) via.push(posAt(a.ang + (d * k) / steps));
      const P = a.fig.root.position, to = posAt(target);
      if (P.distanceTo(to) > 0.05) a.go(to.x, to.z, { step: 0.8, via, delay: ev.type === 'init' ? 0.1 * i : 0.2 });
      a.ang = target;
      // 越靠前越大：正前方最大，转到后面就小
      const front = Math.cos(target) * 0.5 + 0.5;
      if (i === 0) a.grow(FRONT_S); else a.scale(BACK_S + (FRONT_S - BACK_S) * 0.25 * front);
      a.fig.setStatus(q.isDeferred(id) ? 'idle' : 'waiting', { quiet: true });
      const n = need(id);
      a.tagEl.classList.toggle('hide', i === 0);
      a.tagEl.innerHTML = `<b>${esc(n.who)}</b>${q.isDeferred(id) ? '<small class="later">待定</small>' : `<small>${ago(n.since)}</small>`}`;
    });
  },
};

// 地上的圈：一圈虚点，慢慢转；正前方那格有一块暖光
function ring(stage) {
  const dots = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ color: 0x1b1d22, transparent: true, opacity: 0.12, depthWrite: false });
  const g = new THREE.CircleGeometry(0.035, 12);
  for (let i = 0; i < 72; i++) {
    const d = new THREE.Mesh(g, m), a = (i / 72) * TAU;
    d.rotation.x = -Math.PI / 2; d.position.set(Math.sin(a) * R, 0.004, Math.cos(a) * R); dots.add(d);
  }
  dots.position.copy(C); stage.scene.add(dots);
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'), grd = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  grd.addColorStop(0, 'rgba(255,236,200,0.95)'); grd.addColorStop(0.5, 'rgba(255,226,180,0.4)'); grd.addColorStop(1, 'rgba(255,226,180,0)');
  x.fillStyle = grd; x.fillRect(0, 0, 256, 256);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.8), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  glow.rotation.x = -Math.PI / 2; glow.position.copy(posAt(0)).setY(0.006); stage.scene.add(glow);
  let t = 0;
  stage.onTick((dt) => { t += dt; dots.rotation.y -= dt * 0.04; glow.material.opacity = 0.7 + Math.sin(t * 1.6) * 0.2; });
}

const desk = mountDesk({
  host: document.getElementById('stage'), ask: document.getElementById('ask'), shelf: document.getElementById('shelf'), info: document.getElementById('info'),
  stage: { fov: 30, pos: [0.2, 5.2, 10.5], target: [-0.4, 1.1, -0.2] }, layout,
});
ring(desk.stage);

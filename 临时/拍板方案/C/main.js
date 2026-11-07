// 方案 C「纵深排队」：等你的人排成一条长队，从远处一直排到你面前；站最前面的离你最近、最大，就是现在要处理的。
// 定了 → 他开心地跳一下、从旁边蹦走，整条队像波浪一样一个接一个往前跳一格；
// 待定 → 他转身沿着队伍旁边走回队尾；搁置 → 他缩小飞进右上角的搁置栏；新来的从远处跑过来排到后面。
import { mountDesk } from '../共用/desk.js';
import { THREE } from '../共用/stage.js';

// 队伍的位置：从你面前往远处，弯一点像真的排队
const LANE = Array.from({ length: 10 }, (_, i) => [-0.6 - 2.1 * (1 - Math.exp(-i / 3)), 3.3 - i * 1.8]);
const slot = (i) => { const p = LANE[Math.min(i, LANE.length - 1)]; return new THREE.Vector3(p[0], 0, p[1] - Math.max(0, i - LANE.length + 1) * 1.8); };
const SIDE = -0.95; // 走回队尾、插到前面时，走队伍旁边这么远
const FRONT_S = 1.35, S = 0.9;

const layout = {
  arrange(ctx, ev) {
    const { stage, q, look, need, tag, esc, ago } = ctx;
    const ensure = (id, at, s = S) => {
      let a = stage.actors.get(id);
      if (!a) {
        a = stage.add(id, look(id), { x: at.x, z: at.z, scale: s });
        tag(a, `<b>${esc(need(id).who)}</b>`);
      }
      return a;
    };
    const leaving = stage.actors.get(ev.id);
    if (ev.type === 'decide' && leaving) {
      leaving.fig.setStatus('done');
      setTimeout(() => leaving.go(1.5, 7.5, { step: 0.85 }), 600);
      leaving.leave(2800);
    }
    if (ev.type === 'shelve' && leaving) {
      const r = document.querySelector('.shelf').getBoundingClientRect();
      leaving.fig.react();
      setTimeout(() => leaving.fly(stage.along(r.left + 30, r.top + r.height / 2, 7), { ms: 850, s: 0.08, arc: 1.2 }), 250);
      leaving.leave(1200);
    }

    q.order.forEach((id, i) => {
      const to = slot(i);
      let a = stage.actors.get(id);
      if (!a && ev.type === 'restore' && id === ev.id) {
        const r = document.querySelector('.shelf').getBoundingClientRect();
        a = ensure(id, { x: 0, z: 0 }, 0.08);
        a.fig.root.position.copy(stage.along(r.left + 30, r.top + r.height / 2, 7));
        a.idx = i; a.fly(to, { ms: 900, s: S, arc: 1 });
      }
      if (!a) {
        const far = ev.type === 'init' ? to : slot(i + 4); // 新来的从远处跑过来
        a = ensure(id, far, ev.type === 'init' ? 0.01 : S);
        if (ev.type === 'init') a.fig.placeAt(far.x, far.z);
        a.idx = ev.type === 'init' ? i : i + 4;
      }
      if (a.flight) return;
      const from = a.idx ?? i;
      if (from !== i) {
        // 往前挪一两格：直接跳过去；跳得远（往后走回队尾、或者被点了插到前面）：沿着队伍旁边走
        const via = [];
        if (Math.abs(from - i) > 1) {
          const dir = from < i ? 1 : -1;
          for (let k = from; k !== i + dir; k += dir) { const p = slot(k); via.push(new THREE.Vector3(p.x + SIDE, 0, p.z)); }
        }
        const delay = ev.type === 'init' ? 0.08 * i : from > i && Math.abs(from - i) === 1 ? 0.12 + i * 0.13 : 0.15;
        a.go(to.x, to.z, { step: 0.7, via, delay });
      }
      a.idx = i;
      if (i === 0) a.grow(FRONT_S); else a.scale(S);
      a.fig.setStatus(q.isDeferred(id) ? 'idle' : 'waiting', { quiet: true });
      const n = need(id);
      a.tagEl.classList.toggle('hide', i === 0);
      a.tagEl.innerHTML = `<b>${esc(n.who)}</b>${q.isDeferred(id) ? '<small class="later">待定</small>' : `<small>${ago(n.since)}</small>`}`;
    });
    // 新来的时候整队回头看一眼
    if (ev.type === 'arrive') for (const id of q.order) { const a = stage.actors.get(id); if (a && id !== ev.id) a.fig.turnTarget = 0.5; }
  },
};

// 地上的队伍线：一条淡淡的虚线，从你面前排到远处
function laneLine(stage) {
  const m = new THREE.MeshBasicMaterial({ color: 0x1b1d22, transparent: true, opacity: 0.1, depthWrite: false });
  const g = new THREE.CircleGeometry(0.03, 10);
  const pts = Array.from({ length: 14 }, (_, i) => slot(i));
  const curve = new THREE.CatmullRomCurve3(pts);
  for (let i = 0; i <= 160; i++) {
    const p = curve.getPoint(i / 160), d = new THREE.Mesh(g, m);
    d.rotation.x = -Math.PI / 2; d.position.set(p.x - 0.5, 0.004, p.z); stage.scene.add(d);
  }
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'), grd = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  grd.addColorStop(0, 'rgba(255,236,200,0.95)'); grd.addColorStop(0.5, 'rgba(255,226,180,0.4)'); grd.addColorStop(1, 'rgba(255,226,180,0)');
  x.fillStyle = grd; x.fillRect(0, 0, 256, 256);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  glow.rotation.x = -Math.PI / 2; glow.position.copy(slot(0)).setY(0.006); stage.scene.add(glow);
  let t = 0;
  stage.onTick((dt) => { t += dt; glow.material.opacity = 0.7 + Math.sin(t * 1.6) * 0.2; });
}

const desk = mountDesk({
  host: document.getElementById('stage'), ask: document.getElementById('ask'), shelf: document.getElementById('shelf'), info: document.getElementById('info'),
  stage: { fov: 42, pos: [4.6, 1.75, 6.4], target: [-2.2, 0.75, -1.6] }, layout,
});
laneLine(desk.stage);

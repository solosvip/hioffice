// 小人的演示数据和操作：人数切换、自动演示、名字开关、点小人。
// 以后接真实数据时，只把这里的示例名单换成汇总程序给的名单
import * as THREE from 'three';
import { Crew } from './crew.js';

const LEAD = { name: '主控', shape: 'dango', color: 'coral', status: 'waiting' };
const ROSTER = [
  { name: 'Claude 2', shape: 'dango', color: 'peach', status: 'working' },
  { name: 'Codex 1', shape: 'cube', color: 'lavender', status: 'waiting' },
  { name: 'Codex 2', shape: 'egg', color: 'mint', status: 'working' },
  { name: 'Claude 3', shape: 'sphere', color: 'ocean', status: 'waiting' },
  { name: 'Codex 3', shape: 'pill', color: 'lemon', status: 'working' },
  { name: '测试', shape: 'marshmallow', color: 'teal', status: 'idle' },
];

export function setupCrew({ scene, camera, dom, onPick }) {
  const crew = new Crew(scene);

  // 要几个人：少了让最后来的先走；多了先把正往电梯走的人叫回来，还不够再让名单里的人坐电梯上来。
  // 已经进了下楼电梯的人叫不回来：记住要的人数，等他们走了再补（每帧看一眼）。真数据那条路不补人，一直是 0
  let want = 0;
  const count = () => crew.members.filter((m) => !m.leaving).length;
  function setCount(n) {
    want = n;
    const active = crew.members.filter((m) => !m.leaving);
    for (let i = active.length - 1; i >= n; i--) crew.remove(active[i]);
    for (const m of crew.members) if (m.leaving && !m.gone && count() < n) crew.recall(m);
    fill();
  }
  function fill() {
    for (const d of ROSTER) {
      if (count() >= want) break;
      if (!crew.members.some((m) => m.name === d.name)) crew.add({ ...d, status: 'working' }, { fromLift: true });
    }
  }

  // 示例数据那一组人：组长 + 名单，调试栏里能改人数、开关自动演示和名字
  function sample() {
    crew.setLead(LEAD);
    ROSTER.forEach((d) => crew.add({ ...d }));
    crew.demo = true;
    want = ROSTER.length;
    const seg = document.getElementById('segCount');
    seg.innerHTML = [1, 2, 3, 4, 5, 6].map((n) => `<button data-v="${n}" aria-pressed="${n === 6}">${n}</button>`).join('');
    seg.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      setCount(Number(b.dataset.v));
    });
    toggle('btnDemo', true, (v) => { crew.demo = v; });
    toggle('btnNames', true, (v) => crew.setShowNames(v));
  }

  // —— 点小人：交给外面弹详情卡（换状态的调试按钮在卡片里） ——
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let pointerIn = false, downAt = null;
  const pick = (e) => {
    ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const bodies = crew.figures.map((f) => f.body);
    const hit = raycaster.intersectObjects(bodies, false)[0];
    return hit ? crew.memberOf(crew.figures[bodies.indexOf(hit.object)]) : null;
  };
  dom.addEventListener('pointermove', (e) => {
    pointerIn = true;
    ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    if (!downAt) dom.parentElement.classList.toggle('point', !!pick(e));
  });
  dom.addEventListener('pointerleave', () => { pointerIn = false; });
  dom.addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
  dom.addEventListener('pointerup', (e) => {
    const moved = downAt ? Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) : 99;
    downAt = null;
    if (moved > 6) return;
    const m = pick(e);
    if (m) { m.f.react(); onPick?.(m); }
  });

  const ctx = { camera, pointerRay: null };
  return {
    crew,
    sample,
    update(dt) {
      crew.update(dt, camera);
      if (count() < want) fill();
      if (pointerIn) { raycaster.setFromCamera(ndc, camera); ctx.pointerRay = raycaster.ray; } else ctx.pointerRay = null;
      for (const f of crew.figures) f.update(dt, ctx);
    },
  };
}

function toggle(id, initial, onChange) {
  const el = document.getElementById(id);
  let v = initial;
  el.setAttribute('aria-pressed', String(v));
  el.addEventListener('click', () => { v = !v; el.setAttribute('aria-pressed', String(v)); onChange(v); });
}

// 设置 C 的会场这一半，跑在真早会那一页里（共用/会场.html 装上的）：抓起一个小人，他那组就跟着跑；放到哪一片就归哪一类，
// 放在台子中间就新开一类。没人在的项目也叫来，打着瞌睡坐着；还空着的那一类留一个虚线圈。圆牌上改名、删、调先后见 圆牌们.js。
// 会场怎么坐、怎么走照旧是 进度/M 的，这里不改它一行；改了什么只告诉外面那一页，由它记账、再喂一份新快照回来，大家照着换座位。
// 和外面怎么说话（postMessage）：
//   进来  { 整理: 开没开, 局 }   { 蹦: 名 }（右边指着谁，谁蹦一蹦）   { 回到: 名 }（小卡关了，键盘停回他的名字牌）
//   出去  { 会场: '能挪了' }   { 会场: '做', 步 }   { 会场: '点', 名, 键 }（键：键盘按的）   { 会场: '指着', 名, 去 }（去：拎着他要放进哪一类）
//         { 会场: '座', 座们: { 名: 名字牌在哪 } }（挪了才说，小卡跟着它站）
import { 空座 } from '../共用/料.js';
import { esc } from '../../共用/写法.js';
import { 起个名 } from '../共用/改名框.js';
import { 地上 } from './地上.js';
import { 圆牌们 } from './圆牌们.js';

const 起步 = 5, 抬 = 0.72, 重 = 24; // 挪过几个像素才算拎；拎多高；放手后掉得多快
const 旁边 = [[-0.72, 0.1], [0.72, 0.1], [0, -0.7]]; // 组员跟着跑，围在他底下
const 不理 = () => {};
const 说 = (话) => parent.postMessage(话, '*');

export function 挪人() {
  document.head.insertAdjacentHTML('beforeend', `<link rel="stylesheet" href="${new URL('./会场里.css', import.meta.url).href}">`);
  const 会 = window.__m.meeting, 场 = 会.stage, { THREE, camera } = 场, 台 = document.querySelector('#people'), 根 = document.documentElement;
  let 开 = false, 局 = { 类们: [], 楼们: [] }, 手 = null, 指 = null;
  const 掉着 = new Set();

  // —— 屏幕上一点 ↔ 地上、人身上 ——
  const 线 = new THREE.Raycaster(), 点 = new THREE.Vector2(), 平 = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), _p = new THREE.Vector3();
  function 照(x, y) {
    const r = 台.getBoundingClientRect();
    点.set(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2);
    线.setFromCamera(点, camera);
  }
  const 落 = (x, y, 高 = 0) => { 照(x, y); 平.constant = -高; return 线.ray.intersectPlane(平, _p) && _p.clone(); };
  const 是空座 = (s) => s.g.id.startsWith(空座);
  const 组 = (名) => 会.seats.find((s) => s.g.id === 名 && !是空座(s));
  function 谁(e) {
    const 座 = e.target.closest('.seat'), 牌 = e.target.closest('.fig-badge');
    if (座) return 组(座.dataset.id);
    if (!牌 && e.target.tagName !== 'CANVAS') return null;
    照(e.clientX, e.clientY);
    const 身 = 牌 ? null : 线.intersectObjects(场.figures.map((f) => f.body), false)[0]?.object;
    const f = 场.figures.find((x) => (牌 ? x.badgeEl === 牌 : x.body === 身));
    return f && 组(f.groupId);
  }

  const 做 = (...步) => 说({ 会场: '做', 步 });
  const 地 = 地上(会, 台), 圆 = 圆牌们(会, 台, { 局: () => 局, 做, 地, 落 });

  // —— 拎起来、带着走、放下 ——
  台.addEventListener('pointerdown', (e) => {
    if (!开 || 手 || e.button || !e.isPrimary || e.target.closest('.on-badges')) return;
    const s = 谁(e);
    if (!s) return;
    手 = { s, id: e.pointerId, 起: [e.clientX, e.clientY], x: e.clientX, y: e.clientY };
    (台.querySelector('.look-layer') ?? 台).setPointerCapture(e.pointerId); // 会场自己听鼠标的那层：拎着时眼睛照样跟手，画面照满帧走
  });
  addEventListener('pointermove', (e) => {
    if (!手 || e.pointerId !== 手.id) return;
    手.x = e.clientX; 手.y = e.clientY;
    if (!手.拎 && Math.hypot(手.x - 手.起[0], 手.y - 手.起[1]) >= 起步) 拎起();
    if (手.拎) 看看();
  });
  addEventListener('pointerup', (e) => {
    if (!手 || e.pointerId !== 手.id) return;
    if (手.拎) return 放下(true);
    const 名 = 手.s.g.id;
    手 = null;
    说({ 会场: '座', 座们: 座们() }); 说({ 会场: '点', 名 });
  });
  addEventListener('pointercancel', () => { if (手?.拎) 放下(false); else 手 = null; });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && 手?.拎) { e.preventDefault(); e.stopImmediatePropagation(); 放下(false); } }, true);

  function 多低(f) { // 照镜头看，身子最底下离他站的那一点多远（照他一倍大算）：扁的、方的都不一样，牌子要挂在它下面
    const 上 = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1), 形 = f.body.geometry.attributes.position;
    let 低 = 0;
    for (let i = 0; i < 形.count; i += 3) 低 = Math.max(低, -_p.fromBufferAttribute(形, i).applyMatrix4(f.body.matrixWorld).sub(f.root.position).dot(上));
    return 低 / f.root.scale.y;
  }
  function 拎起() {
    const { s } = 手, f = s.boss, 牌 = document.createElement('div');
    牌.className = 'hang';
    牌.innerHTML = `<b>${esc(s.g.floor)}</b><span>${esc(s.g.name)}</span><small></small>`;
    台.append(牌);
    掉着.forEach((x) => { if (x.f === f) 掉着.delete(x); });
    f.path = null; f.jump = null; f.leaving = false; f.baseYaw = 0;
    Object.assign(手, { 拎: true, 牌, 态: f.status, 在: f.root.position.clone(), 大: f.size, 歪: 0 });
    Object.assign(手, { 影底: f.shadow.position.y, 原: s.members.map((m) => m.home.clone()) });
    f.setStatus('waiting', { quiet: true }); f.badge.visible = false; // 被拎起来就醒了，睁着眼看你
    手.底 = 多低(f);
    根.classList.add('carrying');
    s.el.classList.add('away');
    看看();
  }
  function 看看() { // 手底下是哪一片
    const { s, 牌, x, y } = 手, 去 = 地.去哪(落(x, y)), 同 = 去?.类 === s.g.line;
    手.去 = 同 ? null : 去;
    地.亮(手.去);
    牌.lastElementChild.textContent = 去?.加 ? '新开一类' : 手.去 ? `归到「${去.类}」` : '';
    说({ 会场: '指着', 名: s.g.id, 去: 去?.加 ? '新的一类' : 手.去?.类 });
  }
  function 带着(dt) {
    const { s, 牌 } = 手, f = s.boss, 半 = f.shape.center.y * f.root.scale.y, 到 = 落(手.x, 手.y, 抬 + 半) ?? 手.在, 前 = 手.在.x;
    const 跟 = 1 - Math.exp(-22 * dt);
    手.在.x += (到.x - 手.在.x) * 跟; 手.在.z += (到.z - 手.在.z) * 跟; 手.在.y += (抬 - 手.在.y) * (1 - Math.exp(-14 * dt));
    f.root.position.copy(手.在);
    const 甩 = Math.max(-0.42, Math.min(0.42, ((前 - 手.在.x) / Math.max(dt, 0.004)) * 0.07)); // 拎着走，身子往后甩
    手.歪 += (甩 - 手.歪) * (1 - Math.exp(-9 * dt)); f.root.rotation.z = 手.歪;
    手.大 += (Math.max(0.72, 手.大) - 手.大) * (1 - Math.exp(-12 * dt)); f.size = 手.大;
    f.shadow.position.y = 手.影底 - 手.在.y / (f.root.scale.y || 1); // 脚下那块影子留在地上
    const 深 = -_p.copy(手.在).applyMatrix4(camera.matrixWorldInverse).z, 一格 = 台.clientHeight / (2 * Math.tan((camera.fov * Math.PI) / 360) * 深);
    _p.copy(手.在).project(camera);
    const 左 = ((_p.x + 1) / 2) * 台.clientWidth, 顶 = ((1 - _p.y) / 2) * 台.clientHeight + 手.底 * f.root.scale.y * 一格 + 12;
    牌.style.transform = `translate(${左.toFixed(1)}px, ${顶.toFixed(1)}px) translateX(-50%)`;
    s.members.forEach((m, i) => { // 组员一路小跑：每落一次地重认一次方向
      const [dx, dz] = 旁边[i], x = 手.在.x + dx, z = 手.在.z + dz;
      if (!m.jump && Math.hypot(x - m.root.position.x, z - m.root.position.z) > 0.4) 场.walkTo(m, x, z, { step: 1.1 });
    });
  }
  function 放下(算) {
    const { s, 牌, 去, 影底, 原 } = 手, 名 = s.g.id, f = s.boss;
    牌.remove(); 根.classList.remove('carrying'); s.el.classList.remove('away');
    地.亮(null);
    f.setStatus(手.态, { quiet: true }); f.badge.visible = !f.badgeEl.hidden; // 原来挂着什么牌子还挂什么
    f.attentionUntil = f.t + 1; f.happyUntil = 算 && 去 ? f.t + 1.4 : 0;
    掉着.add({ f, 快: 0, 影底 });
    手 = null;
    说({ 会场: '指着', 名: null });
    const 回 = () => { 场.walkVia(f, [s.pos], { step: 1.4, face: s.yaw }); s.members.forEach((m, i) => 场.walkVia(m, [原[i]], { step: 1.4, face: s.yaw })); };
    if (!算 || !去) return 回();
    if (去.加) { const 新 = 起个名(局); 圆.等着改(新); 做(['加类', 新], ['归类', 名, 新]); } else 做(['归类', 名, 去.类]);
    setTimeout(() => { if (s.g.line !== (去.加 ? 局.类们.at(-1) : 去.类) && !手) 回(); }, 800); // 外面没认这一笔：别让他站在半路上
  }
  function 往下掉(x, dt) { // 先落地再走：半空里不迈步
    const { f } = x, 位 = f.root.position;
    f.root.rotation.z *= Math.exp(-10 * dt);
    if (位.y > 0) {
      if (f.path) { x.等 = f.path; f.path = null; }
      x.快 += 重 * dt; 位.y = Math.max(0, 位.y - x.快 * dt);
      f.shadow.position.y = x.影底 - 位.y / (f.root.scale.y || 1);
      if (位.y === 0) { f.sqV -= 3.2; f.wobV += 0.8; f.shadow.position.y = x.影底; if (x.等) f.path = x.等; }
    } else if (Math.abs(f.root.rotation.z) < 0.004) { f.root.rotation.z = 0; 掉着.delete(x); }
  }

  // —— 每一帧 ——
  const 座们 = () => Object.fromEntries(会.seats.filter((s) => !是空座(s)).map((s) => {
    const r = s.el.getBoundingClientRect();
    return [s.g.id, { left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom) }];
  }));
  let 上回 = '', 隔 = 0;
  场.onFrame((dt) => {
    if (!开) return;
    for (const s of 会.seats) if (是空座(s)) { // 空座：不画人、不挂牌子，点也点不着
      s.boss.root.visible = s.ring.back.visible = s.ring.front.visible = false;
      s.boss.body.raycast = 不理; s.el.style.visibility = 'hidden';
    }
    地.空着(会.seats.filter(是空座));
    if (手?.拎) 带着(dt);
    for (const x of 掉着) 往下掉(x, dt);
    地.每帧(dt); 圆.每帧();
    if ((隔 += dt) < 0.12) return;
    隔 = 0;
    const 现 = 座们(), 记 = JSON.stringify(现);
    if (记 !== 上回) { 上回 = 记; 说({ 会场: '座', 座们: 现 }); }
  });

  // 指着谁，右边那一行跟着亮：会场自己会给他那组的名字牌标上 hover
  new MutationObserver(() => {
    if (!开 || 手?.拎) return;
    const 现 = 台.querySelector('.seat.hover')?.dataset.id ?? null;
    if (现 !== 指) { 指 = 现; 说({ 会场: '指着', 名: 指?.startsWith(空座) ? null : 指 }); }
  }).observe(台, { subtree: true, attributes: true, attributeFilter: ['class'] });

  // 整理的时候，点人、点牌子不再是「打开这个项目」：那一下不让会场听见。键盘按的（detail 是 0）照样开小卡
  document.addEventListener('click', (e) => {
    if (!开 || !台.contains(e.target) || e.target.closest('.on-badges')) return;
    e.stopPropagation(); e.preventDefault();
    const 名 = !e.detail && e.target.closest('.seat')?.dataset.id;
    if (名) { 说({ 会场: '座', 座们: 座们() }); 说({ 会场: '点', 名, 键: true }); }
  }, true);

  addEventListener('message', ({ source, data }) => {
    if (source !== parent || !data) return;
    if ('蹦' in data) 会.eager(data.蹦);
    if ('回到' in data) 组(data.回到)?.el.focus({ preventScroll: true });
    if (!('整理' in data)) return;
    局 = data.局;
    if (开 !== data.整理) {
      开 = data.整理;
      根.classList.toggle('arranging', 开);
      if (开) 会.setSpeaker(null); else { if (手?.拎) 放下(false); 会.eager(null); }
      地.开(开); 圆.开(开);
    }
    圆.对();
  });
  说({ 会场: '能挪了' });
}

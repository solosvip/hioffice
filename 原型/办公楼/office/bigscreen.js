// 智慧大屏：放在原来白板的位置，像会议室里那种落地移动的会议平板。
//   屏上显示正在看的那一层的总计划，和底部总计划面板是同一份数据；计划内容没变就不重画
//   点一下大屏 → 打开底部的总计划面板
import * as THREE from 'three';
import { mat, metal, put, box, ball, group, rboxGeo, canvasTex, roundRect, FONT } from './kit.js';
import { ZONES } from './layout.js';

const BODY = mat(0x2a2d32, { rough: 0.45, metal: 0.3 });   // 机身：深石墨色
const BEZEL = mat(0x0d0e11, { rough: 0.2 });                // 屏幕外圈的黑玻璃
const SPEAKER = mat(0x3a3d43, { rough: 0.9 });              // 底下一条音箱布
const STAND = metal(0x8f949b, 0.4);                         // 支架：深银
const WHEEL = mat(0x24262b, { rough: 0.6 });

const SW = 1.9, SH = SW * 0.5625;  // 屏幕外形 16:9
const CY = 1.42;                   // 屏幕中心离地高度
const PX = 1024, PY = 576;         // 屏上画面的像素

// 屏上的画面：所有大屏共用一张，计划变了重画这一张
let tex = null, face = null, lastKey = '';
function screenTex() {
  tex ??= canvasTex(PX, PY, (g) => { g.fillStyle = '#14171c'; g.fillRect(0, 0, PX, PY); });
  return tex;
}

export function bigScreen(root) {
  const W = ZONES.bigScreen;
  const g = group(root, W.x, 0, W.z, W.ry);
  // 支架：两根立柱藏在屏后，底下两条前后伸出的脚，各带两个轮子，中间一根横梁
  for (const sx of [-0.42, 0.42]) {
    box(g, 0.07, CY + 0.2, 0.05, STAND, sx, 0.07, -0.08, 0.015);
    box(g, 0.08, 0.05, 0.62, STAND, sx, 0.035, -0.06, 0.02);
    for (const sz of [-0.33, 0.21]) ball(g, 0.035, WHEEL, sx, 0.035, sz);
  }
  box(g, 0.84, 0.06, 0.05, STAND, 0, 0.32, -0.08, 0.015);
  // 屏后挂板、屏下一块小托板
  box(g, 1.1, 0.5, 0.03, STAND, 0, CY - 0.25, -0.06, 0.01);
  box(g, 0.7, 0.025, 0.16, STAND, 0, CY - SH / 2 - 0.14, 0.02, 0.01);
  // 屏幕本体：薄机身 + 一圈窄黑边；底下一条音箱，顶上居中一个摄像头
  put(g, rboxGeo(SW, SH, 0.06, 0.02), BODY, 0, CY, 0);
  put(g, rboxGeo(SW - 0.02, SH - 0.02, 0.006, 0.012), BEZEL, 0, CY, 0.029, { cast: false });
  box(g, SW, 0.07, 0.07, SPEAKER, 0, CY - SH / 2 - 0.07, 0, 0.02);
  box(g, 0.16, 0.04, 0.05, BODY, 0, CY + SH / 2 - 0.005, 0.005, 0.015);
  ball(g, 0.011, BEZEL, 0, CY + SH / 2 + 0.015, 0.03, { cast: false });
  // 发光的画面
  const t = screenTex();
  face = new THREE.Mesh(new THREE.PlaneGeometry(SW - 0.07, SH - 0.07), new THREE.MeshStandardMaterial({
    map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.6, roughness: 0.3,
  }));
  face.position.set(0, CY, 0.0335);
  face.userData.noMerge = true; // 要能点，不和别的合并
  g.add(face);
  return g;
}

// 把一层的总计划画到屏上。floor 是看板里的一层（有 label、name、plan、members）
export function showPlan(floor, needOf) {
  const plan = floor?.plan;
  const 各项 = plan?.items.map((it, i) => [it.title, it.status, it.you, needOf(i), it.count]);
  const key = JSON.stringify([floor?.label, floor?.name, floor?.planNote, plan?.title, 各项]);
  if (key === lastKey) return;
  lastKey = key;
  const cv = screenTex().image, g = cv.getContext('2d');
  draw(g, floor, plan, needOf);
  tex.needsUpdate = true;
}

const INK = '#f3f4f6', INK2 = '#a9afb8', INK3 = '#6b727c', LINE = 'rgba(255,255,255,0.1)';
const GREEN = '#23b26d', ORANGE = '#f4a21f'; // 和 DESIGN.md 的 working、waiting 同一个颜色（画布里引用不了令牌）
function fit(g, text, max) {
  if (g.measureText(text).width <= max) return text;
  while (text.length > 1 && g.measureText(text + '…').width > max) text = text.slice(0, -1);
  return text + '…';
}
function draw(g, floor, plan, needOf) {
  const bg = g.createLinearGradient(0, 0, 0, PY);
  bg.addColorStop(0, '#1b1f26'); bg.addColorStop(1, '#111318');
  g.fillStyle = bg; g.fillRect(0, 0, PX, PY);
  g.textBaseline = 'middle';
  const M = 56;
  if (!floor) return; // 没有可看的层：屏上只有底色
  g.fillStyle = INK3; g.font = `600 22px ${FONT}`; g.textAlign = 'left';
  g.fillText(`${floor?.label ?? ''} ${floor?.name ?? ''} · 总计划`, M, 54);
  if (!plan) {
    g.fillStyle = INK2; g.font = `600 40px ${FONT}`;
    g.fillText('还没有总计划', M, PY / 2);
    g.fillStyle = INK3; g.font = `500 24px ${FONT}`;
    const why = floor.planNote?.startsWith('连不上') ? '问答台回来后自动显示' : '这个项目在问答台上还没开进度';
    g.fillText(floor.planNote ? why : '组长建好后显示在这里', M, PY / 2 + 50);
    return;
  }
  const items = plan.items;
  const done = items.filter((it) => it.status === 'done').length;
  g.fillStyle = INK; g.font = `750 52px ${FONT}`;
  g.fillText(fit(g, plan.title, PX - M * 2 - 220), M, 104);
  g.textAlign = 'right';
  g.font = `750 64px ${FONT}`;
  const tail = ` / ${items.length} 项做完`;
  g.font = `500 24px ${FONT}`; const tw = g.measureText(tail).width;
  g.fillStyle = INK2; g.fillText(tail, PX - M, 110);
  g.font = `750 60px ${FONT}`; g.fillStyle = INK; g.fillText(String(done), PX - M - tw - 4, 104);
  // 进度条：一项一段
  const gap = 8, segW = (PX - M * 2 - gap * (items.length - 1)) / items.length;
  items.forEach((it, i) => {
    g.fillStyle = it.status === 'done' ? GREEN : it.you ? ORANGE : it.status === 'doing' ? 'rgba(47,191,120,0.45)' : 'rgba(255,255,255,0.12)';
    roundRect(g, M + i * (segW + gap), 150, segW, 10, 5); g.fill();
  });
  // 每项一行；超过 5 项分两列
  const cols = items.length > 5 ? 2 : 1, rows = Math.ceil(items.length / cols);
  const colW = (PX - M * 2 - 32 * (cols - 1)) / cols, top = 192, rowH = Math.min(84, (PY - top - 36) / rows);
  items.forEach((it, i) => {
    const c = Math.floor(i / rows), r = i % rows;
    const x = M + c * (colW + 32), y = top + r * rowH, cy = y + rowH / 2;
    if (it.status === 'doing') { g.fillStyle = 'rgba(255,255,255,0.08)'; roundRect(g, x - 12, y + 4, colW + 24, rowH - 8, 16); g.fill(); }
    else if (r > 0) { g.fillStyle = LINE; g.fillRect(x, y, colW, 1.5); }
    // 左边的圈：做完打勾，正在做的绿圈带点（问答台上在等你的那段是橙的），没做的写号
    g.lineWidth = 4;
    if (it.status === 'done') {
      g.fillStyle = GREEN; g.beginPath(); g.arc(x + 20, cy, 19, 0, 7); g.fill();
      g.strokeStyle = '#ffffff'; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(x + 11, cy + 1); g.lineTo(x + 17, cy + 7); g.lineTo(x + 29, cy - 6); g.stroke();
    } else if (it.status === 'doing') {
      const 色 = it.you ? ORANGE : GREEN;
      g.strokeStyle = 色; g.beginPath(); g.arc(x + 20, cy, 17, 0, 7); g.stroke();
      g.fillStyle = 色; g.beginPath(); g.arc(x + 20, cy, 7, 0, 7); g.fill();
    } else {
      g.fillStyle = 'rgba(255,255,255,0.1)'; g.beginPath(); g.arc(x + 20, cy, 19, 0, 7); g.fill();
      g.fillStyle = INK3; g.font = `700 20px ${FONT}`; g.textAlign = 'center'; g.fillText(String(i + 1), x + 20, cy + 1);
    }
    const need = needOf(i);
    const pipW = need ? 120 : 0;
    let countW = 0;
    if (it.count) { // 这一项做完几件 / 一共几件，靠右；问答台上在等你的那段写「等你 N 件」
      const t = it.you ? `等你 ${it.you} 件` : `${it.count[0]}/${it.count[1]}`;
      g.textAlign = 'right'; g.fillStyle = it.you ? ORANGE : INK3; g.font = `600 24px ${FONT}`;
      g.fillText(t, x + colW - pipW, cy + 1);
      countW = g.measureText(t).width + 16;
    }
    g.textAlign = 'left';
    g.fillStyle = it.status === 'todo' ? INK2 : INK;
    g.font = `${it.status === 'doing' ? 700 : 600} 28px ${FONT}`;
    g.fillText(fit(g, it.title, colW - 56 - pipW - countW), x + 52, cy + 1);
    if (need) {
      g.fillStyle = 'rgba(244,162,31,0.2)'; roundRect(g, x + colW - pipW + 8, cy - 18, pipW - 8, 36, 18); g.fill();
      g.fillStyle = ORANGE; g.font = `700 20px ${FONT}`; g.textAlign = 'center';
      g.fillText(`${need} 件等你`, x + colW - pipW / 2 + 4, cy + 1);
    }
  });
}

// 点大屏打开总计划；鼠标移到屏上变成手指。blockers 是挡在前面的东西（小人），点到它们就不算点屏
export function wireBigScreen({ camera, dom, blockers, onOpen }) {
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let downAt = null;
  const hit = (e) => {
    if (!face) return false;
    ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const s = ray.intersectObject(face, false)[0];
    if (!s) return false;
    const b = ray.intersectObjects(blockers(), false)[0];
    return !b || b.distance > s.distance;
  };
  dom.addEventListener('pointermove', (e) => { if (!downAt && hit(e)) dom.parentElement.classList.add('point'); });
  dom.addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
  dom.addEventListener('pointerup', (e) => {
    const moved = downAt ? Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) : 99;
    downAt = null;
    if (moved <= 6 && hit(e)) onOpen();
  });
}

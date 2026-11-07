// 一个小人：身体、会到处看的眼睛、头顶状态牌、地上的影子；神态和动作都在这里
// 对外：new Figure({...})、setStatus、setEyeStyle、hop、walkLoop、react、update(dt, ctx)
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/CSS2DRenderer.js';
import { getShape, surfacePoint } from './shapes.js';
import { makeBadge, setBadge } from './badge.js';

// 调好的一组颜色：饱和但不刺眼，任意几个放在一起不打架；眼睛统一黑色，所以不用黑灰这类深色身体
export const PALETTE = {
  coral: { hex: 0xec7d52, name: '珊瑚橙' },
  apricot: { hex: 0xf39b45, name: '杏子橘' },
  lemon: { hex: 0xf1c347, name: '柠檬黄' },
  matcha: { hex: 0x9cc25c, name: '抹茶绿' },
  mint: { hex: 0x3dbd8a, name: '薄荷绿' },
  teal: { hex: 0x2fb3c4, name: '天青' },
  ocean: { hex: 0x4a8de6, name: '湖水蓝' },
  haze: { hex: 0x8ea8d8, name: '雾霾蓝' },
  grape: { hex: 0x8d72e4, name: '葡萄紫' },
  lavender: { hex: 0xb79deb, name: '薰衣草' },
  peach: { hex: 0xf09aa6, name: '蜜桃粉' },
  cherry: { hex: 0xe35d5f, name: '樱桃红' },
  cocoa: { hex: 0xa8764f, name: '可可棕' },
  oat: { hex: 0xe5d2b2, name: '燕麦' },
  cloud: { hex: 0xf3f1ec, name: '云朵白' },
};

// 各状态的神态：眼皮开合、身体前倾、呼吸幅度
const MOOD = {
  working: { lid: 1, lean: 0.075, breathe: 0.009 },
  waiting: { lid: 1.05, lean: -0.035, breathe: 0.012 },
  done: { lid: 1, lean: 0, breathe: 0.012 },
  idle: { lid: 0.4, lean: 0.03, breathe: 0.02 },
  error: { lid: 0.78, lean: 0.05, breathe: 0.008 },
};

const SPHERE = new THREE.SphereGeometry(1, 48, 32);
const ARC = new THREE.TorusGeometry(1, 0.24, 16, 48, Math.PI);
const CAPSULE = new THREE.CapsuleGeometry(1, 1.5, 16, 40);
// 扁平笑眼的弧：管子粗细 = 0.42 × 半径，和胶囊眼一样粗壮
const FLAT_ARC = new THREE.TorusGeometry(1, 0.42, 12, 48, Math.PI);
const INK = new THREE.MeshPhysicalMaterial({ color: 0x17191e, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06 });
const SCLERA = new THREE.MeshPhysicalMaterial({ color: 0xfbfbf8, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15 });
const SPARK = new THREE.MeshBasicMaterial({ color: 0xffffff });
// 胶囊眼：不受光的纯色，像印在身体上，干净利落
const FLAT_INK = new THREE.MeshBasicMaterial({ color: 0x1a1c21 });

function bodyMaterial(hex) {
  return new THREE.MeshPhysicalMaterial({
    color: hex,
    roughness: 0.62,
    metalness: 0,
    specularIntensity: 0.55,
    sheen: 0.5,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color(0xffffff).multiplyScalar(0.28),
  });
}

let blobTexture;
function blob() {
  if (!blobTexture) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    r.addColorStop(0, 'rgba(30,28,24,0.55)');
    r.addColorStop(0.45, 'rgba(30,28,24,0.22)');
    r.addColorStop(1, 'rgba(30,28,24,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 256);
    blobTexture = new THREE.CanvasTexture(c);
    blobTexture.colorSpace = THREE.SRGBColorSpace;
  }
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: blobTexture, transparent: true, depthWrite: false, toneMapped: false }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.003;
  m.renderOrder = -1;
  return m;
}

// 一只眼睛：贴在身体表面（z 轴朝外）；三种画法——胶囊眼、豆豆眼、有眼白
function makeEye(size) {
  const group = new THREE.Group();
  const lid = new THREE.Group();
  group.add(lid);

  const bean = new THREE.Group();
  const beanInk = new THREE.Mesh(SPHERE, INK);
  beanInk.scale.set(0.058, 0.084, 0.026);
  bean.add(beanInk);
  const s1 = new THREE.Mesh(SPHERE, SPARK);
  s1.scale.set(0.015, 0.017, 0.006);
  s1.position.set(-0.019, 0.036, 0.022);
  const s2 = new THREE.Mesh(SPHERE, SPARK);
  s2.scale.set(0.0065, 0.0065, 0.004);
  s2.position.set(0.02, -0.03, 0.022);
  bean.add(s1, s2);

  const white = new THREE.Group();
  const sclera = new THREE.Mesh(SPHERE, SCLERA);
  sclera.scale.set(0.09, 0.104, 0.03);
  const pupil = new THREE.Group();
  pupil.position.z = 0.019;
  const pupilInk = new THREE.Mesh(SPHERE, INK);
  pupilInk.scale.set(0.05, 0.06, 0.016);
  const p1 = new THREE.Mesh(SPHERE, SPARK);
  p1.scale.set(0.012, 0.013, 0.005);
  p1.position.set(-0.016, 0.022, 0.014);
  pupil.add(pupilInk, p1);
  white.add(sclera, pupil);

  // 胶囊眼：外层按移动方向拉长（stretch），里层转回来保持竖直
  const pill = new THREE.Group();
  const pillInk = new THREE.Mesh(CAPSULE, FLAT_INK);
  pillInk.scale.set(0.056, 0.056, 0.013);
  pill.add(pillInk);
  lid.add(bean, white, pill);

  // 开心时的弯眼（∩）。立体版配豆豆眼/有眼白；扁平版配胶囊眼：纯黑、粗细和胶囊眼一样、两头圆
  const happy = new THREE.Group();
  const happyGloss = new THREE.Mesh(ARC, INK);
  happyGloss.scale.set(0.048, 0.044, 0.035);
  happyGloss.position.set(0, -0.012, 0.004);
  const happyFlat = new THREE.Group();
  const R = 0.055, T = 0.0231;
  const arc = new THREE.Mesh(FLAT_ARC, FLAT_INK);
  arc.scale.set(R, R, 0.008);
  const capL = new THREE.Mesh(SPHERE, FLAT_INK);
  const capR = new THREE.Mesh(SPHERE, FLAT_INK);
  capL.scale.set(T, T, 0.008); capL.position.set(-R, 0, 0);
  capR.scale.set(T, T, 0.008); capR.position.set(R, 0, 0);
  happyFlat.add(arc, capL, capR);
  happyFlat.position.set(0, -0.02, 0.002);
  happy.add(happyGloss, happyFlat);
  happy.visible = false;
  group.add(happy);

  group.scale.setScalar(size);
  return { group, lid, bean, white, pupil, pill, pillInk, happy, happyGloss, happyFlat, quat: new THREE.Quaternion(), placed: false };
}

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));
const angleTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

const _dir = new THREE.Vector3(), _p = new THREE.Vector3(), _n = new THREE.Vector3();
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const _head = new THREE.Vector3(), _v = new THREE.Vector3();

export class Figure {
  constructor({ shape = 'dango', color = PALETTE.coral.hex, lead = false, status = 'working', eyeStyle = 'pill', label = null, gazeDepth = 0 }) {
    this.shape = getShape(shape);
    this.lead = lead; this.gazeDepth = gazeDepth; // gazeDepth：见 update 里「看鼠标」，不传就是 0、和原来一样
    this.root = new THREE.Group();
    this.hopper = new THREE.Group();
    this.squash = new THREE.Group();
    this.root.add(this.hopper);
    this.hopper.add(this.squash);
    this.root.scale.setScalar(lead ? 1.16 : 1);

    this.body = new THREE.Mesh(this.shape.geometry, bodyMaterial(color));
    this.body.castShadow = true;
    this.squash.add(this.body);

    const size = this.shape.face.size;
    this.eyes = [makeEye(size), makeEye(size)];
    for (const e of this.eyes) this.squash.add(e.group);

    const bb = this.shape.geometry.boundingBox;
    this.shadow = blob();
    this.shadowSize = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) * 1.35;
    this.shadow.scale.setScalar(this.shadowSize);
    this.root.add(this.shadow);

    this.badgeEl = makeBadge(status);
    this.badge = new CSS2DObject(this.badgeEl);
    this.badge.position.set(0, this.shape.top + 0.3, 0);
    this.hopper.add(this.badge);

    if (label) {
      this.labelObj = new CSS2DObject(label);
      // 名字放在地面上、朝镜头的那一侧；每帧按镜头方向摆，不跟着转身和跳
      this.labelRadius = Math.max(bb.max.x, bb.max.z) + 0.04;
      this.root.add(this.labelObj);
    }

    // 运动状态
    this.t = rand(0, 10);
    this.home = new THREE.Vector3();
    this.baseYaw = 0;
    this.yaw = 0;
    this.turn = 0;
    this.turnTarget = 0;
    this.sq = 0; this.sqV = 0; this.sqTarget = 0;
    this.wob = 0; this.wobV = 0;
    this.lean = 0;
    this.lidOpen = 1;
    this.look = new THREE.Vector2();
    this.lookVel = new THREE.Vector2();
    this.lookTarget = new THREE.Vector2();
    this.nextGaze = 0;
    this.gazeStep = 0;
    this.nextBlink = this.t + rand(1, 4);
    this.blinkT = -1;
    this.doubleBlink = false;
    this.happyUntil = 0;
    this.attentionUntil = 0;
    this.nextFidget = this.t + rand(1, 3);
    this.jump = null; // 正在跳：{ phase, y, vy, from, to, onLand }
    this.path = null;
    this.eyeStyle = eyeStyle;
    this.setEyeStyle(eyeStyle);
    this.status = null;
    this.setStatus(status, { quiet: true });
  }

  placeAt(x, z, yaw = 0) {
    this.home.set(x, 0, z);
    this.root.position.copy(this.home);
    this.baseYaw = this.yaw = yaw;
    this.root.rotation.y = yaw;
  }

  setEyeStyle(style) {
    this.eyeStyle = style;
    for (const e of this.eyes) {
      e.bean.visible = style === 'bean';
      e.white.visible = style === 'white';
      e.pill.visible = style === 'pill';
      e.happyFlat.visible = style === 'pill';
      e.happyGloss.visible = style !== 'pill';
    }
  }

  setStatus(status, { quiet = false } = {}) {
    if (status === this.status) return;
    this.status = status;
    setBadge(this.badgeEl, status);
    if (!quiet) {
      this.badgeEl.classList.remove('pop');
      void this.badgeEl.offsetWidth;
      this.badgeEl.classList.add('pop');
    }
    this.nextGaze = 0;
    this.gazeStep = 0;
    if (status === 'done' && !quiet) {
      this.hop({ height: 0.32 });
      this.happyUntil = this.t + 1.8;
    }
    if (status === 'waiting' && !quiet) this.hop({ height: 0.16 });
  }

  // 被点了一下：看你、开心地跳一下
  react() {
    this.attentionUntil = this.t + 1.6;
    this.happyUntil = this.t + 1.1;
    this.hop({ height: 0.3 });
  }

  // 跳一下（可以顺便往前挪到 to）
  hop({ height = 0.25, to = null, onLand = null } = {}) {
    if (this.jump) return false;
    this.jump = { phase: 'crouch', time: 0, y: 0, vy: 0, height, from: this.root.position.clone(), to, onLand, air: 0, airTime: 0 };
    return true;
  }

  // 蹦蹦跳跳绕一小圈再回到原位
  walkLoop(radius = 0.8, steps = 9) {
    if (this.path) return;
    const c = this.home.clone().add(new THREE.Vector3(Math.sin(this.baseYaw), 0, Math.cos(this.baseYaw)).multiplyScalar(radius));
    const start = Math.atan2(this.home.x - c.x, this.home.z - c.z);
    const pts = [];
    for (let i = 1; i <= steps; i++) {
      const a = start + (i / steps) * Math.PI * 2;
      pts.push(new THREE.Vector3(c.x + Math.sin(a) * radius, 0, c.z + Math.cos(a) * radius));
    }
    pts[pts.length - 1].copy(this.home);
    this.path = pts;
  }

  // ctx：{ camera, pointerRay }，pointerRay 为空表示鼠标不在画面上；gazeDepth > 0 时把鼠标当成头前面朝镜头这么远（乘身体大小）的一个点，眼睛随鼠标渐进地转，不一偏就甩到最边上（小人画得大时才用，M 方案）
  update(dt, ctx) {
    this.t += dt;
    const t = this.t;
    const mood = MOOD[this.status];

    // —— 走路：一跳一个点，先转身再跳 ——
    let travelYaw = null;
    if (this.path && this.path.length) {
      const next = this.path[0];
      const dx = next.x - this.root.position.x, dz = next.z - this.root.position.z;
      travelYaw = Math.atan2(dx, dz);
      if (!this.jump && Math.abs(angleTo(this.yaw, travelYaw)) < 0.5) {
        this.hop({ height: 0.2, to: next, onLand: () => { this.path.shift(); if (!this.path.length) this.path = null; } });
      }
    }

    // —— 注意力：鼠标靠近就看鼠标；等你时看镜头 ——
    this.root.updateMatrixWorld();
    _head.set(0, this.shape.center.y + 0.12, 0);
    this.root.localToWorld(_head);
    let attend = null, atPointer = false;
    this.near = false;
    if (ctx.pointerRay) {
      ctx.pointerRay.closestPointToPoint(_head, _v);
      const d = _v.distanceTo(_head);
      if (d < 4.5 * this.root.scale.x) { attend = _v.clone(); atPointer = true; }
      this.near = d < 1.9 * this.root.scale.x;
    }
    if (!attend && (this.status === 'waiting' || t < this.attentionUntil)) attend = ctx.camera.position.clone();
    const sleepy = this.status === 'idle' && !(attend && ctx.pointerRay && attend.distanceTo(_head) < 1.2);

    if (attend && !this.path) {
      _v.copy(attend); if (this.gazeDepth && atPointer) { const d = ctx.pointerRay.direction, k = (this.gazeDepth * this.root.scale.x) / (Math.hypot(d.x, d.z) || 1); _v.x -= d.x * k; _v.z -= d.z * k; } // 只往水平方向推，镜头在高处也不会一直翻白眼往上看
      this.root.worldToLocal(_v);
      _v.sub(_head.set(0, this.shape.center.y + 0.12, 0));
      const lx = clamp(Math.atan2(_v.x, Math.max(_v.z, 0.05)) / 0.75, -1, 1);
      const ly = clamp(Math.atan2(_v.y, Math.hypot(_v.x, _v.z)) / 0.6, -1, 1);
      if (t > this.nextGaze || Math.abs(lx - this.lookTarget.x) > 0.18 || Math.abs(ly - this.lookTarget.y) > 0.18) {
        this.setGaze(lx + rand(-0.04, 0.04), ly + rand(-0.03, 0.03));
        this.nextGaze = t + rand(0.5, 1.4);
      }
      this.turnTarget = clamp(lx * (this.near || !ctx.pointerRay ? 0.55 : 0.12) + this.turn, -0.6, 0.6);
    } else {
      this.turnTarget = 0;
      if (this.path) this.setGaze(0, -0.05);
      else if (t > this.nextGaze) this.planGaze();
    }

    // 眼珠：快速跳到目标再停住（扫视），比平滑转动更像活的
    const px = this.look.x, py = this.look.y;
    this.look.x = damp(this.look.x, this.lookTarget.x, 30, dt);
    this.look.y = damp(this.look.y, this.lookTarget.y, 30, dt);
    if (dt > 0) {
      this.lookVel.x = damp(this.lookVel.x, (this.look.x - px) / dt, 40, dt);
      this.lookVel.y = damp(this.lookVel.y, (this.look.y - py) / dt, 40, dt);
    }

    // —— 眨眼 ——
    if (t > this.nextBlink && this.blinkT < 0) {
      this.blinkT = 0;
      this.doubleBlink = Math.random() < 0.18;
      this.nextBlink = t + rand(2, 5.5);
    }
    let blink = 1;
    if (this.blinkT >= 0) {
      this.blinkT += dt;
      const d = this.doubleBlink ? 0.36 : 0.17;
      const local = this.doubleBlink ? (this.blinkT % 0.18) / 0.18 : this.blinkT / 0.17;
      blink = local < 0.38 ? 1 - local / 0.38 : (local - 0.38) / 0.62;
      blink = clamp(blink, 0.06, 1);
      if (this.blinkT > d) this.blinkT = -1;
    }
    const baseLid = sleepy ? mood.lid : Math.max(mood.lid, this.status === 'idle' ? 1 : mood.lid);
    this.lidOpen = damp(this.lidOpen, baseLid, 6, dt);
    const happy = t < this.happyUntil;

    // —— 小动作：干活时敲键盘的轻点头、等你时踮脚、出错时抖一下 ——
    if (t > this.nextFidget && !this.jump && !this.path) {
      if (this.status === 'working') { this.sqV -= rand(0.2, 0.32); this.nextFidget = t + rand(0.22, 0.6) + (Math.random() < 0.15 ? 1.2 : 0); }
      else if (this.status === 'waiting') { this.hop({ height: rand(0.08, 0.13) }); this.nextFidget = t + rand(2.6, 4.4); }
      else if (this.status === 'error') { this.wobV += (Math.random() < 0.5 ? -1 : 1) * 2.6; this.nextFidget = t + rand(2.8, 4.8); }
      else if (this.status === 'done') { if (Math.random() < 0.35) this.happyUntil = t + 0.9; this.nextFidget = t + rand(3, 6); }
      else { this.wobV += (Math.random() < 0.5 ? -1 : 1) * 0.5; this.nextFidget = t + rand(3, 6); }
    }

    // —— 跳：蹲下蓄力 → 拉长腾空 → 落地压扁回弹 ——
    this.sqTarget = 0;
    const J = this.jump;
    if (J) {
      J.time += dt;
      if (J.phase === 'crouch') {
        this.sqTarget = -0.13;
        if (J.time > 0.085) {
          J.phase = 'air';
          J.vy = Math.sqrt(2 * 16 * J.height);
          J.airTime = (2 * J.vy) / 16;
          this.sqV += 2.2;
        }
      } else {
        J.air += dt;
        J.vy -= 16 * dt;
        J.y += J.vy * dt;
        this.sqTarget = clamp(J.vy * 0.018, -0.04, 0.09);
        if (J.to) this.root.position.lerpVectors(J.from, J.to, clamp(J.air / J.airTime, 0, 1));
        if (J.y <= 0) {
          J.y = 0;
          this.sqV -= Math.min(3.2, 1.2 + J.height * 6);
          this.wobV += rand(-0.6, 0.6);
          if (J.to) this.root.position.copy(J.to);
          this.jump = null;
          J.onLand && J.onLand();
        }
      }
      this.hopper.position.y = J.y;
    } else this.hopper.position.y = 0;

    // 弹簧：压扁/拉长、左右晃
    this.sqV += (-260 * (this.sq - this.sqTarget) - 13 * this.sqV) * dt;
    this.sq += this.sqV * dt;
    this.wobV += (-120 * this.wob - 7 * this.wobV) * dt;
    this.wob += this.wobV * dt;

    const br = Math.sin(t * Math.PI * 2 * (this.status === 'idle' ? 0.22 : 0.3)) * mood.breathe;
    const sy = 1 + this.sq + br;
    const sxz = 1 / Math.sqrt(Math.max(0.6, sy));
    this.squash.scale.set(sxz, sy, sxz);
    this.lean = damp(this.lean, this.path ? 0.1 : mood.lean, 5, dt);
    this.squash.rotation.set(this.lean, 0, this.wob * 0.12);

    // 转身
    this.turn = damp(this.turn, this.turnTarget, 4, dt);
    const yawTarget = travelYaw ?? this.baseYaw + this.turn;
    this.yaw += angleTo(this.yaw, yawTarget) * (1 - Math.exp(-(travelYaw !== null ? 10 : 6) * dt));
    this.root.rotation.y = this.yaw;
    if (this.labelObj) {
      _v.copy(ctx.camera.position).sub(this.root.position);
      _v.y = 0;
      if (_v.lengthSq() < 1e-6) _v.set(0, 0, 1);
      _v.normalize().multiplyScalar(this.labelRadius).applyAxisAngle(UP, -this.yaw);
      this.labelObj.position.copy(_v);
    }

    // 影子：跳得越高越小越淡
    const h = this.hopper.position.y;
    this.shadow.scale.setScalar(this.shadowSize * (1 - h * 0.5) * (1 + (sxz - 1) * 0.8));
    this.shadow.material.opacity = clamp(1 - h * 1.4, 0.25, 1);

    this.placeEyes(dt, blink, happy);
  }

  setGaze(x, y) {
    const jumpSize = Math.hypot(x - this.lookTarget.x, y - this.lookTarget.y);
    this.lookTarget.set(clamp(x, -1, 1), clamp(y, -1, 1));
    // 大幅度转眼时偶尔顺带眨一下
    if (jumpSize > 0.7 && this.blinkT < 0 && Math.random() < 0.35) { this.blinkT = 0; this.doubleBlink = false; }
  }

  // 没人理它时，自己看哪里
  planGaze() {
    const t = this.t;
    switch (this.status) {
      case 'working': {
        // 像在看屏幕读东西：一行从左扫到右，偶尔抬头
        const step = this.gazeStep++ % 6;
        if (step === 5 && Math.random() < 0.4) { this.setGaze(rand(-0.3, 0.3), rand(0, 0.2)); this.nextGaze = t + rand(0.7, 1.3); }
        else { this.setGaze(-0.4 + (step % 4) * 0.27, -0.3 + rand(-0.04, 0.04)); this.nextGaze = t + rand(0.28, 0.5); }
        break;
      }
      case 'idle': this.setGaze(rand(-0.6, 0.6), rand(-0.5, 0.1)); this.nextGaze = t + rand(1.6, 3.8); break;
      case 'error': this.setGaze(rand(-0.6, 0.2), rand(-0.6, -0.1)); this.nextGaze = t + rand(0.25, 0.8); break;
      default: this.setGaze(rand(-0.7, 0.7), rand(-0.35, 0.4)); this.nextGaze = t + rand(0.6, 2.2);
    }
  }

  placeEyes(dt, blink, happy) {
    const f = this.shape.face;
    const style = this.eyeStyle;
    // 胶囊眼活动范围大：能一直滑到脸的边上，整张脸都在动
    const range = style === 'pill' ? f.range : [0.4, 0.3];
    const spread = style === 'pill' ? f.spread * 1.3 : f.spread;
    const move = style === 'white' ? 0.38 : 1;
    const speed = Math.hypot(this.lookVel.x, this.lookVel.y);
    const stretch = 1 + clamp(speed * 0.03, 0, 0.55);
    const along = Math.atan2(this.lookVel.y, this.lookVel.x);
    this.happyMix = (this.happyMix ?? 0) + ((happy ? 1 : 0) - (this.happyMix ?? 0)) * (1 - Math.exp(-18 * dt));
    for (let i = 0; i < 2; i++) {
      const e = this.eyes[i];
      const side = i === 0 ? -1 : 1;
      // 笑的时候眼睛平滑地回到脸中间，两只弯眼才左右对称
      const k = (1 - this.happyMix) * move;
      const yaw = side * spread + this.look.x * range[0] * k;
      const pitch = f.pitch + this.look.y * range[1] * k;
      _dir.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
      surfacePoint(this.shape, _dir, _p, _n);
      e.group.position.copy(_p).addScaledVector(_n, 0.003);
      _x.crossVectors(UP, _n).normalize();
      _y.crossVectors(_n, _x);
      _m.makeBasis(_x, _y, _n);
      _q.setFromRotationMatrix(_m);
      if (!e.placed) { e.quat.copy(_q); e.placed = true; } else e.quat.slerp(_q, 1 - Math.exp(-40 * dt));
      e.group.quaternion.copy(e.quat);
      if (style === 'pill') {
        // 眼睛快速移动时顺着方向拉长，停下来恢复
        e.pill.rotation.z = along;
        e.pill.scale.set(stretch, 1 / Math.sqrt(stretch), 1);
        e.pillInk.rotation.z = -along;
      }
      if (style === 'white') e.pupil.position.set(this.look.x * 0.032, this.look.y * 0.034, 0.019);
      e.lid.scale.y = Math.max(0.06, this.lidOpen * blink);
      e.lid.visible = !happy;
      e.happy.visible = happy;
    }
  }
}

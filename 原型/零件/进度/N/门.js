// 门：地上的传送门长什么样。只管画，不管谁进谁出（传送.js）。
// 洞是真往下凹的：一个漏斗，从斜上方看下去，每一点都照「视线碰到漏斗壁的哪儿」算颜色，所以洞口近的那边看得深、远的那边看得见壁。
// 分两层画：洞里那层最先画（小人沉下去的那一截盖在它上面），洞口那圈光、溅起来的水珠、合上以后荡开的波纹后画。
// 对外：造门(THREE, scene, { 仰 }) → { 设({ x, z, 半径, 开 0～1, 色 }), 溅(多少, 往里 | 往外), 荡(), 走(dt), 动着, dispose() }
const 圆顶 = `varying vec2 vP; uniform float uGrow;
void main() { vP = position.xy * uGrow; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy * uGrow, 0.0, 1.0); }`;

const 杂 = `
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}`;

const 洞片 = `precision highp float;
varying vec2 vP;
uniform float uT, uCot, uOpen;
uniform vec3 uC, uDeep, uLight;
// 漏斗在多深处有多宽：口上敞着，往下很快收成一根细的
float wide(float y) { return 0.10 + 0.90 * exp(-1.9 * y); }
void main() {
  float r = length(vP), px = fwidth(r);
  float edge = 1.0 - smoothstep(1.0 - px * 1.5, 1.0, r);
  if (edge <= 0.0) discard;
  float y = 0.0, st = 0.08;
  vec2 q = vP;
  for (int i = 0; i < 30; i++) { y += st; q = vP + vec2(0.0, y * uCot); if (length(q) > wide(y)) break; }
  float a = y - st, b = y;
  for (int i = 0; i < 7; i++) { float m = (a + b) * 0.5; if (length(vP + vec2(0.0, m * uCot)) > wide(m)) b = m; else a = m; }
  y = b; q = vP + vec2(0.0, y * uCot);
  float th = atan(q.y, q.x), k = clamp(y / 1.35, 0.0, 1.0);
  // 两条宽色带一路往里卷，越深卷得越紧；开门、关门时整个再拧一把
  float ph = 2.0 * th + 7.6 * y - uT * 11.0 - (1.0 - uOpen) * 4.0;
  float s = 0.5 + 0.5 * sin(ph), s2 = 0.5 + 0.5 * sin(ph * 2.0 + 1.3 + 1.6 * y);
  vec3 wall = mix(uC, uDeep, smoothstep(0.05, 0.85, k));
  wall = mix(wall, uDeep, smoothstep(0.55, 0.0, s) * 0.55);              // 带子之间的沟
  wall = mix(wall, uLight, smoothstep(0.62, 0.95, s) * (0.78 - 0.4 * k)); // 带子的脊
  wall = mix(wall, vec3(1.0), smoothstep(0.9, 1.0, s) * smoothstep(0.35, 1.0, s2) * 0.5 * (1.0 - k)); // 脊上一线反光
  wall = mix(wall, uLight, smoothstep(0.72, 1.0, k) * 0.85);             // 最里头有光透上来
  // 口沿：靠上那边一圈暗，显出地有厚度
  wall = mix(wall, uDeep, smoothstep(0.80, 1.0, r) * smoothstep(-0.1, 0.9, vP.y) * 0.6);
  gl_FragColor = vec4(wall, 1.0) * edge;
}`;

const 圈片 = `precision highp float;
varying vec2 vP;
uniform float uT, uOpen, uRip;
uniform vec3 uC, uLight;
${杂}
void main() {
  float r = length(vP), th = atan(vP.y, vP.x), px = fwidth(r);
  float w = 0.007 * sin(3.0 * th + uT * 6.0) + 0.004 * sin(4.0 * th - uT * 9.0); // 边在微微晃，像水面，不起棱角
  float d = r - 1.0 + w;
  // 光圈：里沿一线白，外沿这组的颜色
  float band = smoothstep(-0.03 - px, -0.03, d) * (1.0 - smoothstep(0.07, 0.07 + px * 1.5, d));
  float core = exp(-pow((d - 0.006) / 0.026, 2.0));
  vec3 c = mix(mix(uC, uLight, 0.15), vec3(1.0), core * 0.92);
  // 外面漫开的光，浓的那一头绕着洞口跑
  float run = noise(vec3(cos(th - uT * 4.0) * 1.2, sin(th - uT * 4.0) * 1.2, uT * 0.6));
  float glow = d > 0.0 ? exp(-d * 4.6) * (0.16 + 0.42 * run) : 0.0;
  float a = max(band, glow * (1.0 - band)) * smoothstep(0.0, 0.25, uOpen);
  // 合上以后荡开的一圈
  float wave = 0.0;
  if (uRip < 1.0) {
    float at = 0.72 + 1.0 * uRip, t = 0.045 * (1.0 - uRip) + 0.01;
    wave = exp(-pow((r - at) / t, 2.0)) * (1.0 - uRip) * (1.0 - uRip) * 0.7;
  }
  float all = max(a, wave);
  if (all < 0.004) discard;
  gl_FragColor = vec4(mix(uC, c, a / max(all, 0.001)), all);
}`;

// 水珠：每颗从洞口边上出发，抛起来再落回去；大小、快慢各不一样。看着是一颗颗圆珠子，不是方点
const 珠顶 = `attribute vec4 aSeed; // 角度、多快、多高、多大
uniform float uAge, uR, uPx, uIn, uMuch;
varying float vA; varying float vMix;
void main() {
  float life = 0.42 + 0.3 * aSeed.w, t = uAge / life;
  float alive = step(aSeed.y, uMuch) * step(0.0, t) * step(t, 1.0);
  float out_ = mix(0.96 + (0.5 + 0.9 * aSeed.y) * t, 1.55 - 1.2 * t, uIn);
  float turn = aSeed.x + mix(0.35 * t, 2.6 * t, uIn);
  float up = uIn > 0.5 ? 0.05 : (1.0 + 1.5 * aSeed.z) * t * (1.0 - t) * 1.25;
  vec3 p = vec3(cos(turn) * out_ * uR, max(0.02, up), sin(turn) * out_ * uR);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = alive * uPx * (0.028 + 0.062 * aSeed.w * aSeed.w) * (1.0 - t * t);
  vA = alive; vMix = aSeed.z;
}`;
const 珠片 = `precision highp float;
varying float vA; varying float vMix;
uniform vec3 uC, uLight;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0; float r = length(p);
  if (vA < 0.5 || r > 1.0) discard;
  vec3 n = vec3(p.x, -p.y, sqrt(1.0 - r * r));
  float l = 0.72 + 0.36 * dot(n, normalize(vec3(-0.45, 0.7, 0.55)));
  vec3 c = mix(uC, uLight, step(0.55, vMix) * 0.7) * l;
  c = mix(c, vec3(1.0), smoothstep(0.86, 0.97, dot(n, normalize(vec3(-0.45, 0.62, 0.65)))) * 0.8);
  gl_FragColor = vec4(c, 1.0 - smoothstep(0.9, 1.0, r));
}`;

const 珠数 = 18;
export function 造门(THREE, scene, { 仰 }) {
  const 群 = new THREE.Group(); 群.visible = false; scene.add(群);
  const u = {
    uT: { value: Math.random() * 20 }, uCot: { value: 1 / Math.tan(仰) }, uOpen: { value: 0 }, uRip: { value: 1 },
    uC: { value: new THREE.Vector3() }, uDeep: { value: new THREE.Vector3() }, uLight: { value: new THREE.Vector3() },
  };
  const 平 = (几何, 材, 层, y) => {
    const m = new THREE.Mesh(几何, 材);
    m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = 层; m.frustumCulled = false; 群.add(m);
    return m;
  };
  // 洞里：第一个画，不管前后，直接垫在底下（写的是乘过透明度的颜色）
  const 洞 = 平(new THREE.CircleGeometry(1, 96), new THREE.ShaderMaterial({
    vertexShader: 圆顶, fragmentShader: 洞片, uniforms: { ...u, uGrow: { value: 1 } }, depthTest: false, depthWrite: false,
  }), -10, 0);
  const 圈 = 平(new THREE.CircleGeometry(1, 96), new THREE.ShaderMaterial({
    vertexShader: 圆顶, fragmentShader: 圈片, uniforms: { ...u, uGrow: { value: 2 } }, transparent: true, depthWrite: false,
  }), 0.5, 0.008);
  const 珠几何 = new THREE.BufferGeometry(), 种 = new Float32Array(珠数 * 4);
  for (let i = 0; i < 珠数; i++) 种.set([((i + Math.random() * 0.8) / 珠数) * Math.PI * 2, Math.random(), Math.random(), Math.random()], i * 4);
  珠几何.setAttribute('position', new THREE.BufferAttribute(new Float32Array(珠数 * 3), 3));
  珠几何.setAttribute('aSeed', new THREE.BufferAttribute(种, 4));
  const 珠u = { uAge: { value: 9 }, uR: { value: 1 }, uPx: { value: 100 }, uIn: { value: 0 }, uMuch: { value: 1 }, uC: u.uC, uLight: u.uLight };
  const 珠 = new THREE.Points(珠几何, new THREE.ShaderMaterial({ vertexShader: 珠顶, fragmentShader: 珠片, uniforms: 珠u, transparent: true, depthWrite: false }));
  珠.frustumCulled = false; 珠.renderOrder = 2; 群.add(珠);

  const _c = new THREE.Color(), 白 = new THREE.Color(0xffffff), _h = {};
  const 深一档 = (c) => { // 同一个颜色往深里走，不掺黑（掺黑会发灰）
    c.getHSL(_h, THREE.SRGBColorSpace);
    return new THREE.Color().setHSL(_h.h - 0.02, Math.min(1, _h.s * 1.1), _h.l * 0.56, THREE.SRGBColorSpace);
  };
  const 写 = (v, c) => { const s = c.clone().convertLinearToSRGB(); v.set(s.r, s.g, s.b); };
  let 开 = 0, 龄 = 9;
  return {
    群, u,
    设({ x, z, 半径, 开: k, 色, 每米 }) {
      群.position.set(x, 0, z);
      开 = k; u.uOpen.value = k;
      const r = Math.max(0.001, 半径 * k);
      洞.visible = k > 0.01; 洞.scale.set(r, r, 1);
      圈.scale.set(半径 * (k > 0.01 ? k : 1), 半径 * (k > 0.01 ? k : 1), 1);
      珠u.uR.value = 半径; 珠u.uPx.value = 每米 * Math.min(devicePixelRatio, 2);
      if (色) {
        _c.set(色);
        写(u.uC.value, _c); 写(u.uDeep.value, 深一档(_c)); 写(u.uLight.value, _c.clone().lerp(白, 0.72));
      }
    },
    溅(多少 = 1, 往里 = false) { 龄 = 0; 珠u.uMuch.value = 多少; 珠u.uIn.value = 往里 ? 1 : 0; },
    荡() { u.uRip.value = 0; },
    走(dt) {
      u.uT.value += dt; 龄 += dt; 珠u.uAge.value = 龄; 珠.visible = 龄 < 0.8;
      if (u.uRip.value < 1) u.uRip.value = Math.min(1, u.uRip.value + dt / 0.6);
      群.visible = 开 > 0.01 || 龄 < 0.8 || u.uRip.value < 1;
    },
    get 动着() { return 群.visible; },
    get 光() { return u.uLight.value; },
    get 深() { return u.uDeep.value; },
    dispose() { scene.remove(群); for (const m of 群.children) { m.geometry.dispose(); m.material.dispose(); } },
  };
}

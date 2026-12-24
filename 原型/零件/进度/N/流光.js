// 流光：人从这扇门沉下去、从那扇门冒出来之前，一道光贴着地从这边窜到那边，眼睛跟得上他去了哪。像一颗拖着尾巴的彗星：头圆、尾尖，头上白热。
// 对外：造流光(THREE, scene) → { 发({ 从, 到, 色, 秒 }), 走(dt, 每米), 动着, dispose() }
const 几节 = 48;
const 顶 = `attribute vec2 aP; // 沿着尾巴走到哪（0 头、1 尾），左边还是右边
varying vec2 vP; varying float vOn;
uniform vec3 uA, uB, uM; uniform float uHead, uTail, uWide;
vec3 at(float k) { float a = 1.0 - k; return a * a * uA + 2.0 * a * k * uM + k * k * uB; }
void main() {
  float k = clamp(uHead - aP.x * uTail, 0.0, 1.0);
  vec3 p = at(k), dir = at(min(k + 0.01, 1.0)) - at(max(k - 0.01, 0.0)), side = normalize(vec3(-dir.z, 0.0, dir.x));
  float cap = min(1.0, aP.x / 0.09), body = sqrt(max(0.0, 1.0 - (1.0 - cap) * (1.0 - cap))) * pow(1.0 - aP.x, 0.75); // 头是半圆，往后越来越细
  vP = aP; vOn = step(0.0001, uHead - aP.x * uTail) * step(uHead - aP.x * uTail, 1.0);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p + side * aP.y * uWide * body, 1.0);
}`;
const 片 = `precision highp float; varying vec2 vP; varying float vOn; uniform vec3 uC;
void main() {
  float s = abs(vP.y), soft = 1.0 - smoothstep(0.45, 1.0, s);
  vec3 c = mix(uC, vec3(1.0), (1.0 - smoothstep(0.0, 0.5, s)) * pow(1.0 - vP.x, 3.0) * 0.45); // 地是浅的：头上只亮一点，太白反而看不见
  float a = soft * pow(1.0 - vP.x, 1.3) * smoothstep(0.0, 1.0, vOn);
  if (a < 0.004) discard;
  gl_FragColor = vec4(c, a);
}`;
export function 造流光(THREE, scene) {
  const 道们 = [];
  function 新的() {
    const g = new THREE.BufferGeometry(), 点 = [], 面 = [];
    for (let i = 0; i <= 几节; i++) { 点.push(i / 几节, -1, i / 几节, 1); if (i < 几节) { const n = i * 2; 面.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); } }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((几节 + 1) * 6), 3));
    g.setAttribute('aP', new THREE.BufferAttribute(new Float32Array(点), 2)); g.setIndex(面);
    const u = { uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() }, uM: { value: new THREE.Vector3() }, uC: { value: new THREE.Vector3() },
      uHead: { value: 0 }, uTail: { value: 0.4 }, uWide: { value: 0.12 } };
    const 材 = new THREE.ShaderMaterial({ vertexShader: 顶, fragmentShader: 片, uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const m = new THREE.Mesh(g, 材);
    m.frustumCulled = false; m.visible = false; m.renderOrder = 1; scene.add(m);
    const 道 = { m, u, 走着: false, 头: 0, 秒: 0.2 };
    道们.push(道);
    return 道;
  }
  return {
    备好() { if (!道们.length) 新的(); }, // 先造一道备着，不亮
    发({ 从, 到, 色, 秒 = 0.2 }) {
      const 道 = 道们.find((d) => !d.走着) ?? 新的(), { u } = 道, c = new THREE.Color(色).convertLinearToSRGB();
      u.uA.value.set(从.x, 0.04, 从.z); u.uB.value.set(到.x, 0.04, 到.z);
      const dx = 到.x - 从.x, dz = 到.z - 从.z, 弯 = 0.16 * (dx === 0 ? 1 : Math.sign(dx)); // 往外弯一点，不是死板的直线
      u.uM.value.set((从.x + 到.x) / 2 + -dz * 弯, 0.04, (从.z + 到.z) / 2 + dx * 弯 * 0.4);
      u.uC.value.set(c.r, c.g, c.b);
      Object.assign(道, { 走着: true, 头: 0, 秒 });
    },
    走(dt) {
      for (const 道 of 道们) {
        if (!道.走着) continue;
        道.头 += dt / 道.秒;
        const k = Math.min(道.头, 1), e = k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2; // 慢起快走
        道.u.uHead.value = 道.头 <= 1 ? e : 1 + (道.头 - 1) * 1.2;
        道.u.uTail.value = 0.12 + 0.5 * Math.sin(Math.PI * Math.min(1, k)) + (道.头 > 1 ? 0.2 : 0);
        道.走着 = 道.头 < 1.4; 道.m.visible = 道.走着;
      }
    },
    get 动着() { return 道们.some((d) => d.走着); },
    dispose() { for (const { m } of 道们) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); } },
  };
}

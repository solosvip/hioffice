// 切身：让一个小人的身子能穿过传送门。身子和眼睛的材质各加几句：该藏在门里的那一截不画，快进门的地方染上门里的光。
// 平时（没在传送）这几句什么都不做，画出来和原来一个样。给几种门共用，切法写在 u切.x 里：
//   0 平时；1 地上的洞：地面以下的只从洞口里看得见，越深越融进光里；2 光圈扫过：光圈上面（或下面）的不画，切口发亮；3 立着的门：门后面的不画
// 对外：能穿门(THREE, 小人) → { 参（改里面的 value 就行，这个小人的几份材质一起变）, 放掉() 小人拿走时把替他抄的那几份材质还回去 }
const 顶头 = '#include <common>\nvarying vec3 vAt;';
const 顶尾 = '#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.0)).xyz;';
const 片头 = `#include <common>
varying vec3 vAt;
uniform vec4 uCut;   // x 怎么切；y 光圈在多高；z 1 留下面、-1 留上面；w 切口多亮
uniform vec4 uHole;  // 洞（或门）的圆心 x、z，半径，多深算融进去
uniform vec3 uSee;   // 镜头朝哪看
uniform vec3 uGlow;  // 门里的光`;
const 片切 = `void main() {
  float lit = 0.0;
  if (uCut.x > 0.5) {
    if (uCut.x < 1.5) {
      if (vAt.y < 0.0) {
        vec3 q = vAt - uSee * (vAt.y / uSee.y);
        if (distance(q.xz, uHole.xy) > uHole.z) discard;
        lit = smoothstep(0.0, uHole.w, -vAt.y);
      }
    } else if (uCut.x < 2.5) {
      float d = (uCut.y - vAt.y) * uCut.z;
      if (d < 0.0) discard;
      lit = uCut.w * (1.0 - smoothstep(0.0, 0.16, d));
    } else {
      float d = vAt.z - uHole.y;
      if (d < 0.0) discard;
      lit = uCut.w * (1.0 - smoothstep(0.0, 0.2, d));
    }
  }`;
const 片尾 = `#include <dithering_fragment>
  gl_FragColor.rgb = mix(gl_FragColor.rgb, uGlow, gl_FrontFacing ? lit : 1.0);`;

function 改(材, 参) {
  材.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, 参);
    s.vertexShader = s.vertexShader.replace('#include <common>', 顶头).replace('#include <project_vertex>', 顶尾);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', 片头).replace('void main() {', 片切).replace('#include <dithering_fragment>', 片尾);
  };
  材.customProgramCacheKey = () => '能穿门'; // 大家共用一份编好的，头一回传送才不卡
}

export function 能穿门(THREE, f) {
  const 参 = {
    uCut: { value: new THREE.Vector4(0, 0, 1, 1) }, uHole: { value: new THREE.Vector4(0, 0, 1, 1) },
    uSee: { value: new THREE.Vector3(0, -1, 0) }, uGlow: { value: new THREE.Vector3(1, 1, 1) },
  };
  f.body.material.side = THREE.DoubleSide; // 切开以后看得见里面那一面：里面整片是光，看着像实心的
  改(f.body.material, 参);
  const 份 = new Map(); // 眼睛的几份材质是大家共用的，这个小人自己抄一份
  for (const e of f.eyes) e.group.traverse((o) => {
    if (!o.isMesh) return;
    if (!份.has(o.material)) { const m = o.material.clone(); 改(m, 参); 份.set(o.material, m); }
    o.material = 份.get(o.material);
  });
  return { 参, 放掉() { for (const m of 份.values()) m.dispose(); } };
}

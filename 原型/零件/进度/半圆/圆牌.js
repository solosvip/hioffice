// 分类圆牌（用户 11-07）：画进 3D 画面里，前后顺序是「扇形在最下面、圆牌在扇形上面、人在最上面」——人从圆牌前面走过时挡住它。
// 圆牌始终是正圆、屏幕上一样大（不随远近缩放，也不被斜着压扁）：外圈是这一类的进度，中间淡绿填色、写分类名。
// 颜色和意思都和侧栏卡片上的环一样（用户 11-07）：做完的项实心绿、正在做的项淡绿（每组正在做的那一项算一整段）、没做的灰。
// 怎么排在人底下：圆牌沿着「镜头 → 它在地上的位置」那条线推到很远处，屏幕上位置不变，可深度在所有人后面，人一挡就被挡住；
// 扇形先画（renderOrder 更小），圆牌再画在它上面。
// 对外：createBadge(THREE, scene, name, { px, colors: { white, ink, go, font } }) → { set(做完的占几成, 做完加正在做的占几成), place(camera, at, hostH), dispose() }
//   px 屏幕上多大（直径，像素），随时能改：b.px = 72，外圈、字照新的大小重画
const SIZE = 256; // 贴图边长（像素）：比屏幕上的大几倍，高清屏也清楚
const PAD = 0.1; // 四周留给阴影的空（占边长的几成）

// 屏幕上字多大、外圈多粗（像素）。用户 11-07：字和外圈别太挤。圆牌小一号时外圈跟着细，字缩得慢一点，还看得清
const textPx = (px) => 12.5 * Math.sqrt(px / 84), ringPx = (px) => px / 12;

export function createBadge(THREE, scene, name, { px, colors }) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, sizeAttenuation: false, transparent: true, depthWrite: false, toneMapped: false });
  const sprite = new THREE.Sprite(mat);
  sprite.renderOrder = -1;
  scene.add(sprite);
  const mix = (a, b, k) => `#${new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString()}`;
  const C = { fill: mix(colors.white, colors.go, 0.16), track: mix(colors.white, colors.ink, 0.1), part: mix(colors.white, colors.go, 0.35) }; // 淡绿和侧栏一样是 35%
  let shown = [-1, -1];

  function draw([dn, p]) {
    const k = SIZE * (1 - 2 * PAD) / px; // 屏幕上 1 像素 = 贴图上几像素
    const c = SIZE / 2, R = SIZE * (0.5 - PAD), ringW = ringPx(px) * k, ringR = R - ringW / 2 - 2.5 * k;
    ctx.clearRect(0, 0, SIZE, SIZE);
    // 底：一点阴影 + 上白下淡绿的填色
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.14)'; ctx.shadowBlur = SIZE * 0.05; ctx.shadowOffsetY = SIZE * 0.012;
    const g = ctx.createRadialGradient(c, c - R * 0.4, R * 0.1, c, c, R);
    g.addColorStop(0, colors.white); g.addColorStop(1, C.fill);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c, c, R, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // 外圈：灰底、正在做的淡绿、做完的实心绿，从正上方顺时针
    const arc = (k, color) => { if (k <= 0) return; ctx.strokeStyle = color; ctx.beginPath(); ctx.arc(c, c, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, k)); ctx.stroke(); };
    ctx.lineWidth = ringW; ctx.lineCap = 'butt';
    arc(1, C.track); arc(p, C.part); arc(dn, colors.go);
    // 分类名
    ctx.fillStyle = colors.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `750 ${Math.round(textPx(px) * k)}px ${colors.font}`;
    ctx.fillText(name, c, c + SIZE * 0.005);
    tex.needsUpdate = true;
  }

  return {
    // 慢慢转到新的长度（外层每帧调）
    set(dn, p) { if (Math.abs(dn - shown[0]) > 0.002 || Math.abs(p - shown[1]) > 0.002) { shown = [dn, p]; draw(shown); } },
    get shown() { return shown; },
    get px() { return px; },
    set px(n) { if (n !== px) { px = n; draw(shown); } },
    place(camera, at, hostH) {
      const d = at.distanceTo(camera.position), k = Math.min(4, (camera.far * 0.9) / (d || 1));
      sprite.position.copy(camera.position).lerp(at, k); // 同一条视线上、远 k 倍
      const s = (2 * Math.tan((camera.fov * Math.PI) / 360) * px) / (hostH || 1) / (1 - 2 * PAD);
      sprite.scale.set(s, s, 1);
    },
    set visible(v) { sprite.visible = v; },
    dispose() { scene.remove(sprite); tex.dispose(); mat.dispose(); },
  };
}

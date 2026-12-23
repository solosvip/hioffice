// 早会的组长跟过来，站在板子前面一起看。在忙的留在早会干活，来的是在等你的、停下来的、做完了的，最多四个；一个闲着的都没有就空着。
// 和早会同一套小人、同一套光。人站在原地，身后的板子换过去，他们扭头跟着看；板子高、底下地方小，镜头就退一点，人跟着小一点。
// 都往最要紧的那一处看，偶尔蹦一下、瞟一眼旁边的人；鼠标靠近就看鼠标，点一下会笑。
// 小人们(host, 焦点) → { 站(样, 马上), 随(走廊怎么走), 到了() }：焦点() 是最要紧的那处眼下在屏幕上的横坐标；样 { 大, 脚 } 见 摆板.js
import { setupStage } from '../../../进度/M/stage.js';
import { ATTENTION, createModel, lead, stateOf } from '../../../进度/M/model.js';

const 站位 = [[-2, 0.2], [-0.66, -0.55], [0.74, 0.15], [2.06, -0.4]]; // [左右, 前后]，错开站，不排排坐
const 视角 = 20, 俯 = 0.27, 仰头 = -0.16, 少动 = matchMedia('(prefers-reduced-motion: reduce)'); // 镜头张多开（度）、从多高往下看（弧度）
const 随便 = (a, b) => a + Math.random() * (b - a);

export const 闲着的 = () => createModel().groups.filter((g) => stateOf(g) !== 'moving')
  .sort((a, b) => ATTENTION[stateOf(a)] - ATTENTION[stateOf(b)]).slice(0, 站位.length);

export function 小人们(host, 焦点) {
  const 台 = setupStage(host, { fov: 视角 }), { THREE, camera, renderer } = 台;
  台.frame([new THREE.Vector3(), new THREE.Vector3(0, 1, 0)]); // 窗口变大小时它要有个取景才会当场补画，真正的镜头在下面自己摆
  const 来的 = 闲着的(), 中 = 来的.reduce((n, _, i) => n + 站位[i][0], 0) / (来的.length || 1);
  const 人 = 来的.map((g, i) => {
    const f = 台.make({ look: lead(g).look, lead: true });
    f.placeAt(站位[i][0] - 中, 站位[i][1]);
    f.setStatus('done', { quiet: true });
    f.下回 = f.t + 随便(2, 6);
    return f;
  });
  let 亮着 = false, 热身 = 3, 刚来 = false, 指着 = false, 标 = null, 镜 = null, 走着 = null, 上回看 = NaN;

  // —— 镜头：一个身位 镜.大 像素，脚离下边 镜.脚 像素。不在眼前就不画（舞台自己一直在转，把「画」那一步拦下） ——
  const 看向 = new THREE.Vector3(), 画 = renderer.render.bind(renderer);
  renderer.render = (...a) => {
    if (!(亮着 || 热身-- > 0) || !镜) return;
    const w = host.clientWidth, h = host.clientHeight, 远 = h / (2 * Math.tan((视角 * Math.PI) / 360) * 镜.大);
    看向.set(0, (h / 2 - 镜.脚) / (镜.大 * Math.cos(俯)), 0);
    camera.clearViewOffset();
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    camera.position.set(0, 看向.y + Math.sin(俯) * 远, Math.cos(俯) * 远);
    camera.lookAt(看向);
    画(...a);
  };

  // —— 眼睛和身子朝哪边：看板子就顺着屏幕上的方向往上看，看旁边的人就平着看过去 ——
  function 朝(f, 谁) {
    const 我 = 台.screenOf(f).x, 角 = 谁 ? Math.sign(台.screenOf(谁).x - 我) * 1.35 : Math.atan2(上回看 - 我, 镜.大 * 3.6);
    f.看 = [Math.sin(角), Math.cos(角) * 0.95];
    f.baseYaw = Math.sin(角) * 0.5; // 身子慢慢转过去，figure.js 自己带着缓
    f.要转 = true;
  }
  host.addEventListener('pointermove', () => { 指着 = true; });
  host.addEventListener('pointerleave', () => { 指着 = false; });
  台.onPick = (f) => f.react();
  台.onFrame((dt) => {
    if (!亮着 || !镜) return;
    const k = 1 - Math.exp(-9 * dt), 哪 = 焦点();
    for (const 项 of ['大', '脚']) 镜[项] = Math.abs(标[项] - 镜[项]) < 0.05 ? 标[项] : 镜[项] + (标[项] - 镜[项]) * k;
    if (哪 !== 上回看) { 上回看 = 哪; 人.forEach((f) => { f.瞟着 = false; 朝(f); }); } // 板子换过来的一路上，头跟着转
    人.forEach((f, i) => {
      if (指着 || f.t < f.attentionUntil) { f.要转 = true; return; } // 这会儿归鼠标管
      if (f.t > f.下回 && !少动.matches) {
        const 旁边 = 人[i + (i && Math.random() < 0.5 ? -1 : 1)];
        if (f.瞟着) { f.瞟着 = false; 朝(f); f.下回 = f.t + 随便(4, 9); }
        else if (旁边 && Math.random() < 0.55) { f.瞟着 = true; 朝(f, 旁边); f.下回 = f.t + 随便(0.8, 1.5); }
        else { f.hop({ height: 随便(0.08, 0.15) }); f.下回 = f.t + 随便(4, 9); }
      }
      if (f.要转) { f.setGaze(...f.看); f.要转 = false; }
      f.nextGaze = Infinity; // 别自己东张西望
      f.lean = 仰头;
    });
  });

  function 亮(开) {
    if (开 === 亮着) return;
    亮着 = 开;
    host.toggleAttribute('data-on', 开);
    if (开) { 刚来 = true; 镜 = 标 && { ...标 }; 上回看 = NaN; }
  }
  return {
    // 换到要站人的一台：镜头推到多近。马上 是窗口变大小时，一步到位
    站(样, 马上 = false) {
      标 = { 大: 样.大, 脚: 样.脚 };
      if (马上 || !亮着 || !镜) 镜 = { ...标 };
      host.style.setProperty('--cut', `${Math.max(0, Math.round(host.clientHeight - 样.脚 - 样.大 * 1.7))}px`); // 上面用不着的裁掉，别挡着点板子
    },
    // 站人的几台连成一段：屏幕落在这段里，人就站着不动；出了这段，跟着最近的那台一起走。
    // 走廊从 从 走到 往，这里把拐弯的地方换算成走了几分之几，用同一条曲线，和板子一步不差
    随({ 从, 往, 毫秒, 曲, 格们 }) {
      const W = innerWidth, a = Math.min(...格们) * W, b = Math.max(...格们) * W, 在哪 = (x) => (a + x > 0 ? a + x : Math.min(0, b + x));
      走着?.cancel(); 走着 = null;
      亮(格们.length > 0 && Math.min(Math.abs(在哪(从)), Math.abs(在哪(往))) < W);
      host.toggleAttribute('data-still', 亮着 && !毫秒 && !往);
      if (!亮着) return;
      host.style.transform = `translateX(${在哪(往)}px)`;
      if (!毫秒) return;
      const 几处 = [0, ...[-a, -b].map((x) => (x - 从) / (往 - 从)).filter((p) => p > 0 && p < 1).sort((p, q) => p - q), 1];
      走着 = host.animate(几处.map((p) => ({ offset: p, transform: `translateX(${在哪(从 + (往 - 从) * p)}px)` })), { duration: 毫秒, easing: 曲 });
    },
    到了() {
      if (亮着 && 刚来 && !少动.matches) 人.forEach((f, i) => setTimeout(() => f.hop({ height: 0.2 }), 80 * i));
      刚来 = false;
    },
    get 眼下() { return { 亮着, 镜, 标 }; }, // 测试脚本用
  };
}

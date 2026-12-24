// 砌那栋楼的料：楼板、隔墙、每间屋的四面和地、窗面、电梯。每样一次画完（InstancedMesh），楼变宽变高只是改数，不重建。
// 砌料(地盘) → { 砌(排法, 格们, 车) }   格们：Map(钥 → { 楼, 类, 开, 亮 })；车：电梯停在从下往上第几层（可以是小数）
import * as THREE from 'three';
import { C, mat, canvasTex, roundRect } from '../../../办公楼/office/kit.js';
import { 没分类 } from '../共用/楼类.js';
import { 板, 深 } from './格.js';

const 多 = 900, 檐 = 4, 几样 = 4; // 一样最多几块；楼板往外挑出多少；窗面换着用几样，不会一眼看出是同一张
const 亮着 = new THREE.Color(1, 1, 1);
const 白 = 0xfbfaf7;

// 屋里的光是画上去的：灯在头一个人头顶，越往角落越暗。这样十几盏灯不费一点力气
const 画光 = (底, 灯, 暗) => canvasTex(256, 128, (g, w, h) => {
  g.fillStyle = 底; g.fillRect(0, 0, w, h);
  for (const [x, y, r, 色] of 灯) {
    const a = g.createRadialGradient(x * w, y * h, 0, x * w, y * h, r * w);
    a.addColorStop(0, 色); a.addColorStop(1, 色.replace(/[\d.]+\)$/, '0)'));
    g.fillStyle = a; g.fillRect(0, 0, w, h);
  }
  for (const [x0, y0, x1, y1, 深浅] of 暗) {
    const a = g.createLinearGradient(x0 * w, y0 * h, x1 * w, y1 * h);
    a.addColorStop(0, `rgba(120,88,48,${深浅})`); a.addColorStop(1, 'rgba(120,88,48,0)');
    g.fillStyle = a; g.fillRect(0, 0, w, h);
  }
});

// 窗面：一排竖窗，卷帘放得高高低低。画成正好那么大，边才清楚；窗口一变大小就重画
function 画窗(宽, 高) {
  const 倍 = Math.min(3, Math.max(2, devicePixelRatio)), 边 = 9, 缝 = 6, 上 = 9, 下 = 9;
  const 几扇 = Math.max(1, Math.round((宽 - 2 * 边 + 缝) / 50)), 扇宽 = (宽 - 2 * 边 - 缝 * (几扇 - 1)) / 几扇, 扇高 = 高 - 上 - 下;
  let 种 = 7;
  const 随 = () => { 种 = (种 * 16807) % 2147483647; return 种 / 2147483647; };
  const 图 = canvasTex(Math.round(宽 * 倍) * 几样, Math.round(高 * 倍), (g, W, H) => {
    g.scale(W / 几样 / 宽, H / 高);
    for (let 样 = 0; 样 < 几样; 样++) {
      const x0 = 样 * 宽;
      g.fillStyle = '#ffffff'; g.fillRect(x0, 0, 宽, 高);
      for (let i = 0; i < 几扇; i++) {
        const x = x0 + 边 + i * (扇宽 + 缝), 帘 = 随() < 0.24 ? 1 : 随() < 0.3 ? 0.14 : 0.25 + 随() * 0.5;
        g.save();
        roundRect(g, x, 上, 扇宽, 扇高, 2); g.clip();
        const 玻 = g.createLinearGradient(0, 上, 0, 上 + 扇高);
        玻.addColorStop(0, '#c3ced4'); 玻.addColorStop(1, '#dfe6e9');
        g.fillStyle = 玻; g.fillRect(x, 上, 扇宽, 扇高);
        g.fillStyle = '#f5f4f0'; g.fillRect(x, 上, 扇宽, 扇高 * 帘);
        g.fillStyle = 'rgba(80,80,78,0.075)';
        for (let y = 上 + 4; y < 上 + 扇高 * 帘 - 1; y += 4) g.fillRect(x, y, 扇宽, 0.7);
        g.fillStyle = 'rgba(70,70,70,0.17)'; g.fillRect(x, 上 + 扇高 * 帘 - 0.6, 扇宽, 1.2);
        const 影 = g.createLinearGradient(0, 上, 0, 上 + 7);
        影.addColorStop(0, 'rgba(50,56,66,0.26)'); 影.addColorStop(1, 'rgba(50,56,66,0)');
        g.fillStyle = 影; g.fillRect(x, 上, 扇宽, 7);
        g.restore();
        g.fillStyle = 'rgba(70,66,58,0.10)'; g.fillRect(x - 1, 上 + 扇高 + 1, 扇宽 + 2, 1); // 窗台
      }
    }
  });
  图.generateMipmaps = false; 图.minFilter = THREE.LinearFilter; 图.anisotropy = 1;
  return 图;
}

export function 砌料(地盘) {
  const 件 = (geo, 料, { 影 = false, 接 = 影, 色 = false } = {}) => {
    const m = new THREE.InstancedMesh(geo, 料, 多);
    m.frustumCulled = false; m.castShadow = 影; m.receiveShadow = 接;
    if (色) m.setColorAt(0, 亮着);
    地盘.add(m);
    let n = 0;
    const M = new THREE.Matrix4();
    return {
      m,
      开始() { n = 0; },
      放(x, y, z, w, h, d, c) { M.makeScale(w, h, d).setPosition(x, y, z); m.setMatrixAt(n, M); if (c) m.setColorAt(n, c); return n++; },
      完() { m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; },
    };
  };
  // 每面墙自己的「颜色」不当颜色用，当灯亮几成：1 是暖的，0 是关了灯的冷灰
  const 面 = (转, 图) => {
    const 料 = new THREE.MeshBasicMaterial({ map: 图, toneMapped: false });
    料.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `
        float 明 = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
        diffuseColor.rgb = mix(明 * vec3(0.82, 0.842, 0.87), diffuseColor.rgb, vColor.r);`.replaceAll('明', 'lum'));
    };
    return 件(转(new THREE.PlaneGeometry(1, 1)), 料, { 色: true });
  };
  const 灯 = 'rgba(255,253,247,0.98)', 暖 = 'rgba(255,232,186,0.6)';
  const 屋 = {
    后: 面((g) => g, 画光('#f4e6cb', [[0.22, 0.1, 0.66, 灯], [0.8, 0.2, 0.4, 暖]], [[0, 1, 0, 0.55, 0.12], [0, 0, 0.1, 0, 0.12], [1, 0, 0.9, 0, 0.16]])),
    地: 面((g) => g.rotateX(-Math.PI / 2), 画光('#dfc199', [[0.22, 0.5, 0.42, 'rgba(255,243,218,0.7)']], [[0, 0, 0, 0.7, 0.26]])),
    顶: 面((g) => g.rotateX(Math.PI / 2), 画光('#f3e9d8', [[0.22, 0.5, 0.36, 灯]], [[0, 1, 0, 0.3, 0.24]])),
    左: 面((g) => g.rotateY(Math.PI / 2), 画光('#f0e2c8', [[0.3, 0.1, 0.8, 灯]], [[1, 0, 0.3, 0, 0.22], [0, 1, 0, 0.4, 0.1]])),
    右: 面((g) => g.rotateY(-Math.PI / 2), 画光('#eadabd', [], [[0, 0, 0.7, 0, 0.24], [0, 1, 0, 0.4, 0.1]])),
  };
  const 方 = new THREE.BoxGeometry(1, 1, 1);
  const 墙 = 件(方, mat(白, { rough: 0.86 }), { 影: true }), 附墙 = 件(方, mat(0xeeebe5, { rough: 0.92 }), { 影: true });
  // 窗面：整块往上推进楼板里（uv 往上走，推上去的那截不画），露出后面的屋子
  const 推 = new THREE.InstancedBufferAttribute(new Float32Array(多), 1), 哪样 = new THREE.InstancedBufferAttribute(new Float32Array(多), 1);
  const 窗料 = new THREE.MeshStandardMaterial({ roughness: 0.8 }), 窗形 = new THREE.PlaneGeometry(1, 1);
  窗形.setAttribute('aUp', 推); 窗形.setAttribute('aKind', 哪样);
  窗料.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aUp; attribute float aKind; varying float vCut;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>\nvCut = uv.y - aUp; vMapUv = vec2((uv.x + aKind) / ${几样}.0, max(vCut, 0.0));`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vCut;')
      .replace('#include <map_fragment>', 'if (vCut < 0.0) discard;\n#include <map_fragment>');
  };
  const 窗 = 件(窗形, 窗料, { 接: true, 色: true }), 附窗色 = new THREE.Color(0.955, 0.945, 0.925);
  const 井底 = 件(方, new THREE.MeshBasicMaterial({ color: 0xe3e2de, toneMapped: false })), 轿 = 件(方, mat(白, { rough: 0.5 }), { 影: true });
  const 轿窗 = 件(方, new THREE.MeshBasicMaterial({ color: 0xffe9c2, toneMapped: false })), 绳 = 件(方, mat(C.steel, { rough: 0.5 }));
  const 件们 = [...Object.values(屋), 墙, 附墙, 窗, 井底, 轿, 轿窗, 绳], 色 = new THREE.Color();

  let 画过 = '', 等画 = 0;
  function 换窗(宽, 高) { // 正变着大小时先拉伸着，停稳了再重画一张清楚的
    const 要 = `${Math.round(宽)}x${Math.round(高)}`;
    if (要 === 画过) return;
    const 画 = () => { 画过 = 要; 窗料.map?.dispose(); 窗料.map = 画窗(Math.round(宽), Math.round(高)); 窗料.needsUpdate = true; };
    clearTimeout(等画);
    if (!画过) 画(); else 等画 = setTimeout(画, 120);
  }
  function 一间(左, 右, 上, 下, 亮) {
    const w = 右 - 左, h = 下 - 上, x = (左 + 右) / 2, y = -(上 + 下) / 2, z = -深 / 2;
    色.setRGB(亮, 亮, 亮);
    屋.后.放(x, y, -深, w, h, 1, 色); 屋.地.放(x, -下 + 0.2, z, w, 1, 深, 色); 屋.顶.放(x, -上 - 0.2, z, w, 1, 深, 色);
    屋.左.放(左 + 0.2, y, z, 1, h, 深, 色); 屋.右.放(右 - 0.2, y, z, 1, h, 深, 色);
  }
  function 砌(法, 格们, 车) {
    for (const x of 件们) x.开始();
    const { 行, 列, 井, 缝, 顶, 地, 堂, 楼们, 行高, 列宽 } = 法, 附 = 列.get(没分类), 厚 = 深 + 檐, 列号 = [...列.keys()];
    换窗(列宽 - 板, 行高 - 板);
    for (const { 楼, 类, 开, 亮 } of 格们.values()) {
      const r = 行.get(楼), c = 列.get(类);
      if (!r || !c || c[1] - c[0] < 板 * 1.5) continue;
      const [左, 右, 上, 下] = [c[0] + 板 / 2, c[1] - 板 / 2, r[0] + 板 / 2, r[1] - 板 / 2];
      if (开 > 0.01) 一间(左, 右, 上, 下, 亮);
      if (开 > 0.99) continue;
      const n = 窗.放((左 + 右) / 2, -(上 + 下) / 2, -7, 右 - 左, 下 - 上, 1, 类 === 没分类 ? 附窗色 : 亮着);
      推.setX(n, 开); 哪样.setX(n, (楼 * 5 + 列号.indexOf(类) * 3) % 几样);
    }
    推.needsUpdate = 哪样.needsUpdate = true;
    // 楼板、隔墙、背板、女儿墙
    for (const [料, a, b] of [[墙, 井[0], 缝[0]], [附墙, 附[0], 附[1]]]) {
      if (b - a < 2) continue;
      const w = b - a + 板 + 2 * 檐, x = (a + b) / 2;
      for (const y of [...楼们.map((楼) => 行.get(楼)[0]), 堂[0]]) 料.放(x, -y, -深 + 厚 / 2, w, 板, 厚);
      料.放(x, -(顶 - 9), -深 / 2 + 檐 / 2 + 1, w + 4, 11, 厚 + 6);                   // 女儿墙
      料.放(x, -(顶 + 地) / 2, -深 - 3, b - a + 板, 地 - 顶 + 8, 4);                   // 背板：挡住后面的光
    }
    const 立 = (料, x) => 料.放(x, -(顶 + 地) / 2, -深 / 2, 板, 地 - 顶, 深);
    for (const [类, [a, b]] of 列) if (类 !== 没分类) { 立(墙, a); 立(墙, b); }
    立(墙, 井[0]); 立(附墙, 附[0]); 立(附墙, 附[1]);
    一间(井[0] + 板 / 2, 缝[0] - 板 / 2, 堂[0] + 板 / 2, 堂[1], 1);
    一间(附[0] + 板 / 2, 附[1] - 板 / 2, 堂[0] + 板 / 2, 堂[1], 0.4);
    // 电梯：井、轿厢、绳
    const 井中 = (井[0] + 井[1]) / 2, 井内 = 井[1] - 井[0] - 板, 层高 = (堂[0] - 顶) / 楼们.length;
    井底.放(井中, -(顶 + 堂[0]) / 2, -24, 井内, 堂[0] - 顶, 4);
    const 车底 = 堂[0] - 车 * 层高 - 板 / 2 - 2, 车高 = Math.min(层高 - 板 - 8, 44);
    轿.放(井中, -(车底 - 车高 / 2), -12, 井内 - 4, 车高, 14);
    轿窗.放(井中, -(车底 - 车高 * 0.56), -4.6, 井内 - 10, 车高 * 0.5, 1);
    绳.放(井中, -(顶 + 车底 - 车高) / 2, -14, 1.2, Math.max(1, 车底 - 车高 - 顶), 1.2);
    for (const x of 件们) x.完();
  }
  return { 砌 };
}

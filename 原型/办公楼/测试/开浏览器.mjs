// 走查开浏览器都从这里：GitHub 的机器上用存着的那一包（~/walk，见 工具/备走查料.sh，环境里写 WALK_KIT），别处用机器上装着的 Chrome。
// 换成 Mac 应用用的内核（WebKit）跑：环境里写 ENGINE=webkit PW_DIR=<装着配得上的 playwright-core 的目录>
// GitHub 的 Linux 机器没有显卡，3D 全靠处理器硬画：一帧好几秒，编一遍着色器十来秒，走查里到处等超时。
// 所以在那里给网页一支假画笔：three.js 照样搭场景、算位置、数形状、认出点中了谁，只是下笔的那些步都是空的。
// 走查看的是字、位置和点击，不看 3D 的颜色；真画出来对不对，合并后在 Mac 上看（走查内核）。非读像素不可的，开的时候写 { 真画: true }（圆角.mjs）。
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const 包 = process.env.WALK_KIT, 夹 = process.env.PW_DIR ?? 包 ?? fileURLToPath(new URL('./pw', import.meta.url));
if (包) process.env.PLAYWRIGHT_BROWSERS_PATH = `${包}/browsers`; // 要在取 playwright-core 之前写好

function 假画笔() {
  const 样 = WebGL2RenderingContext.prototype, 号 = WebGL2RenderingContext, 真取 = HTMLCanvasElement.prototype.getContext;
  const 都空着 = {}; // 会做事的一律什么都不做（建东西的给个空壳）；能读能写的（比如颜色空间）自己记着，写到系统那份上会被拒
  for (const [名, 件] of Object.entries(Object.getOwnPropertyDescriptors(样))) {
    if (件.get) 都空着[名] = { value: null, writable: true, configurable: true };
    else if (typeof 件.value === 'function' && 名 !== 'constructor') 都空着[名] = { value: 名.startsWith('create') ? () => ({}) : () => null, writable: true };
  }
  const 造 = (画布, 属性) => {
    const 框 = () => new Int32Array([0, 0, 画布.width, 画布.height]);
    const 答 = { [号.VERSION]: () => 'WebGL 2.0', [号.SHADING_LANGUAGE_VERSION]: () => 'WebGL GLSL ES 3.00', [号.VIEWPORT]: 框, [号.SCISSOR_BOX]: 框,
      [号.MAX_TEXTURE_SIZE]: () => 8192, [号.MAX_CUBE_MAP_TEXTURE_SIZE]: () => 8192, [号.MAX_VERTEX_UNIFORM_VECTORS]: () => 1024,
      [号.MAX_FRAGMENT_UNIFORM_VECTORS]: () => 1024, [号.MAX_SAMPLES]: () => 4 };
    const 笔 = Object.assign(Object.create(样, 都空着), {
      getContextAttributes: () => ({ alpha: true, antialias: true, depth: true, stencil: false, ...属性 }),
      getParameter: (哪个) => 答[哪个]?.() ?? 16,
      getShaderPrecisionFormat: () => ({ rangeMin: 127, rangeMax: 127, precision: 23 }),
      getShaderParameter: () => true,
      getProgramParameter: (程序, 哪个) => (哪个 === 号.ACTIVE_UNIFORMS || 哪个 === 号.ACTIVE_ATTRIBUTES ? 0 : true), // 编好了，一个参数都没有
      getShaderInfoLog: () => '', getProgramInfoLog: () => '', getSupportedExtensions: () => [],
      getError: () => 0, isContextLost: () => false, checkFramebufferStatus: () => 号.FRAMEBUFFER_COMPLETE,
    });
    for (const [名, 取] of [['canvas', () => 画布], ['drawingBufferWidth', () => 画布.width], ['drawingBufferHeight', () => 画布.height]]) {
      Object.defineProperty(笔, 名, { get: 取 });
    }
    return 笔;
  };
  const 给过 = new WeakMap();
  HTMLCanvasElement.prototype.getContext = function (种类, 属性) {
    if (!/^webgl2?$/.test(种类)) return 真取.call(this, 种类, 属性);
    if (!给过.has(this)) 给过.set(this, 造(this, 属性));
    return 给过.get(this);
  };
}

// 玻璃底下的磨砂也省掉：画面每动一下，那片模糊都要处理器重算一遍，几段同时走就全堵在这上面。
// 模糊改成 0，不是整个去掉：去掉了，玻璃里固定定位的东西会换参照物，摆的位置就和真的不一样了
function 不磨砂() {
  const 样 = new CSSStyleSheet();
  样.replaceSync(':root { --glass-filter: blur(0px) !important; }');
  document.adoptedStyleSheets = [样];
}

export async function 开浏览器({ 真画 = false, ...参数 } = {}) {
  const { chromium, webkit } = createRequire(`${夹}/package.json`)('playwright-core');
  if (process.env.ENGINE === 'webkit') return webkit.launch();
  const b = await chromium.launch(包 ? { env: { ...process.env, LD_LIBRARY_PATH: `${包}/lib` }, ...参数 } : { channel: 'chrome', ...参数 });
  if (真画 || process.platform !== 'linux') return b;
  const 开一间 = b.newContext.bind(b); // newPage 里头也是先开一间，换这一处两种开法都管到
  b.newContext = async (...话) => {
    const 间 = await 开一间(...话);
    await 间.addInitScript(假画笔);
    await 间.addInitScript(不磨砂);
    return 间;
  };
  return b;
}

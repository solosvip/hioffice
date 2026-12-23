// 「早会」几份走查共用的底子：在「我的办公室」里开一页，快照由测试塞，会场的钟由测试推（节拍.mjs），推到停稳就量，不干等。
// 写成一张表 { 段名: [选项, async (场) => { … }] }，成段(表) 交给 分段.mjs 去走，每段各开一页，走完马上关。
// 选项：大小 [宽, 高]；后缀 接在网址后面；只要会场（右边那几块不装，省下的处理器给会场）；连定时（默认是，见 节拍.mjs）；不接钟（要照真时间看的）
//   场.page 最外面那页；场.f 早会那个框
//   场.推(快照)          塞一份快照，推到会场停稳
//   场.停稳()            没人在走在跳、名字牌不挪了、淡入淡出走完了
//   场.走(几秒)          推这么久的钟，不管停没停
//   场.推到(条件, 参)    推到页面里「条件」成立；30 秒的钟走完还不成立就算没走完
//   场.换大小([宽, 高])  改窗口，推到停稳
//   场.check、场.eq      记一条；没过的当场拍一张，和截图一样放 项目测试文件/真数据早会/
//   场.拍(名)            平常不拍，命令行带 --截图=<目录> 才拍
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { 开浏览器 } from '../../办公楼/测试/开浏览器.mjs';
import { 起小服务 } from '../../办公楼/测试/小服务.mjs';
import { 节拍 } from '../../办公楼/测试/节拍.mjs';

export const 样例 = () => JSON.parse(readFileSync(new URL('../../../看板/测试/样例快照.json', import.meta.url), 'utf8'));
export const 大小们 = [[1440, 900], [1728, 1080], [1100, 760], [900, 900], [960, 640], [1951, 1308]]; // 900 那个是右半边挪到下面的版式；960×640 是应用最小窗口；1951 是用户平时开的
export const 照抄 = (check) => (得, 要, 条) => { // 两样东西写出来一模一样才算对
  const [a, b] = [JSON.stringify(得), JSON.stringify(要)];
  return check(a === b, 条, a === b ? '' : `要 ${b}，得 ${a}`);
};

const 截图到 = process.argv.find((x) => x.startsWith('--截图='))?.slice('--截图='.length);
const 图夹 = 截图到 ?? fileURLToPath(new URL('../../../项目测试文件/真数据早会', import.meta.url));

// 假的推送：替掉 EventSource，脚本自己决定什么时候来哪份快照、什么时候断；连着推送的是最外面那页，往那页塞
function 假推送() {
  window.__真数据 = { 答题: 0 };
  const 都 = [];
  window.EventSource = class {
    constructor() { this.on = {}; 都.push(this); }
    addEventListener(n, f) { this.on[n] = f; }
    close() {}
  };
  window.__推 = (s) => { for (const e of 都) e.on['快照']?.({ data: JSON.stringify(s) }); };
  window.__断 = () => { for (const e of 都) e.onerror?.(); };
}
// 假的答题面板：照 真数据接口.md 的样子（hioffice 自己那个由 看板 那边的测试管）
const 假答题 = `export function setupAnswer({ bounds, onSent, onClose }) {
  let cur = null;
  const el = Object.assign(document.createElement('div'), { id: 'answer-stub', hidden: true });
  el.style.cssText = 'position:fixed;z-index:20;border-radius:20px;background:#fff;'
    + 'box-shadow:0 14px 40px rgba(0,0,0,.14);padding:20px;font:600 15px sans-serif';
  document.body.append(el);
  const place = () => {
    const B = bounds();
    Object.assign(el.style, { left: B.left + 16 + 'px', top: B.top + 'px', width: B.right - B.left - 32 + 'px', height: B.bottom - B.top + 'px' });
  };
  const api = { place, get current() { return cur; },
    open(no, meta) { cur = no; window.__ans.log.push([no, meta]); el.textContent = '答题面板（测试替身）'; el.hidden = false; place(); },
    close() { cur = null; el.hidden = true; } };
  window.__ans = { log: [], send: () => onSent(cur), sent: (no) => onSent(no), bounds,
    close: () => { const no = cur; api.close(); onClose(no); } };
  return api;
}`;
// 今天是哪天、现在几点钉死，「今天」「几分钟前」每次一样；只钉日子，不碰画面的钟
function 钉日子(现在) {
  const 真 = Date;
  window.Date = class extends 真 {
    constructor(...x) { super(...(x.length ? x : [现在])); }
    static now() { return 现在; }
  };
}
// 会场停稳：没人在走在跳（落地压扁那一下也算在动，呼吸只动百分之一二），名字牌不挪了，淡入淡出走完了
function 会停稳() {
  const 动着 = () => {
    const { stage, seats } = window.__m.meeting;
    return stage.figures.some((x) => x.path || x.held?.length) || seats.some(({ boss }) => boss.jump || Math.abs(boss.squash.scale.y - 1) > 0.03);
  };
  const 牌子 = () => [...document.querySelectorAll('.seat')].flatMap((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y]; });
  const 走完动画 = () => { // 一直转的不算。回还有没有在动的
    const 们 = document.getAnimations().filter((a) => a.playState === 'running' && a.effect?.getComputedTiming().endTime < Infinity);
    for (const a of 们) a.finish();
    return 们.length > 0;
  };
  window.__停稳 = async () => {
    let 上回 = null;
    for (let 回 = 0; 回 < 60; 回++) {
      await window.__真帧(); // 窗口变了大小，要真刷新过页面才收到
      const 有动画 = 走完动画();
      for (let i = 0; i < 100 && 动着(); i++) await window.__走拍(4, 20); // 一拍 0.05 秒：会场一步最多迈这么大
      await window.__走拍(4, 20);
      const 在 = 牌子();
      if (!有动画 && !动着() && 上回?.length === 在.length && 在.every((v, i) => Math.abs(v - 上回[i]) < 0.5)) return;
      上回 = 在;
    }
    throw new Error('会场一直没停稳');
  };
}

let 共用 = null; // 浏览器、静态服务一份走查只开一个
const 开场 = () => (共用 ??= Promise.all([开浏览器(), 起小服务()]).then(([浏览器, 台]) => ({ 浏览器, 根: 台.根 })));
const 秒 = (从) => ((performance.now() - 从) / 1000).toFixed(1);

async function 在场(t, 叫, { 大小 = 大小们[0], 后缀 = '', 只要会场 = false, 连定时 = true, 不接钟 = false }, 做) {
  const { 浏览器, 根 } = await 开场(), 从 = performance.now();
  const 间 = await 浏览器.newContext({ viewport: { width: 大小[0], height: 大小[1] } });
  try {
    await 间.addInitScript(假推送);
    await 间.addInitScript(节拍);
    await 间.addInitScript(会停稳);
    await 间.addInitScript(钉日子, 样例().时间 + 60e3); // 快照后一分钟
    const 是 = (尾) => (u) => decodeURIComponent(u.pathname).endsWith(尾);
    await 间.route(是('/办公楼/office/answer.js'), (r) => r.fulfill({ contentType: 'text/javascript', body: 假答题 }));
    await 间.route(是('/办公楼/answer.css'), (r) => r.fulfill({ contentType: 'text/css', body: '' }));
    if (只要会场) await 间.route(是('/动态日记/D/index.html'), (r) => r.abort()); // 右边那几块一块接一块装，头一块不来，后面的也不装
    const page = await 间.newPage(), 错 = [], 图们 = [];
    page.on('pageerror', (e) => 错.push(e.message));
    const 照 = (名) => { mkdirSync(图夹, { recursive: true }); return page.screenshot({ path: `${图夹}/${名}.png` }); };
    const check = (对, 条, 附) => {
      if (!t.check(对, 条, 附)) 图们.push(照(`没过-${叫}-${图们.length + 1}`).catch(() => {}));
      return !!对;
    };
    await page.goto(`${根}/${encodeURIComponent('我的办公室')}/index.html${后缀}`);
    const f = await (await page.waitForSelector('iframe')).contentFrame();
    await f.waitForFunction(() => window.__m);
    if (!不接钟) await f.evaluate((连定时) => window.__接拍({ 连定时 }), 连定时);
    t.说(`（开页 ${秒(从)} 秒）`);
    const 停稳 = () => f.evaluate(() => window.__停稳());
    const 走 = (几秒) => f.evaluate(async (几下) => { await window.__真帧(); await window.__走拍(几下, 20); }, Math.round(几秒 * 20));
    const 场 = {
      page, f, check, eq: 照抄(check), 停稳, 走,
      推: (快照) => f.evaluate((s) => { window.top.__推(s); return window.__停稳(); }, 快照),
      推到: async (条件, 参) => {
        for (let i = 0; i < 150; i++) { if (await f.evaluate(条件, 参)) return; await 走(0.2); }
        throw new Error(`推了 30 秒的钟还没等到：${条件}`);
      },
      换大小: async ([width, height]) => {
        await page.setViewportSize({ width, height });
        await f.evaluate(async (宽) => { while (Math.abs(innerWidth - 宽) > 40) await window.__真帧(); await window.__停稳(); }, width);
      },
      拍: (名) => (截图到 ? 照(名) : null),
    };
    try { await 做(场); } catch (e) { 图们.push(照(`没走完-${叫}`).catch(() => {})); throw e; } finally { await Promise.all(图们); }
    场.eq(错, [], '页面没有报错');
  } finally { await 间.close(); }
}

export const 成段 = (表) => Object.fromEntries(Object.entries(表).map(([名, [选项, 做]]) => [名, (t) => 在场(t, 名, 选项, 做)]));

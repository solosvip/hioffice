// 「早会」几份走查共用的底子：在「我的办公室」里开一页，快照由测试塞，会场的钟由测试推（节拍.mjs），推到停稳就量，不干等。
// 写成一张表 { 段名: [选项, async (场) => { … }] }，成段(表) 交给 分段.mjs 去走，每段各开一页，走完马上关。
// 选项：大小 [宽, 高]；后缀 接在网址后面；只要会场（右边那几块不装，省下的处理器给会场）；只摆（只看位置的：东西照样摆，不走画的那一遍）；
//   连定时（默认是，见 节拍.mjs）
//   场.page 最外面那页；场.f 早会那个框
//   场.推(快照)          塞一份快照，推到会场停稳
//   场.停稳()            没人在走在跳、名字牌不挪了、淡入淡出走完了
//   场.走(几秒)          推这么久的钟，不管停没停
//   场.推到(条件, 参)    推到页面里「条件」成立；30 秒的钟走完还不成立就算没走完
//   场.换大小([宽, 高], 快照)  改窗口，推到停稳；给了快照就等窗口变好再塞，一起停稳
//   场.check、场.eq      记一条；没过的当场拍一张，和截图一样放 项目测试文件/真数据早会/
//   场.拍(名)            平常不拍，命令行带 --截图=<目录> 才拍
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { 开浏览器 } from '../../办公楼/测试/开浏览器.mjs';
import { 起小服务 } from '../../办公楼/测试/小服务.mjs';
import { 节拍 } from '../../办公楼/测试/节拍.mjs';

const 读 = (名) => () => JSON.parse(readFileSync(new URL(`../../../看板/测试/${名}.json`, import.meta.url), 'utf8'));
export const 样例 = 读('样例快照'), 忙闲样例 = 读('样例快照-忙闲'); // 前一份看不出谁在忙，都写在岗；后一份七种样子各有人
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
    let 上回 = null, 刷过 = false;
    for (let 回 = 0; 回 < 90; 回++) {
      const 有动画 = 走完动画();
      for (let i = 0; i < 100 && 动着(); i++) await window.__走拍(4, 20); // 一拍 0.05 秒：会场一步最多迈这么大
      await window.__走拍(4, 20);
      const 在 = 牌子();
      const 不动了 = !有动画 && !动着() && 上回?.length === 在.length && 在.every((v, i) => Math.abs(v - 上回[i]) < 0.5);
      if (不动了 && 刷过) return;
      if (不动了) await window.__真帧(); // 谁变大变小了，要屏幕真刷新过才说：刷新一下再看，还是不动才算停稳
      刷过 = 不动了;
      上回 = 在;
    }
    throw new Error('会场一直没停稳');
  };
}

const 替身 = { '/办公楼/office/answer.js': 假答题, '/办公楼/answer.css': '' };
const 头一块 = '/零件/动态日记/D/index.html'; // 右边那几块一块接一块装，头一块不来，后面的也不装
let 共用 = null; // 浏览器一份走查只开一个；静态服务两个，一个什么都发，一个只发会场
const 开场 = () => (共用 ??= Promise.all([开浏览器(), 起小服务(替身), 起小服务({ ...替身, [头一块]: null })])
  .then(([浏览器, 全, 会场]) => ({ 浏览器, 全, 会场 })));
const 秒 = (从) => ((performance.now() - 从) / 1000).toFixed(1);
const 歇 = (毫秒) => new Promise((好) => { setTimeout(好, 毫秒); });

// 开一页最多等 30 秒，等不到就说停在哪一步：只写「超时」，下回还是不知道它卡在哪。
// 从脚本这边隔一会儿问一句，不用 playwright 的 waitForFunction：它靠画面循环来看，那一页要是一直不刷新，开好了也等不到
async function 等会场(f, 连定时) {
  let 步 = '会场那一页还没装起来', 过了 = false;
  const 问 = (做, 参) => f.evaluate(做, 参).catch(() => null); // 正换页的那一下问不了，下回再问
  const 等 = async () => {
    while (!await 问(() => !!window.__m)) { if (过了) return false; await 歇(50); }
    步 = '会场装起来了，画面一下都没刷新';
    await f.evaluate((连定时) => window.__接拍({ 连定时 }), 连定时);
    return true;
  };
  if (await Promise.race([等(), 歇(30e3)])) return;
  过了 = true;
  const 样 = await Promise.race([问(() => `${document.readyState}，取来 ${performance.getEntriesByType('resource').length} 个文件`), 歇(2e3)]);
  throw new Error(`等了 30 秒：${步}（${样 ?? '那一页不答话'}）`);
}

const 拍一张 = async (page, 名) => { mkdirSync(图夹, { recursive: true }); return page.screenshot({ path: `${图夹}/${名}.png` }); };

async function 在场(t, 叫, { 大小 = 大小们[0], 后缀 = '', 只要会场 = false, 只摆 = false, 连定时 = true }, 做) {
  const { 浏览器, 全, 会场 } = await 开场(), 从 = performance.now(), { 根 } = 只要会场 ? 会场 : 全;
  const 间 = await 浏览器.newContext({ viewport: { width: 大小[0], height: 大小[1] } }), 错 = [], 没拿到 = [], 图们 = [];
  let page;
  try {
    await 间.addInitScript(假推送);
    await 间.addInitScript(节拍);
    await 间.addInitScript(会停稳);
    await 间.addInitScript(钉日子, 样例().时间 + 60e3); // 快照后一分钟
    page = await 间.newPage();
    page.on('pageerror', (e) => 错.push(e.message));
    page.on('requestfailed', (q) => 没拿到.push(`${decodeURI(new URL(q.url()).pathname)} ${q.failure()?.errorText}`));
    const 照 = (名) => 拍一张(page, 名);
    const check = (对, 条, 附) => {
      if (!t.check(对, 条, 附)) 图们.push(照(`没过-${叫}-${图们.length + 1}`).catch(() => {}));
      return !!对;
    };
    await page.goto(`${根}/${encodeURIComponent('我的办公室')}/index.html${后缀}`, { waitUntil: 'commit' });
    const f = await (await page.waitForSelector('iframe')).contentFrame();
    await 等会场(f, 连定时);
    if (只摆) {
      await f.evaluate(() => {
        const { renderer, scene, camera } = window.__m.meeting.stage;
        renderer.render = () => { scene.updateMatrixWorld(); camera.updateMatrixWorld(); }; // 画之前先把每样东西的位置算好，牌子跟着它走
      });
    }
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
      换大小: async ([width, height], 快照) => {
        await Promise.all(图们); // 没过的那张还在拍就换窗口，拍完浏览器会把窗口弹回原来那么大，后面几条就都量错了
        await page.setViewportSize({ width, height });
        await f.evaluate(async (宽) => { do await window.__真帧(); while (Math.abs(innerWidth - 宽) > 40); }, width);
        await (快照 ? 场.推(快照) : 停稳());
      },
      拍: (名) => (截图到 ? 照(名) : null),
    };
    await 做(场);
    await Promise.all(图们);
    场.eq(错, [], '页面没有报错');
  } catch (e) { // 没走完：拍一张，网页自己报的错、没拿到的文件一起写进日志
    图们.push(拍一张(page, `没走完-${叫}`).catch(() => {}));
    await Promise.all(图们);
    e.stack += `\n    网页报的错：${错.join('；') || '没有'}\n    没拿到的文件：${没拿到.join('；') || '没有'}`;
    throw e;
  } finally { await 间.close(); }
}

export const 成段 = (表) => Object.fromEntries(Object.entries(表).map(([名, [选项, 做]]) => [名, (t) => 在场(t, 名, 选项, 做)]));

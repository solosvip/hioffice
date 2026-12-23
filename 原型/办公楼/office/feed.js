// 看板快照从哪来：看板服务（看板/服务.py）发的网页连着它，有变化就推过来；预览服务打开的原型没有快照，照旧用示例数据。
// 是不是真数据只看网页是谁发的（服务在 <head> 里插一句 window.__真数据），连不上时照实说，绝不退回示例数据冒充。
// 快照长什么样见 看板/快照.py 开头，真例子见 看板/测试/样例快照.json。
// 对外：
//   live               是不是真数据
//   answerPort         答题那一页的端口（answer.js 用）
//   subscribe(fn)      fn(快照)：第一份到了、每次变了都叫；和看板服务断了叫 fn({ ...上一份, 断了: true })，连上后再给新的
//   subscribeBoss(fn)  总控那一路，用法和 subscribe 一样，fn(总控) 见 .scratch/看板第一版/真数据接口.md「跟总控说话」。
//                      有人听，那条连接才带上 ?boss=1：带了，看板服务才隔一会儿去问一次 Rex 和 Claude Code
//   looksOf(快照组)    这一组每个人的样子 Map(名字 → [形状, 颜色])：同一个名字在早会和楼层页里永远一个样，组里尽量不撞色
//   colorOf(楼)        这一组的代表色（样式令牌 --c-<颜色> 里的名字）
//   beijing(毫秒)      北京时间 { 月, 日, 周, 时, 分, 时分, 日序 }：页面上的几点几号都用它（用户 12-12 定）
const mark = globalThis.__真数据 ?? null;
export const live = !!mark;
export const answerPort = mark?.答题 ?? 0;

const fns = new Set(), bossFns = new Set();
let last = null, raw = '', boss = null, es = null, 带总控 = false;
// 一块出错不连累别的块：报出来，接着告诉下一个
const tell = (给, 份) => { for (const fn of 给) try { fn(份); } catch (e) { reportError(e); } };

// 嵌在别的页面里（「我的办公室」里的每一块）就用外层收到的，整页只开一条长连接：
// 浏览器对同一个地址最多同时连 6 条，一块开一条的话，再加两块别的请求就全卡住。外层是别家的网页时读不到，自己连
function outer(名) {
  try { return parent === window ? null : parent[名]; } catch { return null; }
}

// 整页就这一条。原来那条没带总控、后来有人要听，就换成带的，不另开第二条
function open() {
  es?.close();
  带总控 = bossFns.size > 0;
  es = new EventSource(`/api/events${带总控 ? '?boss=1' : ''}`);
  es.addEventListener('快照', (e) => {
    if (e.data === raw && !last.断了) return; // 换了一条，头一份多半和手上的一样：不惊动各块
    raw = e.data; last = JSON.parse(raw); tell(fns, last);
  });
  es.addEventListener('总控', (e) => { boss = JSON.parse(e.data); tell(bossFns, boss); });
  es.onerror = () => {
    if (last && !last.断了) { last = { ...last, 断了: true }; tell(fns, last); }
    if (boss && !boss.断了) { boss = { ...boss, 断了: true }; tell(bossFns, boss); }
  };
}

function connect() {
  const 订 = outer('__订快照');
  if (!订) { open(); return; }
  es = 订;
  queueMicrotask(() => addEventListener('pagehide', 订((快照) => { last = 快照; tell(fns, last); }))); // 这一块被拿掉时退订
}

export function subscribe(fn) {
  if (!live) return () => {};
  fns.add(fn);
  if (!es) connect(); else if (last) fn(last);
  return () => fns.delete(fn);
}

export function subscribeBoss(fn) {
  if (!live) return () => {};
  const 订 = outer('__订总控');
  if (订) { const 退 = 订(fn); addEventListener('pagehide', 退); return 退; }
  bossFns.add(fn);
  if (!带总控) open(); else if (boss) fn(boss);
  return () => { if (bossFns.delete(fn) && !bossFns.size) { boss = null; open(); } };
}
if (live) Object.assign(globalThis, { __订快照: subscribe, __订总控: subscribeBoss });

const SHAPES = ['sphere', 'egg', 'dango', 'mochi', 'pill', 'marshmallow', 'cube', 'onigiri', 'star', 'drop'];
const COLORS = ['coral', 'mint', 'ocean', 'lemon', 'grape', 'teal', 'peach', 'matcha', 'apricot', 'lavender', 'cherry', 'haze', 'cocoa', 'oat'];
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; };

export function looksOf(组) {
  const out = new Map(), used = new Set();
  for (const name of 组.人.map((p) => p.名).sort()) { // 按名字排好再挑：谁先来不影响样子
    const h = hash(name);
    let k = h % COLORS.length;
    for (let i = 0; i < COLORS.length && used.has(k); i++) k = (k + 1) % COLORS.length;
    used.add(k);
    out.set(name, [SHAPES[(h >>> 8) % SHAPES.length], COLORS[k]]);
  }
  return out;
}

export const colorOf = (楼) => COLORS[楼 % COLORS.length];

export function beijing(t) {
  const d = new Date(t + 8 * 36e5), two = (n) => String(n).padStart(2, '0');
  return { 月: d.getUTCMonth() + 1, 日: d.getUTCDate(), 周: '日一二三四五六'[d.getUTCDay()], 时: d.getUTCHours(), 分: d.getUTCMinutes(),
    时分: `${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`, 日序: Math.floor(d / 864e5) };
}

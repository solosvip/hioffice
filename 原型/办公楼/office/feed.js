// 看板快照从哪来：看板服务（看板/服务.py）发的网页连着它，有变化就推过来；预览服务打开的原型没有快照，照旧用示例数据。
// 是不是真数据只看网页是谁发的（服务在 <head> 里插一句 window.__真数据），连不上时照实说，绝不退回示例数据冒充。
// 快照长什么样见 看板/快照.py 开头，真例子见 看板/测试/样例快照.json。
// 对外：
//   live               是不是真数据
//   answerPort         答题那一页的端口（answer.js 用）
//   subscribe(fn)      fn(快照)：第一份到了、每次变了都叫；和看板服务断了叫 fn({ ...上一份, 断了: true })，连上后再给新的
//   looksOf(快照组)    这一组每个人的样子 Map(名字 → [形状, 颜色])：同一个名字在早会和楼层页里永远一个样，组里尽量不撞色
//   colorOf(楼)        这一组的代表色（样式令牌 --c-<颜色> 里的名字）
//   beijing(毫秒)      北京时间 { 月, 日, 周, 时, 分, 时分, 日序 }：页面上的几点几号都用它（用户 12-12 定）
const mark = globalThis.__真数据 ?? null;
export const live = !!mark;
export const answerPort = mark?.答题 ?? 0;

const fns = new Set();
let last = null, es = null;
const tell = (快照) => { for (const fn of fns) fn(快照); };

function connect() {
  es = new EventSource('/api/events');
  es.addEventListener('快照', (e) => { last = JSON.parse(e.data); tell(last); });
  es.onerror = () => { if (last && !last.断了) { last = { ...last, 断了: true }; tell(last); } };
}

export function subscribe(fn) {
  if (!live) return () => {};
  fns.add(fn);
  if (!es) connect(); else if (last) fn(last);
  return () => fns.delete(fn);
}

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

// 一条走廊，几台并排，镜头左右走。平时只摆着眼前这一台；换台时把要去的摆到它该在的那一边，走到了再把原来的收起来。
// 隔着几台都只走一屏，不从中间几台穿过去。连着点不排队：从走到一半的地方直接往新的那台走。
// 走廊(host, 次序, { 变, 到, 随 }) → { 在(), 去(号, 直接), 拖(多少), 松() }；host 里每台是 [data-room]
//   变(号) 一定下去哪就叫，不等走到；到(号) 走到了才叫
//   随({ 从, 往, 毫秒, 曲, 格 }) 走廊每动一下就叫：站在走廊外面的小人照着它走。格 是眼下摆着的几台各在第几格
const 少动 = matchMedia('(prefers-reduced-motion: reduce)');
const 一趟 = 400, 弹回 = 280; // 毫秒

export function 走廊(host, 次序, { 变, 到, 随 }) {
  const 台 = new Map([...host.children].map((e) => [e.dataset.room, e])), 格 = new Map(); // 格：摆着的几台各在第几格
  const 曲 = getComputedStyle(host).getPropertyValue('--ease-move').trim();
  let 在 = 次序[0], 走着 = null;

  const 该在 = () => -格.get(在) * host.clientWidth;
  function 摆(号, 第几格) {
    格.set(号, 第几格);
    台.get(号).style.left = `${第几格 * 100}%`;
    台.get(号).toggleAttribute('data-on', true);
  }
  function 只留眼前() {
    走着 = null;
    for (const [号, e] of 台) if (号 !== 在) { 格.delete(号); e.removeAttribute('data-on'); }
    摆(在, 0);
    host.style.transform = 'translateX(0)';
    随({ 从: 0, 往: 0, 毫秒: 0, 曲, 格 });
    到(在);
  }
  function 走到(x, 毫秒) {
    const 从 = new DOMMatrixReadOnly(getComputedStyle(host).transform).m41;
    走着?.cancel();
    host.style.transform = `translateX(${x}px)`;
    if (!毫秒 || 少动.matches || Math.abs(x - 从) < 1) return 只留眼前();
    走着 = host.animate({ transform: [`translateX(${从}px)`, `translateX(${x}px)`] }, { duration: 毫秒, easing: 曲 });
    走着.onfinish = 只留眼前;
    随({ 从, 往: x, 毫秒, 曲, 格 });
  }

  function 去(号, 直接 = false) {
    if (号 === 在) return;
    const 向 = Math.sign(次序.indexOf(号) - 次序.indexOf(在)), 们 = [...格.values()];
    在 = 号;
    if (!格.has(号)) 摆(号, 向 > 0 ? Math.max(...们) + 1 : Math.min(...们) - 1);
    for (const [k, e] of 台) e.inert = k !== 号;
    变(号);
    走到(该在(), 直接 ? 0 : 一趟);
  }
  // 手指推着走：多少是一共推了几像素，正的往后一台去。那边没有了就只让一点点
  function 拖(多少, 邻) {
    if (走着) return;
    if (邻 && !格.has(邻)) 摆(邻, 格.get(在) + Math.sign(多少));
    const x = 该在() - (邻 ? 多少 : 多少 / 4);
    host.style.transform = `translateX(${x}px)`;
    随({ 从: x, 往: x, 毫秒: 0, 曲, 格 });
  }

  for (const [号, e] of 台) e.inert = 号 !== 在;
  摆(在, 0);
  return { 在: () => 在, 去, 拖, 松: () => { if (!走着) 走到(该在(), 弹回); } };
}

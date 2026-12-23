// 比样式.mjs 用的两样：收样式 在网页里跑，把每个元素算出来的样式记下来；差在哪 拿三份来比（主线两遍、这条分支一遍）。

// 参.只看：只收认得上的（按钮）；参.禁用：先把按钮都设成点不了，设完当场就收，中间来不及重画。一份 = { 名们: 样式名, 值们: 出现过的值, 件们: [{ 路, 谁, 字, 值: 每样是 值们 里第几个 }] }，值重复得多，存号省地方。
// 路：从 body 往下第几个孩子，一层层写；::before、::after 有内容的单算一件。画布和图标里头的不收，跟着外面那个走。
// 循环的动画先拨回头一格、没放完的拨到底再收：收这一趟是一口气跑完的，中间不会又往前走。隔离的小网页（气泡里嵌的）外面等不着它放完，得在这儿拨
export function 收样式({ 只看, 禁用 }) {
  if (禁用) for (const x of document.querySelectorAll('button')) x.disabled = true;
  for (const 动 of document.getAnimations()) {
    if (动.effect.getComputedTiming().endTime === Infinity) { 动.pause(); 动.currentTime = 0; } else if (动.playState === 'running') 动.finish();
  }
  const 值们 = [], 号们 = new Map(), 件们 = [];
  const 记 = (值) => { if (!号们.has(值)) { 号们.set(值, 值们.length); 值们.push(值); } return 号们.get(值); };
  // 按书写方向又写一遍的（inline、block）和照宽高算出来的不收：同一处差别会报两三遍。变量（--开头）也不收：用到它的地方会报
  const 名们 = [...getComputedStyle(document.body)].filter((名) => !/^--|(^|-)(inline|block)(-|$)|^(perspective|transform)-origin$/.test(名));
  const 顺色 = (值) => 值.replace(/color\(srgb ([\d.e-]+) ([\d.e-]+) ([\d.e-]+)(?: \/ ([\d.e-]+))?\)/g, (_, r, g, b, a) => { // 混出来的颜色写法不一样，看着是同一个
    const 三 = [r, g, b].map((x) => Math.round(x * 255)).join(', ');
    return a === undefined || a === '1' ? `rgb(${三})` : `rgba(${三}, ${+(+a).toFixed(3)})`;
  });
  const 脚本摆的 = (e) => e.style.transform || /px$/.test(e.style.left); // 头顶牌、气泡跟着小人走，小人在喘气：只看它多大，不看在哪、谁压着谁
  const 收 = (e, 路, 谁, 假) => {
    const 样 = getComputedStyle(e, 假);
    if (假 && ['none', 'normal'].includes(样.content)) return;
    const 不看 = !假 && 脚本摆的(e) ? /^(transform|top|right|bottom|left|z-index)$/ : /^$/;
    const 值 = 名们.map((名) => 记(不看.test(名) ? '脚本摆的' : 顺色(样.getPropertyValue(名))));
    件们.push({ 路: 路 + (假 ?? ''), 谁: 谁 + (假 ?? ''), 字: e.textContent.trim().replace(/\s+/g, ' ').slice(0, 16), 值 });
  };
  const 半 = (x) => Math.round(x * 2) / 2;
  const 字在哪 = (框) => (字) => { // 字在自己那一框里的哪儿：行高、对齐换了写法，框没变，字也可能挪了
    const 圈 = document.createRange();
    圈.selectNode(字);
    const r = 圈.getBoundingClientRect();
    return r.width ? [r.x - 框.x, r.y - 框.y, r.width, r.height].map(半).join(' ') : '';
  };
  const 走 = (e, 路, 外) => {
    const 框 = e.getBoundingClientRect(), 类 = typeof e.className === 'string' && e.className ? `.${e.className.trim().replace(/\s+/g, '.')}` : '';
    if (!只看 || e.matches(只看)) {
      const 谁 = e.tagName.toLowerCase() + 类;
      收(e, 路, 谁);
      // 摆在外面那个的哪儿：只看自己挪没挪，不跟着外面的一起报。没画出来的没有位置
      const 没位置 = 脚本摆的(e) || !(框.width || 框.height);
      件们.at(-1).摆 = [...(没位置 ? [] : [框.x - 外.x, 框.y - 外.y]), 框.width, 框.height].map(半).join(' ');
      件们.at(-1).字在 = [...e.childNodes].filter((x) => x.nodeType === 3 && x.data.trim()).map(字在哪(框)).join('，');
      收(e, 路, 谁, '::before'); 收(e, 路, 谁, '::after');
    }
    if (/^(svg|canvas|iframe)$/i.test(e.tagName)) return;
    [...e.children].forEach((x, i) => { if (!/^(script|style|link|template)$/i.test(x.tagName)) 走(x, `${路}/${i}`, 框); });
  };
  走(document.body, '', document.body.getBoundingClientRect());
  return { 名们, 值们, 件们 };
}

// 三份各是一串（一层框一份）。→ { 差: [{ 谁, 哪样, 原, 新, 字, 几处 }], 比了: 几个元素, 底噪: 主线自己两遍就不一样的有几项 }
export function 差在哪(甲们, 乙们, 新们) {
  const 差 = new Map(), 报 = (谁, 哪样, 原, 新, 字) => {
    const 键 = [谁, 哪样, 原, 新].join('\n'), 有 = 差.get(键);
    if (有) 有.几处 += 1; else 差.set(键, { 谁, 哪样, 原, 新, 字, 几处: 1 });
  };
  let 比了 = 0, 底噪 = 0;
  if (甲们.length !== 新们.length) 报('整页', '几层框', 甲们.length, 新们.length, '');
  新们.forEach((新, 层) => {
    const [甲, 乙] = [甲们[层], 乙们[层]].map((份) => ({ 份, 按路: new Map(份?.件们.map((x) => [x.路, x])) }));
    const 值 = (份, 件, i) => 份.值们[件.值[i]], 色 = 新.名们.indexOf('color');
    for (const 件 of 新.件们) {
      const 原 = 甲.按路.get(件.路), 又 = 乙.按路.get(件.路);
      if (!原 || !又) { if (原 || 又) 底噪 += 1; else 报(件.谁, '有没有', '没有', '有', 件.字); continue; }
      比了 += 1;
      for (const [样, 叫] of [['摆', '摆在哪'], ['字在', '字在哪']]) {
        if (原[样] !== 又[样]) 底噪 += 1; else if (原[样] !== 件[样]) 报(件.谁, 叫, 原[样], 件[样], 件.字);
      }
      新.名们.forEach((名, i) => {
        const [旧, 旧2, 现] = [值(甲.份, 原, i), 值(乙.份, 又, i), 值(新, 件, i)];
        if (旧 !== 旧2) { 底噪 += 1; return; }
        if (旧 === 现) return;
        if (i !== 色 && 旧 === 值(甲.份, 原, 色) && 现 === 值(新, 件, 色)) return; // 跟着字的颜色走的（边线、光标、描边），报字的颜色就够
        报(原.谁 === 件.谁 ? 件.谁 : `${件.谁}（原来 ${原.谁}）`, 名, 旧, 现, 件.字);
      });
    }
    const 现有 = new Set(新.件们.map((x) => x.路));
    for (const x of 甲.份?.件们 ?? []) if (!现有.has(x.路)) { if (乙.按路.has(x.路)) 报(x.谁, '有没有', '有', '没有', x.字); else 底噪 += 1; }
  });
  return { 差: [...差.values()], 比了, 底噪 };
}

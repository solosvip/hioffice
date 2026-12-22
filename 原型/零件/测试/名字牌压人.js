// 早会名字牌的走查（真数据早会.mjs 里调）：组多组少、几种窗口大小下不叠、不出框、认得出是哪组的、不压别组的人。
// covered、underBar、crowded、watchTags、namesCut 整个函数交给页面去跑（f.evaluate），里面不能引用外面的东西。

// 哪块名字牌压住了别组的组长：按小人真实的轮廓量（网格顶点投到屏幕上），和摆牌子的代码各算各的。
// 回 ['相册牌压住记账本的脸', …]；部位：脸（眼睛）、头身、头顶牌子。自己组的不算。
// 贴边不算压：眼睛 1 像素以内；头身轮廓 2 像素以内（小人一呼一吸，轮廓自己就动这么多）。
export function covered() {
  const { meeting } = window.__m;
  if (!meeting.seats.length) return [];
  const camera = meeting.stage.camera, view = document.querySelector('#people canvas').getBoundingClientRect();
  const v = meeting.seats[0].pos.clone();
  const inside = (mesh, box, edge) => { // 这个网格有没有顶点落进框里（离框边 edge 像素以内不算）
    const a = mesh.geometry.attributes.position;
    mesh.updateWorldMatrix(true, false);
    for (let i = 0; i < a.count; i++) {
      v.fromBufferAttribute(a, i).applyMatrix4(mesh.matrixWorld).project(camera);
      const x = view.left + ((v.x + 1) / 2) * view.width, y = view.top + ((1 - v.y) / 2) * view.height;
      if (x > box.left + edge && x < box.right - edge && y > box.top + edge && y < box.bottom - edge) return true;
    }
    return false;
  };
  const eyes = (f) => {
    const out = [];
    for (const e of f.eyes) e.group.traverse((o) => { if (o.isMesh && o.visible && o.parent.visible) out.push(o); });
    return out;
  };
  const out = [];
  for (const tag of document.querySelectorAll('.seat')) {
    const box = tag.getBoundingClientRect();
    for (const s of meeting.seats) {
      if (s.g.id === tag.dataset.id) continue;
      const say = (part) => out.push(`${tag.dataset.id}牌压住${s.g.id}的${part}`);
      if (eyes(s.boss).some((m) => inside(m, box, 1))) say('脸');
      else if (inside(s.boss.body, box, 2)) say('头身');
      if (!s.boss.badge.visible) continue;
      const b = s.boss.badgeEl.getBoundingClientRect();
      if (Math.min(box.right, b.right) - Math.max(box.left, b.left) > 1 && Math.min(box.bottom, b.bottom) - Math.max(box.top, b.top) > 1) say('头顶牌子');
    }
  }
  return out;
}

// 最上面那排有没有被「在等你」那一叠压着头或头顶的牌子：回被压着的组名
export function underBar() {
  const { meeting } = window.__m;
  if (!meeting.seats.length) return [];
  const camera = meeting.stage.camera, view = document.querySelector('#people canvas').getBoundingClientRect();
  const cards = [...document.querySelectorAll('.waits > *')].map((e) => e.getBoundingClientRect()).filter((r) => r.height > 20);
  const bar = Math.max(0, ...cards.map((r) => r.bottom));
  const v = meeting.seats[0].pos.clone();
  return meeting.seats.filter((s) => {
    const { body, badge, badgeEl } = s.boss, a = body.geometry.attributes.position;
    if (badge.visible && badgeEl.getBoundingClientRect().top < bar - 1) return true;
    body.updateWorldMatrix(true, false);
    for (let i = 0; i < a.count; i += 7) {
      v.fromBufferAttribute(a, i).applyMatrix4(body.matrixWorld).project(camera);
      if (view.top + ((1 - v.y) / 2) * view.height < bar - 1) return true;
    }
    return false;
  }).map((s) => s.g.id);
}

// 名字牌之间、和画面的边、和头顶标记有没有叠，离自己的组远不远：回 { count 几块牌子, out 哪儿不对 }
export function crowded() {
  const box = (e) => e.getBoundingClientRect(), tags = [...document.querySelectorAll('.seat')].map((e) => [e.dataset.id, box(e)]);
  const people = box(document.querySelector('#people')), stack = box(document.querySelector('.waits')), out = [];
  const cross = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
  for (const [i, [id, a]] of tags.entries()) {
    for (const [other, b] of tags.slice(i + 1)) if (cross(a, b)) out.push(`${id}×${other}`);
    if (a.left < people.left || a.right > people.right || a.bottom > people.bottom || a.top < people.top) out.push(`${id}出框`);
    if (stack.height && cross(a, stack)) out.push(`${id}压着在等你`);
  }
  // 名字牌不被头顶的「!」「✓」压住；挤了往下让最多一格、往边上让不过半，不然看着像别组的名字
  const marks = [...document.querySelectorAll('.fig-badge')].filter((e) => e.offsetParent).map(box).filter((b) => b.width);
  for (const [id, a] of tags) if (marks.some((b) => cross(a, b))) out.push(`${id}被头顶标记压着`);
  const far = [...document.querySelectorAll('.seat')].filter((e) => {
    const top = parseFloat(e.style.marginTop) || 0, left = parseFloat(e.style.marginLeft) || 0;
    return top > 34 || Math.abs(left) > e.offsetWidth / 2 + 1;
  }).map((e) => `${e.dataset.id}离自己的组太远`);
  return { count: tags.length, out: [...out, ...far] };
}

// 样例里的项目不够多时照着添到 n 组
export function many(snap, n) {
  const base = snap.组, names = ['照片整理', 'recipe-box', '旅行手账', 'pocket-radio', '植物日记', 'travel-planner', '单词本', '天气预报站'];
  const more = names.map((名, i) => ({ ...structuredClone(base[i % base.length]), 名, 楼: 8 + i, 在等你: [] }));
  return { ...snap, 组: [...base, ...more].slice(0, n) };
}

// 停稳以后逐帧看 ms 毫秒：哪几块牌子挪过地方
export function watchTags(ms) {
  return new Promise((done) => {
    const tags = [...document.querySelectorAll('.seat')], moves = tags.map(() => [0, 0]);
    const where = () => tags.map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top]; });
    let was = where();
    const until = performance.now() + ms;
    requestAnimationFrame(function tick() {
      const now = where();
      now.forEach(([x, y], i) => {
        const d = Math.max(Math.abs(x - was[i][0]), Math.abs(y - was[i][1]));
        if (d > 0.5) moves[i] = [moves[i][0] + 1, Math.max(moves[i][1], Math.round(d))];
      });
      was = now;
      if (performance.now() < until) requestAnimationFrame(tick);
      else done(tags.flatMap((e, i) => (moves[i][0] ? [`${e.dataset.id} 挪了 ${moves[i][0]} 次，最多 ${moves[i][1]}px`] : [])));
    });
  });
}

// 名字被截短的牌子，鼠标停上去要看得到全名；没截的不用提示。回不合这条的
export function namesCut() {
  return [...document.querySelectorAll('.seat')].filter((e) => {
    const b = e.querySelector('b');
    return e.title !== (b.scrollWidth > b.clientWidth ? b.textContent : '');
  }).map((e) => e.dataset.id);
}

const long = (snap) => ({ ...snap, 组: snap.组.map((g) => ({ ...g, 名: `${g.名}和老客户端后台` })) });

export async function walkTags({ openPage, page, f, push, settled, step, eq, sample, SIZES, shots }) {
  // 蹦起来、落地压扁那一下碰到牌子不算：等落了地、身子也弹回来（呼吸只动百分之一二，差 3% 以内就是坐稳了）
  const seated = () => f.waitForFunction(() => window.__m.meeting.seats.every((s) => !s.boss.jump && Math.abs(s.boss.squash.scale.y - 1) < 0.03));
  const look = async (snap, [w, h]) => {
    await page.setViewportSize({ width: w, height: h });
    await push(f, snap);
    await settled(f);
    await seated();
  };

  step('0/1/4/5/8/10/12/14 组，几种窗口大小');
  for (const n of [1, 4, 5, 8, 10, 12, 14]) {
    for (const [w, h] of SIZES) {
      await look(many(sample(), n), [w, h]);
      const bad = await f.evaluate(crowded);
      eq([bad.count, bad.out], [n, []], `${n} 组 ${w}×${h}：名字不叠、不出框、认得出是哪组的`);
      eq(await f.evaluate(covered), [], `${n} 组 ${w}×${h}：牌子不压别组组长的脸、头身和头顶的牌子`);
      if (n > 10) eq(await f.evaluate(underBar), [], `${n} 组 ${w}×${h}：最上排小人的头和头顶牌子没被「在等你」那一叠压着`);
      await page.screenshot({ path: `${shots}/7-${String(n).padStart(2, '0')}组-${w}.png` });
    }
  }

  step('项目名很长的时候');
  for (const n of [8, 10, 12, 14]) {
    for (const [w, h] of SIZES) {
      await look(long(many(sample(), n)), [w, h]);
      const bad = await f.evaluate(crowded);
      eq([bad.count, bad.out], [n, []], `长名字 ${n} 组 ${w}×${h}：名字不叠、不出框、认得出是哪组的`);
      eq(await f.evaluate(covered), [], `长名字 ${n} 组 ${w}×${h}：牌子不压别组组长的脸、头身和头顶的牌子`);
      eq(await f.evaluate(namesCut), [], `长名字 ${n} 组 ${w}×${h}：截短的名字停上去看得到全名`);
      if (n === 8) {
        const wide = () => [...document.querySelectorAll('.seat')].map((e) => {
          const { maxWidth, fontSize } = getComputedStyle(e);
          return parseFloat(maxWidth) / parseFloat(fontSize);
        });
        eq([...new Set(await f.evaluate(wide))], [16], `长名字 8 组 ${w}×${h}：名字牌还是原来那么宽`);
      }
      await page.screenshot({ path: `${shots}/8-长名字${String(n).padStart(2, '0')}组-${w}.png` });
    }
  }

  step('停稳以后名字牌一动不动');
  for (const [what, snap, [w, h]] of [['8 组长名字', long(many(sample(), 8)), SIZES[0]], ['14 组', many(sample(), 14), SIZES[3]]]) {
    // 单开一页：牌子记着上回摆在哪，接着前面的场景看，会恰好停在不跳的那一种摆法上
    const own = await openPage();
    await own.page.setViewportSize({ width: w, height: h });
    await push(own.f, sample(), 1500);
    await push(own.f, snap);
    await settled(own.f);
    await own.page.waitForTimeout(1000);
    eq(await own.f.evaluate(watchTags, 6000), [], `${what} ${w}×${h}：看 6 秒，位置一次都没变`);
    await own.ctx.close();
  }
}

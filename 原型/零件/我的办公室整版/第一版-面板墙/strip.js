// 顶栏和底下一排：问候和总数、AI 用量、今天的定时任务时间轴、动态、今日日记
// 对外：drawTop(状态)、drawRoutines、drawFeed、drawDiary（(卡片元素, 状态) → 画好）
import { esc, hm, floorTag } from './fmt.js';

const WEEK = '日一二三四五六';
const hello = (h) => (h < 5 ? '夜深了' : h < 11 ? '早上好' : h < 13 ? '中午好' : h < 18 ? '下午好' : '晚上好');

// 全楼总数：顶栏中间那串
export function counts(s) {
  const all = s.floors.flatMap((f) => f.members);
  return {
    crew: all.length,
    working: all.filter((m) => m.status === 'working').length,
    needs: s.needs.length,
    problems: s.problems.length,
    accepts: s.accepts.length,
    done: s.doneToday,
  };
}

export function drawTop(s) {
  const d = new Date(s.now), c = counts(s);
  document.getElementById('hello').textContent = `${hello(d.getHours())} · ${d.getMonth() + 1}月${d.getDate()}日 周${WEEK[d.getDay()]} ${hm(s.now)}`;
  document.getElementById('sub').textContent = `总控在巡楼 · 楼里 ${c.crew} 个 AI 在岗，${c.working} 个在干活`;
  const stat = (st, label, n, hot) => `<span class="stat" data-status="${st}" data-zero="${!n}" data-hot="${!!(hot && n)}"><i class="dot"></i>${label}<b>${n}</b></span>`;
  document.getElementById('stats').innerHTML = [
    stat('waiting', '要你拍板', c.needs, true),
    stat('error', '出问题', c.problems, true),
    stat('done', '等验收', c.accepts),
    stat('working', '在干活', c.working),
    stat('idle', '今天做完', c.done),
  ].join('');
  document.getElementById('quota').innerHTML = s.quota.map((q) => `
    <div class="q" data-low="${q.left < 0.2}"><b>${esc(q.tool)}<em>剩 ${Math.round(q.left * 100)}%</em></b>
      <span class="bar"><i style="width:${Math.round(q.left * 100)}%"></i></span><small>${esc(q.note)}</small></div>`).join('');
}

const RUN = { ok: 'working', fail: 'error', next: 'idle' };
export function drawRoutines(card, s) {
  const d = new Date(s.now), nowH = d.getHours() + d.getMinutes() / 60;
  const x = (h) => `${(h / 24) * 100}%`;
  let total = 0, failed = 0, next = null;
  const rows = s.routines.map((r) => `
    <div class="tl-row" data-floor="${r.floor}">
      <span class="tl-name">${esc(r.name)}<small>${esc(r.tool)}</small></span>
      <span class="tl-track">${r.runs.map(([h, res]) => {
        const k = h > nowH ? 'next' : res ?? 'ok';
        if (k !== 'next') { total++; if (k === 'fail') failed++; } else if (!next || h < next.h) next = { h, name: r.name };
        return `<i class="run" data-r="${k}" data-status="${RUN[k]}" style="left:${x(h)}" title="${h}:00 ${k === 'fail' ? '失败' : k === 'next' ? '还没到' : '成功'}"></i>`;
      }).join('')}</span>
    </div>`).join('');
  card.querySelector('.count').textContent = `已跑 ${total} 次${failed ? ` · 失败 ${failed}` : ''}`;
  card.querySelector('.body').innerHTML = `
    <div class="tl">
      <div class="tl-head"><span></span><span class="tl-track">${[0, 6, 12, 18, 24].map((h) => `<span class="tl-h" style="left:${x(h)}">${h}</span>`).join('')}</span></div>
      ${rows}
      <div class="tl-row tl-over" aria-hidden="true"><span></span><span class="tl-track"><span class="tl-now" style="left:${x(nowH)}"><span>${hm(s.now)}</span></span></span></div>
    </div>
    <p class="tl-next">${next ? `下一个：${next.h}:00 ${esc(next.name)}` : '今天的都跑完了'}</p>`;
}

export function drawFeed(card, s) {
  card.querySelector('.body').innerHTML = s.feed.slice(0, 40).map((e) => `
    <div class="fd${e.fresh ? ' new' : ''}${e.me ? ' me' : ''}" data-floor="${e.floor}">
      <time>${hm(e.at)}</time><i class="dot" data-status="${e.status}"></i>
      <span>${floorTag(s.floors, e.floor)} <b>${esc(e.who)}</b> ${esc(e.text)}</span>
    </div>`).join('');
  for (const e of s.feed) e.fresh = false;
}

export function drawDiary(card, s) {
  const D = s.diary;
  card.querySelector('.body').innerHTML = `
    ${D.parts.map((p) => `<p class="dy"><b>${esc(p.when)}</b>${esc(p.text)}</p>`).join('')}
    <p class="dy-h">今天你定了 ${D.decided.length} 件事</p>
    <div class="chips">${D.decided.map((t, i) => `<span class="chip${i >= D.seen ? ' new' : ''}">${esc(t)}</span>`).join('')}</div>
    <p class="dy-h">明天接着做</p>
    <div class="chips">${D.tomorrow.map((t) => `<span class="chip">${esc(t)}</span>`).join('')}</div>`;
  D.seen = D.decided.length;
}

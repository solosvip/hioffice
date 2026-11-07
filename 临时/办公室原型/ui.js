// 网页层：顶栏数字、弹窗（审批、楼层引导、派任务、Agent 名片、大屏）、提示条
import { FLOORS, STATUS, AI_TYPES, KIND_LABEL } from './data.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;

export function toast(msg) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  $('toasts').append(el);
  setTimeout(() => el.remove(), 4200);
}

export function renderHud(state, where) {
  $('where').textContent = where;
  const c = { working: 0, waiting: 0, error: 0, idle: 0 };
  for (const a of state.agents) c[a.status]++;
  const names = { working: '在干活', waiting: '等你', error: '出错', idle: '空闲' };
  $('counts').innerHTML = Object.keys(c).map((k) => `<span class="count"><i style="background:${STATUS[k].color}"></i>${names[k]} <b>${c[k]}</b></span>`).join('');
  const now = new Date();
  $('clock').textContent = `${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function close() {
  $('layer').hidden = true;
  $('sheet').innerHTML = '';
}

function open(html, narrow = false) {
  const sheet = $('sheet');
  sheet.className = `sheet${narrow ? ' narrow' : ''}`;
  sheet.innerHTML = html;
  $('layer').hidden = false;
  sheet.querySelector('.x')?.addEventListener('click', close);
  return sheet;
}

const head = (title, extra = '') => `<div class="sheet-head"><h2>${title}</h2>${extra}<button class="x" aria-label="关闭">×</button></div>`;

// 语音按钮：原型里只演示样子，不真的录音（真实版用本机语音识别，声音不出电脑）
function wireMic(sheet, textarea, sample) {
  const mic = sheet.querySelector('.mic');
  mic?.addEventListener('click', () => {
    mic.classList.toggle('on');
    if (mic.classList.contains('on')) {
      mic.textContent = '■';
      setTimeout(() => { if (mic.classList.contains('on')) { textarea.value = sample; mic.classList.remove('on'); mic.textContent = '🎤'; } }, 1400);
    } else mic.textContent = '🎤';
  });
}

export function openApproval(ap, agent, floorName, { onApprove, onReject, onAnswer, onRequest }) {
  const color = hex(AI_TYPES[agent.type].color);
  const who = `<span class="who"><i class="dot" style="background:${color}"></i>${esc(agent.name)} · ${esc(floorName)}${agent.lead ? ' · 主管' : ''}</span>`;
  const options = ap.options
    ? `<div class="row">${ap.options.map((o, i) => `<button class="opt" data-i="${i}"><b>${esc(o.label)}</b><small>${esc(o.desc)}</small></button>`).join('')}</div>`
    : `<div class="row"><button class="btn good" data-act="ok">同意${ap.leads ? `（它会带 ${ap.leads} 个 Agent 回去开工）` : ''}</button><button class="btn" data-act="no">不同意</button></div>`;
  const sheet = open(`
    ${head(esc(ap.title), `<span class="chip kind">${KIND_LABEL[ap.kind]}</span>`)}
    <div style="padding:10px 20px 0">${who}</div>
    <iframe class="card-frame" sandbox="" title="审批单"></iframe>
    <div class="actions">
      ${options}
      <div class="say"><textarea placeholder="${ap.options ? '都不是？直接说你的想法' : '或者说出你的要求，比如：先别部署正式站，只部署测试站'}"></textarea><button class="mic" aria-label="语音输入">🎤</button><button class="btn primary" data-act="say">按我说的办</button></div>
      <p class="hint">处理完它会自己回楼层继续干活，不用回终端。</p>
    </div>`);
  sheet.querySelector('iframe').srcdoc = ap.html;
  const ta = sheet.querySelector('textarea');
  wireMic(sheet, ta, '可以，但部署完先别动正式站，等我测完再说');
  sheet.querySelector('[data-act="ok"]')?.addEventListener('click', () => { close(); onApprove(); });
  sheet.querySelector('[data-act="no"]')?.addEventListener('click', () => { close(); onReject(); });
  sheet.querySelectorAll('.opt').forEach((b) => b.addEventListener('click', () => { close(); onAnswer(ap.options[b.dataset.i].label); }));
  sheet.querySelector('[data-act="say"]').addEventListener('click', () => {
    const v = ta.value.trim();
    if (!v) { ta.focus(); return; }
    close();
    onRequest(v);
  });
}

function dots(state, floorId) {
  return state.agents.filter((a) => a.floor === floorId).map((a) => `<i class="dot" style="background:${STATUS[a.status].color}"></i>`).join('');
}

export function openGuide(state, here, onGo) {
  const rows = [{ id: 'office', name: '我的办公室', sub: '默认在这里', connected: true }, ...FLOORS];
  const sheet = open(`${head('楼层引导')}<div class="body"><div class="floors">${rows.map((f) => `
    <button class="floor-btn${f.id === here ? ' here' : ''}" data-id="${f.id}" ${f.connected ? '' : 'disabled'}>
      <b>${esc(f.name)}</b><small>${f.connected ? esc(f.sub) : `${esc(f.sub)} · 未接入`}</small>
      <span class="dots">${f.id === 'office' || !f.connected ? '' : dots(state, f.id)}</span>
    </button>`).join('')}</div></div>`, true);
  sheet.querySelectorAll('.floor-btn').forEach((b) => b.addEventListener('click', () => { close(); onGo(b.dataset.id); }));
}

function leadLine(state, floorId) {
  const lead = state.agents.find((a) => a.floor === floorId && a.lead);
  if (!lead) return '这一层还没有主管';
  const when = lead.type === 'codex' && lead.status === 'working' ? '它正在忙，忙完这一轮就看' : lead.status === 'waiting' ? '它正在你办公室排队，会先处理排队的事' : '它马上就看';
  return `交给主管 <b>${esc(lead.name)}</b>：${when}`;
}

// mode = 'panel'（控制板打字）或 'phone'（电话说话）
export function openTask(state, mode, preset, onSend) {
  const floors = FLOORS.filter((f) => f.connected);
  let pick = preset || floors[0].id;
  const body = mode === 'phone'
    ? `<div class="talk"><button class="talk-btn" aria-label="按住说话">按住说话</button><p class="hint">松开后会先把听到的话显示出来，你确认再发</p></div>`
    : '';
  const sheet = open(`${head(mode === 'phone' ? '打电话派任务' : '控制板：派任务')}
    <div class="body">
      <div class="picker">${floors.map((f) => `<button class="btn" data-id="${f.id}" aria-pressed="${f.id === pick}">${esc(f.name)}</button>`).join('')}</div>
      <div class="lead-line" id="leadLine">${leadLine(state, pick)}</div>
      ${body}
      <div class="say"><textarea placeholder="说要做什么，比如：首页加一个暗色模式，先出两个样子给我挑"></textarea>${mode === 'phone' ? '' : '<button class="mic" aria-label="语音输入">🎤</button>'}</div>
      <div class="row" style="display:flex;justify-content:flex-end"><button class="btn primary" data-act="send">交给主管</button></div>
    </div>`, true);
  const ta = sheet.querySelector('textarea');
  sheet.querySelectorAll('.picker button').forEach((b) => b.addEventListener('click', () => {
    pick = b.dataset.id;
    sheet.querySelectorAll('.picker button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    sheet.querySelector('#leadLine').innerHTML = leadLine(state, pick);
  }));
  wireMic(sheet, ta, '首页加一个暗色模式，先出两个样子给我挑');
  const talk = sheet.querySelector('.talk-btn');
  if (talk) {
    const start = () => { talk.classList.add('on'); talk.textContent = '在听…'; };
    const stop = () => { if (!talk.classList.contains('on')) return; talk.classList.remove('on'); talk.textContent = '按住说话'; ta.value = '把今天的选题整理成表，晚上八点前给我'; };
    talk.addEventListener('pointerdown', start);
    talk.addEventListener('pointerup', stop);
    talk.addEventListener('pointerleave', stop);
  }
  sheet.querySelector('[data-act="send"]').addEventListener('click', () => {
    const v = ta.value.trim();
    if (!v) { ta.focus(); return; }
    close();
    onSend(pick, v);
  });
}

export function openAgent(agent, floorName, { onTask, onJump }) {
  const st = STATUS[agent.status];
  const sheet = open(`${head(esc(agent.name), agent.lead ? '<span class="chip">主管</span>' : '')}
    <div class="body">
      <div class="who"><i class="dot" style="background:${st.color}"></i>${st.label} · ${AI_TYPES[agent.type].label} · ${esc(floorName)}</div>
      <div class="lead-line">正在做：${esc(agent.task)}</div>
      <div class="row" style="display:flex;gap:8px;flex-wrap:wrap">
        ${agent.lead ? '<button class="btn primary" data-act="task">找它派任务</button>' : ''}
        <button class="btn" data-act="jump">切到它的终端分屏</button>
      </div>
      ${agent.lead ? '' : '<p class="hint">要派活找这一层的主管，它会自己安排给组员。</p>'}
    </div>`, true);
  sheet.querySelector('[data-act="task"]')?.addEventListener('click', () => { close(); onTask(); });
  sheet.querySelector('[data-act="jump"]').addEventListener('click', () => { close(); onJump(); });
}

export function openScreen(canvas) {
  open(`${head('各组进度')}<img class="screen-img" alt="各组进度大屏" src="${canvas.toDataURL()}">`);
}

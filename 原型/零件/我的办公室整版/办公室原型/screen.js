// 办公室墙上的大屏和楼层引导板：画在画布上，当贴图挂到墙上
import { FLOORS, STATUS, FINISHED } from './data.js';

const FONT = '-apple-system,"PingFang SC","Helvetica Neue",sans-serif';

function roundRect(ctx, x, y, w, h, r, fill) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
}

function counts(agents, floorId) {
  const c = { working: 0, waiting: 0, error: 0, idle: 0 };
  for (const a of agents) if (a.floor === floorId) c[a.status] = (c[a.status] || 0) + 1;
  return c;
}

export function drawBigScreen(panel, state) {
  const { ctx, canvas, tex } = panel;
  const W = canvas.width, H = canvas.height;
  ctx.fillStyle = '#121722';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#e8edf6';
  ctx.font = `600 44px ${FONT}`;
  ctx.fillText('各组进度', 56, 86);
  ctx.font = `400 28px ${FONT}`;
  ctx.fillStyle = '#7d8aa3';
  const now = new Date();
  ctx.fillText(`${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')} · 实时`, W - 250, 84);

  let y = 130;
  for (const f of FLOORS.filter((x) => x.connected)) {
    const c = counts(state.agents, f.id);
    const lead = state.agents.find((a) => a.floor === f.id && a.lead);
    roundRect(ctx, 48, y, 960, 150, 22, '#1b2231');
    ctx.fillStyle = '#f2f5fa';
    ctx.font = `600 36px ${FONT}`;
    ctx.fillText(f.name, 80, y + 52);
    ctx.font = `400 24px ${FONT}`;
    ctx.fillStyle = '#8f9bb3';
    ctx.fillText(lead ? `主管 ${lead.name}：${lead.task}` : '还没有主管', 80, y + 92, 600);
    // 状态数字
    let x = 700;
    for (const k of ['working', 'waiting', 'error', 'idle']) {
      if (!c[k]) continue;
      ctx.beginPath();
      ctx.arc(x, y + 42, 9, 0, Math.PI * 2);
      ctx.fillStyle = STATUS[k].color;
      ctx.fill();
      ctx.fillStyle = '#dfe5ef';
      ctx.font = `600 28px ${FONT}`;
      ctx.fillText(String(c[k]), x + 16, y + 52);
      x += 70;
    }
    // 工单进度条
    const p = f.done / f.total;
    roundRect(ctx, 80, y + 112, 760, 16, 8, '#2a3346');
    roundRect(ctx, 80, y + 112, Math.max(16, 760 * p), 16, 8, '#5b8def');
    ctx.fillStyle = '#c6cfdd';
    ctx.font = `500 24px ${FONT}`;
    ctx.fillText(`${f.done}/${f.total} 单`, 860, y + 128);
    y += 172;
  }

  // 右栏：你派的活 + 刚做完
  const rx = 1040;
  roundRect(ctx, rx, 130, W - rx - 48, H - 178, 22, '#1b2231');
  ctx.fillStyle = '#f2f5fa';
  ctx.font = `600 32px ${FONT}`;
  ctx.fillText('你派的活', rx + 32, 184);
  let ty = 232;
  ctx.font = `400 24px ${FONT}`;
  if (!state.tasks.length) {
    ctx.fillStyle = '#7d8aa3';
    ctx.fillText('还没有。点桌上的控制板派活', rx + 32, ty);
    ty += 40;
  }
  for (const t of state.tasks.slice(-4).reverse()) {
    ctx.fillStyle = t.stage === '在做' ? '#7ee2a8' : '#f5c46b';
    ctx.fillText(`● ${t.stage}`, rx + 32, ty);
    ctx.fillStyle = '#dfe5ef';
    ctx.fillText(`${t.floorName}：${t.text}`, rx + 150, ty, W - rx - 230);
    ty += 40;
  }
  ty += 24;
  ctx.fillStyle = '#f2f5fa';
  ctx.font = `600 32px ${FONT}`;
  ctx.fillText('刚做完', rx + 32, ty);
  ty += 46;
  ctx.font = `400 24px ${FONT}`;
  for (const d of [...state.finished, ...FINISHED].slice(0, 5)) {
    ctx.fillStyle = '#dfe5ef';
    ctx.fillText(`${d.text}`, rx + 32, ty, W - rx - 200);
    ctx.fillStyle = '#7d8aa3';
    ctx.fillText(d.ago, W - 170, ty);
    ty += 38;
  }
  tex.needsUpdate = true;
}

export function drawGuideBoard(panel, state) {
  const { ctx, canvas, tex } = panel;
  const W = canvas.width, H = canvas.height;
  roundRect(ctx, 0, 0, W, H, 28, '#2b2f38');
  ctx.fillStyle = '#f4f1ea';
  ctx.font = `600 46px ${FONT}`;
  ctx.fillText('楼层引导', 40, 78);
  let y = 130;
  const rows = [{ id: 'office', name: '我的办公室', connected: true }, ...FLOORS];
  for (const f of rows) {
    roundRect(ctx, 28, y, W - 56, 92, 16, f.id === 'office' ? '#4a5160' : '#383d48');
    ctx.fillStyle = f.connected ? '#f4f1ea' : '#7f8794';
    ctx.font = `600 34px ${FONT}`;
    ctx.fillText(f.name, 56, y + 58);
    if (!f.connected) {
      ctx.font = `400 26px ${FONT}`;
      ctx.fillText('未接入', W - 150, y + 57);
    } else if (f.id !== 'office') {
      const c = counts(state.agents, f.id);
      let x = W - 60;
      for (const k of ['idle', 'error', 'waiting', 'working']) {
        for (let i = 0; i < (c[k] || 0); i++) {
          ctx.beginPath();
          ctx.arc(x, y + 46, 9, 0, Math.PI * 2);
          ctx.fillStyle = STATUS[k].color;
          ctx.fill();
          x -= 26;
        }
      }
    }
    y += 108;
  }
  tex.needsUpdate = true;
}

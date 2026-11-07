// 审批单：每张都是一份完整的小网页，在审批窗口里用隔离框（iframe sandbox）显示
// 真实版里：权限请求、选择题、计划审批由办公室按钩子拿到的内容自动排版；「要你拍板」由 Agent 自己写

const BASE = `
<style>
  :root { --ink:#22252c; --soft:#5c6370; --line:#e6e1d8; --paper:#fffdf9; --good:#1f9d55; --warn:#d9820b; --bad:#d0434a; --blue:#2f6fe0; }
  * { box-sizing:border-box; }
  body { margin:0; padding:22px 24px 28px; font:15px/1.6 -apple-system,"PingFang SC","Helvetica Neue",sans-serif; color:var(--ink); background:var(--paper); }
  h1 { font-size:21px; margin:0 0 4px; }
  .lead { color:var(--soft); margin:0 0 18px; }
  .row { display:grid; grid-template-columns:repeat(auto-fit,minmax(150px,1fr)); gap:12px; margin:0 0 18px; }
  .tile { border:1px solid var(--line); border-radius:14px; padding:14px; background:#fff; }
  .tile b { display:block; font-size:15px; margin-bottom:4px; }
  .tile span { color:var(--soft); font-size:13px; }
  .big { font-size:30px; font-weight:700; line-height:1.1; }
  .tag { display:inline-block; font-size:12px; padding:2px 8px; border-radius:99px; background:#f1ede6; color:var(--soft); }
  .good { color:var(--good); } .warn { color:var(--warn); } .bad { color:var(--bad); }
  .pair { display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-bottom:18px; }
  .shot { border-radius:12px; border:1px solid var(--line); background:#fff; padding:12px; min-height:120px; }
  .shot h4 { margin:0 0 8px; font-size:13px; color:var(--soft); font-weight:600; }
  .bar { height:10px; border-radius:6px; background:#ece7de; margin:6px 0; }
  .bar.fill { background:var(--blue); }
  .note { background:#f6f2ea; border-radius:12px; padding:12px 14px; font-size:14px; }
  .steps { counter-reset:s; list-style:none; padding:0; margin:0 0 18px; }
  .steps li { counter-increment:s; display:flex; gap:10px; margin:8px 0; }
  .steps li::before { content:counter(s); flex:none; width:24px; height:24px; border-radius:50%; background:var(--ink); color:#fff; font-size:13px; display:grid; place-items:center; }
  .drop { border:2px dashed #b9c3d6; border-radius:12px; padding:18px; text-align:center; color:var(--soft); font-size:13px; }
  .file { display:flex; gap:8px; align-items:center; font-size:13px; margin:4px 0; }
  .file i { width:14px; height:16px; border-radius:3px; background:#cfd8ea; display:inline-block; }
</style>`;

const page = (body) => `<!doctype html><html lang="zh"><head><meta charset="utf-8">${BASE}</head><body>${body}</body></html>`;

export const CARDS = {
  deploy: {
    title: '把 084 和 094 第四批部署到测试站',
    ask: '部署测试站',
    leads: 3,
    html: page(`
      <h1>把两批改动部署到测试站</h1>
      <p class="lead">HiStyle 主管 · 三个 Codex 的活都已合并、检查全绿，等你点头就部署。</p>
      <div class="row">
        <div class="tile"><span>这次上线</span><div class="big">2 批</div><span>084 上传图清理 · 094 会员准入</span></div>
        <div class="tile"><span>检查</span><div class="big good">215/215</div><span>本机和云端都通过</span></div>
        <div class="tile"><span>测试站停顿</span><div class="big warn">约 2 分钟</div><span>部署时打不开</span></div>
      </div>
      <div class="pair">
        <div class="shot"><h4>现在：上传图一直留着</h4><div class="bar" style="width:92%"></div><div class="bar" style="width:88%"></div><div class="bar" style="width:95%"></div><span class="tag">占用 3.1 GB</span></div>
        <div class="shot"><h4>部署后：按后台天数自动清理</h4><div class="bar fill" style="width:40%"></div><div class="bar fill" style="width:35%"></div><div class="bar fill" style="width:42%"></div><span class="tag">预计 1.2 GB</span></div>
      </div>
      <ol class="steps">
        <li>部署到测试站（不碰正式站）</li>
        <li>主管带 3 个 Codex 回楼层，接着做 086、087、100</li>
        <li>部署完列出要你手动测的 4 个步骤</li>
      </ol>
      <div class="note">出问题怎么办：按版本号回退到上一版，约 3 分钟。</div>
    `),
  },
  removeModules: {
    title: '删除 node_modules 文件夹，重新安装依赖',
    ask: '删依赖文件夹',
    html: page(`
      <h1>想删一个文件夹再重新下载</h1>
      <p class="lead">小互 AI 层 · 它要运行：<span class="tag">rm -rf node_modules &amp;&amp; npm install</span></p>
      <div class="row">
        <div class="tile"><b>删的是什么</b><span>项目用到的第三方代码包，1.2 GB，全部能重新下载</span></div>
        <div class="tile"><b>会不会丢东西</b><span class="good">不会。</span><span>你写的文件、文章、配置都不在里面</span></div>
        <div class="tile"><b>为什么要删</b><span>依赖版本乱了，构建报错 3 次</span></div>
      </div>
      <div class="note">花多久：重新下载约 1 分钟。</div>
    `),
  },
  floorRule: {
    title: '看板的楼层按什么分？',
    ask: '楼层按什么分',
    options: [
      { label: '按项目文件夹', desc: '一个项目一层；worktree 自动归到主项目' },
      { label: '按 Rex 标签页', desc: '你怎么摆就怎么分；一个标签页可能混几个项目' },
    ],
    html: page(`
      <h1>楼层按什么分？</h1>
      <p class="lead">hioffice 层 · 选一个，下面有选项按钮。</p>
      <div class="pair">
        <div class="shot"><h4>A 按项目文件夹</h4>
          <div class="file"><i></i>histyle-next → HiStyle 层</div>
          <div class="file"><i></i>histyle-next-wt-087 → 也是 HiStyle 层</div>
          <div class="file"><i></i>XiaoHuAI_OS → 小互 AI 层</div>
          <p class="good" style="font-size:13px;margin:8px 0 0">和项目一一对应，不用你管</p></div>
        <div class="shot"><h4>B 按 Rex 标签页</h4>
          <div class="file"><i></i>标签页 HI-STYLE → 一层</div>
          <div class="file"><i></i>标签页 XIAOHU-AI → 一层（里面混着 hioffice）</div>
          <p class="warn" style="font-size:13px;margin:8px 0 0">你挪窗口，楼层就跟着变</p></div>
      </div>
      <div class="note">它的建议：A。</div>
    `),
  },
  dragFolder: {
    title: '083 文件夹拖入：两种做法选一种',
    ask: '拖入文件夹的做法',
    options: [
      { label: '整个文件夹一次传', desc: '快；中途失败要从头再来' },
      { label: '一张一张传，能续传', desc: '慢约 20%；断网后接着传' },
    ],
    html: page(`
      <h1>拖进一个文件夹时，怎么上传？</h1>
      <p class="lead">HiStyle 层 · histyle-next-codex-3 自己做的说明页</p>
      <div class="pair">
        <div class="shot"><h4>做法一：整个文件夹一次传</h4><div class="drop">📁 拖到这里 · 128 张</div><div class="bar fill" style="width:100%"></div><span class="tag">约 40 秒</span> <span class="tag">断了从头来</span></div>
        <div class="shot"><h4>做法二：一张一张传</h4><div class="drop">📁 拖到这里 · 128 张</div><div class="bar fill" style="width:64%"></div><span class="tag">约 48 秒</span> <span class="tag">断了接着传</span></div>
      </div>
      <div class="note">它的建议：做法二。用户常用手机热点，断网比较多。</div>
    `),
  },
  retryFetch: {
    title: '抓取脚本要联网重试',
    ask: '联网重试抓取',
    html: page(`
      <h1>抓取脚本超时三次，想换个方式重试</h1>
      <p class="lead">小互 AI 层 · 它要运行一个联网命令，访问 x.com 抓今天的推文</p>
      <div class="row">
        <div class="tile"><b>会访问</b><span>x.com（只读，不发帖）</span></div>
        <div class="tile"><b>上次失败</b><span class="bad">连接超时 ×3</span></div>
        <div class="tile"><b>这次改动</b><span>走本机代理，等 30 秒</span></div>
      </div>
    `),
  },
};

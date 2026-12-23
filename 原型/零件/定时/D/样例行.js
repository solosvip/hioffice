// 一件任务都没有时：照样是白卡接深色发车牌，里面三行淡的样例，和装上以后长得一个样。
// 点一行（或键盘停上去按回车）是把那句话交出去：放进话筒，改成想要的再发。三句都照现在的规矩做得到：不上网，只看这台电脑上的东西
export const 样子们 = [
  { 名: '写日报', 每: '每天', 钟: '20:00', 句: '每天晚上八点，把今天各个项目做完的事理成一页日报给我' },
  { 名: '看谁在等我', 每: '工作日', 钟: '09:00', 句: '每个工作日早上九点，看看有谁在等我、哪件最急，写成一小段' },
  { 名: '理用量', 每: '周日', 钟: '21:00', 句: '每周日晚上九点，把这周的 AI 用量理一理，看哪个项目花得最多' },
];

const 行 = (x, i) => {
  const [时, 分] = x.钟.split(':');
  return `<li class="row eg" style="--i:${i}">
    <div class="who"><div><div class="nm"><h3>${x.名}</h3></div><p class="kind">${x.句}</p></div></div>
    <div class="past">${'<i data-s="没记"></i>'.repeat(6)}</div>
    <div class="day"><i class="run" data-s="等" style="left:${(Number(时) + Number(分) / 60) / 0.24}%"><small>${x.钟.replace(/^0/, '')}</small></i></div>
    <div class="next"><span>${x.每}</span><time class="flap"><i>${时}</i><s>:</s><i>${分}</i></time></div>
    <button type="button" class="take" data-eg="${i}" data-key="样:${i}" aria-label="放进话筒：${x.句}"></button></li>`;
};

// 表头：和真的那张河同一排（日子、「现在」在哪）；位：现在走到今天的百分之几
export const 样例河 = (表头, 位) => `<div class="card river">${表头}<ol style="--now:${位}%">${样子们.map(行).join('')}</ol></div>
  <p class="hint">点一句放进话筒，改成你要的再说</p>`;

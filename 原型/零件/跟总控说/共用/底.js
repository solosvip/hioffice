// 方案 B 的底：把「我的办公室」现有的几块照原样铺在后面，看说话的地方压不压东西。每块多高：量得到就量，量不到（问答台里）用量好的数
const 块们 = [['进度/M', null], ['用量/C', [502, 614, 1540]], ['出问题/C', [512, 760, 900]], ['定时/D', [744, 744, 1300]]];

export function 铺底(host) {
  host.innerHTML = 块们.map(([址]) => `<iframe src="../../${址}/index.html?embed&nopolish" title="" tabindex="-1"></iframe>`).join('');
  const 框们 = [...host.children], 档 = () => (innerWidth >= 1000 ? 0 : innerWidth >= 640 ? 1 : 2);
  const 合身 = () => 框们.forEach((f, i) => {
    const 根 = f.contentDocument?.getElementById('root');
    f.style.height = 块们[i][1] ? `${根 ? Math.ceil(根.getBoundingClientRect().bottom) : 块们[i][1][档()]}px` : '100vh';
  });
  框们.forEach((f) => f.addEventListener('load', () => { 合身(); setTimeout(合身, 900); }));
  addEventListener('resize', 合身); 合身();
}

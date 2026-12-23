// 小人的头像、邮票：3D 小人的一张透明底照片。
// 头像([形状, 颜色], { px, 状态, 转 }) → 图片地址；px 是显示多大（自动按屏幕清晰度放大）。
// 网址带 ?plain 的那一页不画小人（嵌着.js）：一张也不拍，3D 库也不装，打开快、省内存；这时给的是空地址，img 由样式藏起来（页.css 的 .plain .face）
const 素 = new URLSearchParams(location.search).has('plain');
export const 头像 = 素 ? () => '' : (await import('./拍小人.js')).拍;

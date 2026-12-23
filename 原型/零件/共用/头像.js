// 小人的头像、邮票：3D 小人的一张透明底照片。
// 头像([形状, 颜色], { px, 状态, 转 }) → 图片地址；px 是显示多大（自动按屏幕清晰度放大）。
// 网址带 ?plain 的那一页不画小人（嵌着.js）：一张也不拍，3D 库也不装，打开快、省内存；img 由样式藏起来（页.css 的 .plain .face）。
// 这时给的是一个透明的点：给空地址的话，浏览器会当成没读到图，报一回错
const 素 = new URLSearchParams(location.search).has('plain');
const 透明 = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
export const 头像 = 素 ? () => 透明 : (await import('./拍小人.js')).拍;

// 格栅墙上那块牌子：hioffice、项目名、楼层。字从看板数据来，换层时叫 setWallSign 在同一张画布上重画一次（不另建贴图）；
// 楼层重建时沿用最后一次的字，旧贴图由 release.js 跟着旧楼层还掉。数据没到、没有项目时只留 hioffice 一行，不写假的。
// 对外：wallSign(root, x, y, z)、setWallSign(floor)
import * as THREE from 'three';
import { C, mat, put, rboxGeo, canvasTex, hex, FONT, roundRect, inkSpan } from './kit.js';

const W = 1024, H = 512;          // 贴图像素
const PW = 1.6, PH = 0.8;         // 牌子大小（米）
const BIG = 120, SMALL = 72;      // 项目名的字号：放得下用大的，放不下往小里缩，缩到头还不行就末尾省略
const ROOM = W - 2 * 74;          // 项目名能占多宽：字的左缘离边约 74 像素，右边照样留这么多
const ROUND = 12;                 // 牌面圆角（像素）：跟后面那块板的圆角（2 厘米）对齐，大了板边会从角上露一条
let shown = null;                 // 写着的是哪一层 { name, label }
let tex = null;

// 中文字重最多 600、夹英文的名字 650（原因见 base.css）
const nameFont = (name, size) => `${/[A-Za-z]/.test(name) ? 650 : 600} ${size}px ${FONT}`;

function fit(g, name) {
  for (let size = BIG; size >= SMALL; size -= 4) {
    g.font = nameFont(name, size);
    if (g.measureText(name).width <= ROOM) return [name, size];
  }
  const chars = [...name];        // 按字拆，不把表情、生僻字劈成两半
  while (chars.length > 1 && g.measureText(`${chars.join('')}…`).width > ROOM) chars.pop();
  return [`${chars.join('').trimEnd()}…`, SMALL];
}

function draw(g) {
  g.clearRect(0, 0, W, H);
  g.fillStyle = hex(C.white); roundRect(g, 0, 0, W, H, ROUND); g.fill();
  g.textBaseline = 'alphabetic';
  const plain = `500 52px ${FONT}`;
  g.fillStyle = '#9aa0a8'; g.font = plain;
  g.fillText('hioffice', 70, 140);
  if (!shown) return;
  // 下面两行按字实际画到的左缘对齐第一行：字号、首字不一样，字左边自带的空白也不一样，按同一个 x 起笔会一里一外
  const left = 70 + inkSpan(plain, 'h')[0];
  const at = (font, t) => left - inkSpan(font, [...t][0])[0]; // 左缘只看第一个字
  const [text, size] = fit(g, shown.name);
  const big = nameFont(shown.name, size);
  g.fillStyle = '#23262c'; g.font = big;
  g.fillText(text, at(big, text), Math.round(254 + 0.38 * size)); // 缩小了的名字跟着上提：中线不动，上下两行的空档一样
  g.fillStyle = '#9aa0a8'; g.font = plain;
  const floorLine = `${shown.label} · 工作楼层`;
  g.fillText(floorLine, at(plain, floorLine), 410);
}

export function wallSign(root, x, y, z) {
  tex = canvasTex(W, H, draw);
  const sign = new THREE.Group();
  sign.position.set(x, y, z);
  sign.rotation.y = Math.PI / 2;
  root.add(sign);
  put(sign, rboxGeo(PW, PH, 0.04, 0.03), mat(C.white, { rough: 0.7 }), 0, 0, -0.02);
  // 画布圆角外面是空的：不按透明度挑掉，四个角会画成小黑块
  const face = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, alphaTest: 0.5 }));
  face.position.z = 0.004;
  sign.add(face);
}

export function setWallSign(floor) {
  const next = floor ? { name: floor.name, label: floor.label } : null;
  if (next?.name === shown?.name && next?.label === shown?.label) return;
  shown = next;
  if (!tex) return;
  draw(tex.image.getContext('2d'));
  tex.needsUpdate = true;
}

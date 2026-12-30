// 公園石枱捉棋小場景 — cozy-papercraft-life 加料（Odie 交 Garfield 合併，唔直接改 repo）
// 紙藝規格跟 scene.js：死啞面、切口邊、沉實色（石灰、泥啡、墨綠、磚紅），唔用 Q 版粉彩笑面。
// 全部基本幾何 + paper.js 工具，冇反射／體積霧／大透明覆蓋等高風險特效。
//
// 位置（對照 scene.js 現有道具後定，唔估位）：
// - 出貨箱 (-4.2,-8.6)、客廳 (-4.6,-8.6)、門口 (-9.2,-6.67)、天台平台 (-9.4,10.4)：避開。
// - 農田 (-7.5..-0.9,-1.5..2.9)、牧場 (1.6..7.4,8.6..11.8)、河 x≈10.6、井 (2.5,-8.8)、
//   風車 (2.5,-11)、路燈 (-5,-5.2)/(5.5,3)、花圃 (-5.5,-6.6)。
// - 樹 (-11,2)/(-11,-4)/(5,-10)/(6.5,-5)/(-3,8.5)，裝飾樹 (-12,-6)/(-11.5,9.5)/(6.8,-11)，
//   灌木 (-12,0)/(7,-9.5)/(-1,-11.5)/(-12,-9)/(6,11.5)，石 (-9,8)/(3,8.5)/(7.5,-2)/(-2,-9.5)。
// 石枱放東南空地 (4.6, 5.6)：同石 (3,8.5) 相距約 3.3、路燈 (5.5,3) 約 2.7、樹 (-3,8.5) 遠，
// 唔入牧場圍欄 (z<8.6)、唔入農田。如 preview 重疊，改 ORIGIN 即可。

import * as THREE from 'three';
import { paperMaterial, edgedBox, paperCylinder } from './paper.js';

const ORIGIN = { x: 4.6, z: 5.6 };
const STONE = 0x8a8578, STONE_D = 0x6e6a5e, WOOD = 0x7a5c3e, GREEN = 0x3f5a44;
const RED = 0xa63a2e, DARK = 0x2e2a26, PAPER = 0xe8dcc0;

function box(w,h,d,color,x,y,z,ry=0){const b=edgedBox(w,h,d,color);b.position.set(x,y,z);b.rotation.y=ry;return b;}
function cyl(rt,rb,h,color,x,y,z){const c=paperCylinder(rt,rb,h,color);c.position.set(x,y,z);return c;}

export function buildParkChess(world){
  const g=new THREE.Group(); g.position.set(ORIGIN.x,0,ORIGIN.z);
  // 石地台
  g.add(box(3.2,0.12,3.2,STONE_D,0,0.06,0));
  // 石枱：枱面 + 枱腳
  g.add(box(1.5,0.12,1.5,STONE,0,0.78,0));
  g.add(box(0.9,0.72,0.9,STONE_D,0,0.36,0));
  // 象棋棋盤：紙面 + 格線（幼盒）
  g.add(box(1.24,0.03,1.24,PAPER,0,0.855,0));
  for(let i=-4;i<=4;i++){
    g.add(box(1.12,0.012,0.025,DARK,0,0.875,i*0.14));
    g.add(box(0.025,0.012,1.12,DARK,i*0.14,0.875,0));
  }
  // 棋子：紅黑圓柱，殘局擺位
  const reds=[[-0.42,0.42],[0,0.14],[0.28,-0.14],[-0.14,-0.42]];
  const darks=[[0.42,-0.42],[-0.28,0.14],[0.14,0.42],[0.42,0.14]];
  for(const [x,z] of reds) g.add(cyl(0.075,0.075,0.05,RED,x,0.9,z));
  for(const [x,z] of darks) g.add(cyl(0.075,0.075,0.05,DARK,x,0.9,z));
  // 四張石櫈
  for(const [x,z] of [[0,1.15],[0,-1.15],[1.15,0],[-1.15,0]]){
    g.add(cyl(0.3,0.34,0.14,STONE,x,0.45,z));
    g.add(cyl(0.22,0.26,0.4,STONE_D,x,0.2,z));
  }
  // 茶杯 + 茶壺（基本幾何）
  g.add(cyl(0.09,0.07,0.09,PAPER,0.62,0.885,0.55));
  g.add(cyl(0.13,0.16,0.16,GREEN,-0.6,0.92,-0.55));
  // 木牌「捉棋」示意（唔寫字，用色塊）
  g.add(box(0.08,0.9,0.08,WOOD,1.45,0.45,-1.45));
  g.add(box(0.7,0.34,0.05,WOOD,1.45,1.05,-1.45));
  g.add(box(0.56,0.2,0.02,PAPER,1.45,1.05,-1.42));
  // 盆栽
  g.add(cyl(0.22,0.28,0.3,RED,-1.4,0.15,1.4));
  g.add(cyl(0.3,0.18,0.5,GREEN,-1.4,0.55,1.4));
  world.scene.add(g);
  world.parkChessGroup=g;
  return g;
}

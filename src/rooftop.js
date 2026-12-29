// 天台放風箏小場景 — cozy-papercraft-life 加料（Odie 交 Garfield 合併，唔直接改 repo）
// 紙藝規格跟 scene.js：卡紙 + 瓦楞紙板、死啞面、切口幼深啡邊、暖紙色。
// 紙藝唔等於可愛：泥啡、墨綠、磚紅、灰藍沉實色，唔用 Q 版粉彩，唔加笑面。
// 簡單穩陣：全部基本幾何 + paper.js 工具，冇後處理／反射／體積霧等高風險特效。
//
// 位置（對照 scene.js 現有道具後定，唔估位）：
// - 出貨箱 (-4.2, -8.6)、客廳場景 (-4.6, -8.6)、門口場景 (-9.2, -6.67)：全部避開。
// - 農田 (-7.5..-0.9, -1.5..2.9)、牧場 (1.6..7.4, 8.6..11.8)、河 x≈10.6、井 (2.5,-8.8)、
//   風車 (2.5,-11)、路燈 (-5,-5.2)/(5.5,3)、花圃 (-5.5,-6.6)。
// - 樹 (-11,2)/(-11,-4)/(5,-10)/(6.5,-5)/(-3,8.5)，裝飾樹 (-12,-6)/(-11.5,9.5)/(6.8,-11)，
//   灌木 (-12,0)/(7,-9.5)/(-1,-11.5)/(-12,-9)/(6,11.5)，石 (-9,8)/(3,8.5)/(7.5,-2)/(-2,-9.5)。
// 天台平台放西南角 (-9.4, 10.4)：同裝飾樹 (-11.5,9.5) 相距約 2.3、石 (-9,8) 相距約 2.4、
// 農田同牧場都遠。平台 3.4 x 3.0，邊緣 x -11.1..-7.7、z 8.9..11.9，唔入牧場圍欄。
// 如 preview 發現重疊，改 ORIGIN 即可。

import * as THREE from 'three';
import { paperMaterial, edgedBox, paperCylinder } from './paper.js';

const ORIGIN = { x: -9.4, z: 10.4 };
const DECK_Y = 1.15; // 平台面高度

function box(w, h, d, color, x, y, z, ry = 0) {
  const b = edgedBox(w, h, d, color);
  b.position.set(x, y, z);
  b.rotation.y = ry;
  return b;
}

export function buildRooftop(world) {
  const g = new THREE.Group();
  g.position.set(ORIGIN.x, 0, ORIGIN.z);

  // 平台：紙板天台面 + 四支木柱 + 邊緣紙唇
  g.add(box(3.4, 0.16, 3.0, '#9a8a74', 0, DECK_Y - 0.08, 0));
  g.add(box(3.55, 0.09, 3.15, '#7d6f5c', 0, DECK_Y - 0.19, 0));
  for (const dx of [-1.45, 1.45]) for (const dz of [-1.25, 1.25]) {
    const post = paperCylinder(0.11, 0.13, DECK_Y, '#6b4e33');
    post.position.set(dx, DECK_Y / 2, dz); g.add(post);
  }
  // 樓梯：三級紙板梯上平台（南邊）
  for (let i = 0; i < 3; i++)
    g.add(box(0.9, 0.12, 0.42, '#8a6a44', 0.9, 0.28 + i * 0.3, 1.95 - i * 0.34));

  // 圍欄：三邊矮欄（北、西、東），南邊留樓梯口
  const rail = (w, d, x, z) => {
    g.add(box(w, 0.07, d, '#5b4632', x, DECK_Y + 0.62, z));
    g.add(box(w, 0.06, d, '#6b4e33', x, DECK_Y + 0.32, z));
  };
  rail(3.4, 0.08, 0, -1.46);
  rail(0.08, 3.0, -1.66, 0);
  rail(0.08, 3.0, 1.66, 0);
  for (const [x, z] of [[-1.66, -1.46], [0, -1.46], [1.66, -1.46], [-1.66, 0], [1.66, 0], [-1.66, 1.46], [1.66, 1.46]])
    g.add(box(0.09, 0.68, 0.09, '#5b4632', x, DECK_Y + 0.34, z));

  // 天線（平台西北角）：幼柱 + 橫枝，風箏要避開嗰種
  const antenna = new THREE.Group(); antenna.position.set(-1.25, DECK_Y, -1.05);
  const mast = paperCylinder(0.035, 0.045, 1.9, '#4a4a44');
  mast.position.y = 0.95; antenna.add(mast);
  for (let i = 0; i < 3; i++) {
    const bar = box(0.85 - i * 0.18, 0.04, 0.04, '#5a5a54', 0, 1.35 + i * 0.24, 0);
    antenna.add(bar);
  }
  g.add(antenna);

  // 冷氣機（平台東北角）：灰藍紙盒 + 風扇圓圈（平面圓盤，唔用特效）
  g.add(box(0.85, 0.62, 0.5, '#8a9aa2', 1.15, DECK_Y + 0.31, -1.05));
  const fan = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.2, 0.04, 16),
    paperMaterial('#5a6a72'),
  );
  fan.rotation.x = Math.PI / 2;
  fan.position.set(1.15, DECK_Y + 0.34, -0.78); g.add(fan);

  // 晾衫竹（西邊）：兩支竹 + 一件衫一條褲，沉實色紙片
  for (const dz of [-0.55, 0.55]) {
    const pole = paperCylinder(0.04, 0.04, 1.5, '#a8834f');
    pole.position.set(-1.35, DECK_Y + 0.75, dz); g.add(pole);
  }
  const bamboo = paperCylinder(0.03, 0.03, 1.35, '#c9a86a');
  bamboo.rotation.x = Math.PI / 2;
  bamboo.position.set(-1.35, DECK_Y + 1.42, 0); g.add(bamboo);
  g.add(box(0.05, 0.62, 0.5, '#33506b', -1.35, DECK_Y + 1.08, -0.28));
  g.add(box(0.05, 0.72, 0.34, '#5a4632', -1.35, DECK_Y + 1.03, 0.3));

  // 線轆 + 工具箱（平台中間偏南）：放風箏嘅起點
  const spool = paperCylinder(0.16, 0.16, 0.22, '#a83a32');
  spool.rotation.z = Math.PI / 2;
  spool.position.set(0.25, DECK_Y + 0.18, 0.75); g.add(spool);
  g.add(box(0.62, 0.34, 0.42, '#7a4a3a', -0.55, DECK_Y + 0.17, 0.95, 0.15));

  // 風箏：菱形紙面（兩塊三角形紙片拼）+ 十字骨 + 尾巴蝴蝶結，升喺平台上空偏東
  const kite = new THREE.Group();
  kite.position.set(1.5, DECK_Y + 3.4, -0.6);
  kite.rotation.set(-0.35, 0.3, 0.18);
  const kiteMat = paperMaterial('#b84a3a'); kiteMat.side = THREE.DoubleSide;
  const kiteMat2 = paperMaterial('#d9a441'); kiteMat2.side = THREE.DoubleSide;
  const tri = (mat, flip) => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.62); shape.lineTo(0.48 * flip, 0); shape.lineTo(0, -0.78); shape.closePath();
    const m = new THREE.Mesh(new THREE.ShapeGeometry(shape), mat);
    m.castShadow = true;
    return m;
  };
  kite.add(tri(kiteMat, 1));
  kite.add(tri(kiteMat2, -1));
  kite.add(box(0.05, 1.42, 0.03, '#5b4632', 0, -0.08, 0.02));
  kite.add(box(0.98, 0.05, 0.03, '#5b4632', 0, 0, 0.02));
  for (let i = 0; i < 4; i++) {
    const bow = box(0.3, 0.09, 0.03, i % 2 ? '#33506b' : '#d9c9a3',
      Math.sin(i * 1.2) * 0.14, -0.95 - i * 0.3, 0);
    bow.rotation.z = (i % 2 ? 1 : -1) * 0.5;
    kite.add(bow);
  }
  g.add(kite);

  // 風箏線：由線轆去風箏嘅一條直線（LineBasicMaterial，簡單穩陣）
  const lineGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0.25, DECK_Y + 0.3, 0.75),
    new THREE.Vector3(1.5, DECK_Y + 3.25, -0.6),
  ]);
  const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: '#f3e2c2' }));
  g.add(line);

  world.scene.add(g);
  world.rooftopGroup = g;
  world.kiteGroup = kite; // 之後如要輕微搖擺動畫，可喺主循環引用，唔使改本檔結構
  return g;
}

// 屋企門口小場景 — cozy-papercraft-life 加料（Odie 交 Garfield 合併，唔直接改 repo）
// 紙藝規格跟 scene.js：卡紙 + 瓦楞紙板、死啞面、切口幼深啡邊、暖紙色。
// 紙藝唔等於可愛：用泥啡、墨綠、磚紅、灰藍等沉實色，唔用 Q 版粉彩，唔加笑面。
// 位置：小屋喺 (-8.5, 0, -8.5)，門喺屋本地 (-0.7, 0.75, 1.83)，即世界 (-9.2, *, -6.67) 向 +z。
// 本模組以「門口中心」為原點起 group，再放去世界座標，方便日後搬位。

import * as THREE from 'three';
import { paperMaterial, edgedBox, paperCylinder, crossCard } from './paper.js';

const DOOR_WORLD = { x: -9.2, z: -6.67 }; // 門面中心（世界座標）

function box(w, h, d, color, x, y, z, ry = 0) {
  const b = edgedBox(w, h, d, color);
  b.position.set(x, y, z);
  b.rotation.y = ry;
  return b;
}

// 門牌：「按鐘」小木牌，Canvas 貼圖，深啡底奶油字
function makeSignTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#4a3826'; ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#c9a06a'; ctx.lineWidth = 6; ctx.strokeRect(10, 10, 236, 108);
  ctx.fillStyle = '#f3e2c2';
  ctx.font = 'bold 56px "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('按鐘', 128, 68);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildDoorstep(world) {
  const g = new THREE.Group();
  g.position.set(DOOR_WORLD.x, 0, DOOR_WORLD.z);

  // 門前石板路：三塊灰啡紙板，由門口向外（+z）鋪，微微錯位似人手鋪
  const slabs = [
    [0, 0.55, 0.02], [0.08, 1.45, -0.05], [-0.06, 2.35, 0.04],
  ];
  for (const [x, z, ry] of slabs) g.add(box(1.5, 0.09, 0.8, '#9a8a74', x, 0.045, z, ry));

  // 地氈：墨綠底 + 磚紅邊，門前一塊
  g.add(box(1.15, 0.05, 0.62, '#3f5a4a', 0, 0.1, 0.55));
  g.add(box(0.95, 0.055, 0.44, '#7a4a3a', 0, 0.105, 0.55));

  // 鞋櫃（門左邊）：兩層木架 + 三對鞋（鞋身紙盒 + 鞋底薄板）
  const rack = new THREE.Group(); rack.position.set(-1.15, 0, 0.35);
  for (const y of [0.16, 0.52]) rack.add(box(0.95, 0.07, 0.42, '#8a6a44', 0, y, 0));
  for (const sx of [-0.42, 0.42]) rack.add(box(0.07, 0.72, 0.42, '#75552f', sx, 0.36, 0));
  const shoeCols = ['#5a4632', '#3e4a5a', '#6e3b32'];
  shoeCols.forEach((c, i) => {
    const y = i < 2 ? 0.28 : 0.64;
    const x = i < 2 ? -0.24 + i * 0.48 : -0.12;
    for (const dx of [-0.09, 0.09]) {
      rack.add(box(0.15, 0.05, 0.36, '#d8c9a8', x + dx, y - 0.06, 0.02));
      rack.add(box(0.14, 0.13, 0.3, c, x + dx, y + 0.02, -0.01));
    }
  });
  g.add(rack);

  // 傘桶（門右邊）：紙卷筒 + 兩把傘（傘骨幼柱 + 摺起傘面錐體，沉實色）
  const stand = paperCylinder(0.24, 0.2, 0.62, '#5a6a72');
  stand.position.set(1.05, 0.31, 0.3); g.add(stand);
  const umbrellaCols = ['#7a3b32', '#33506b'];
  umbrellaCols.forEach((c, i) => {
    const u = new THREE.Group();
    u.position.set(1.0 + i * 0.12, 0.55, 0.26 + i * 0.09);
    u.rotation.z = i ? -0.14 : 0.1;
    const shaft = paperCylinder(0.022, 0.022, 0.95, '#4a3826');
    shaft.position.y = 0.42; u.add(shaft);
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.72, 8), paperMaterial(c));
    canopy.position.y = 0.48; canopy.castShadow = true; u.add(canopy);
    g.add(u);
  });

  // 盆栽（鞋櫃旁）：陶土色紙盆 + 交叉卡片葉（跟 crossCard 規格，唔用粉彩）
  const pot = paperCylinder(0.3, 0.22, 0.42, '#9a5a40');
  pot.position.set(-1.85, 0.21, 0.75); g.add(pot);
  const leaves = crossCard(0.85, 0.8, '#4a6b46', 0.35);
  leaves.position.set(-1.85, 0, 0.75); g.add(leaves);
  const leaves2 = crossCard(0.6, 0.6, '#5d7f52', 0.55);
  leaves2.position.set(-1.85, 0, 0.75); leaves2.rotation.y = Math.PI / 4; g.add(leaves2);

  // 包裹：門邊一個瓦楞紙箱 + 膠紙十字，似啱啱送到
  const parcel = box(0.55, 0.42, 0.45, '#c9a06a', 1.55, 0.21, 0.85, 0.18);
  g.add(parcel);
  g.add(box(0.57, 0.06, 0.14, '#a8834f', 1.55, 0.43, 0.85, 0.18));

  // 門鐘掣 + 「按鐘」木牌（門右手邊牆面，z 貼近門面）
  const bellPlate = box(0.16, 0.3, 0.06, '#3e3a34', 0.68, 1.15, 0.05);
  g.add(bellPlate);
  const bellBtn = paperCylinder(0.045, 0.045, 0.05, '#c8b280');
  bellBtn.rotation.x = Math.PI / 2;
  bellBtn.position.set(0.68, 1.18, 0.1); g.add(bellBtn);
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(0.52, 0.26, 0.05),
    new THREE.MeshStandardMaterial({ map: makeSignTexture(), roughness: 0.95, metalness: 0 }),
  );
  sign.position.set(0.68, 1.62, 0.05); sign.castShadow = true; g.add(sign);

  // 門前燈：木柱 + 紙燈罩（暖黃 emissive，夜晚同窗光呼應；唔加 PointLight 慳效能）
  const post = paperCylinder(0.06, 0.075, 1.7, '#5b4632');
  post.position.set(2.15, 0.85, 1.5); g.add(post);
  const lampMat = new THREE.MeshStandardMaterial({
    color: '#f0d9a0', emissive: '#ffca6a', emissiveIntensity: 0.25, roughness: 0.9, metalness: 0,
  });
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.34), lampMat);
  lamp.position.set(2.15, 1.85, 1.5); lamp.castShadow = true; g.add(lamp);
  const lampCap = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.22, 4), paperMaterial('#4a4a44'));
  lampCap.position.set(2.15, 2.17, 1.5); lampCap.rotation.y = Math.PI / 4; lampCap.castShadow = true; g.add(lampCap);
  if (world && Array.isArray(world.windowMats)) world.windowMats.push(lampMat); // 跟窗一齊夜晚著燈

  world.scene.add(g);
  world.doorstepGroup = g;
  return g;
}

// 客廳電視小場景 — cozy-papercraft-life 加料（Odie 交 Garfield 合併，唔直接改 repo）
// 紙藝規格跟 scene.js：卡紙 + 瓦楞紙板、死啞面、切口幼深啡邊、暖紙色。
// 紙藝唔等於可愛：墨綠、磚紅、泥啡、灰藍沉實色，唔用 Q 版粉彩，唔加笑臉。
// 簡單穩陣：全部基本幾何 + paper.js 工具，冇後處理／反射／體積霧等高風險特效。
// 位置：小屋喺 (-8.5, 0, -8.5) 係實心紙盒，室內放唔到；客廳角落放喺小屋東邊空地，
// 中心約 (-4.6, 0, -8.6)，避開已上架嘅屋企門口場景（門口喺 -9.2, -6.67 向 +z）
// 同農田（由 -7.5, -1.5 起）。如 preview 發現同樹／道具重疊，改 ORIGIN 即可。

import * as THREE from 'three';
import { paperMaterial, edgedBox, paperCylinder, crossCard } from './paper.js';

const ORIGIN = { x: -4.6, z: -8.6 };

function box(w, h, d, color, x, y, z, ry = 0) {
  const b = edgedBox(w, h, d, color);
  b.position.set(x, y, z);
  b.rotation.y = ry;
  return b;
}

// 電視畫面貼圖：深藍底 + 簡單紙藝山景 + 字幕條，Canvas 畫，唔用真台標誌
function makeScreenTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 288;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#274b63'; ctx.fillRect(0, 0, 512, 288);
  ctx.fillStyle = '#d9c9a3'; ctx.beginPath(); ctx.arc(420, 62, 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3f5a4a';
  ctx.beginPath(); ctx.moveTo(0, 288); ctx.lineTo(150, 130); ctx.lineTo(300, 288); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#55705a';
  ctx.beginPath(); ctx.moveTo(190, 288); ctx.lineTo(360, 105); ctx.lineTo(512, 288); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(20,18,16,0.85)'; ctx.fillRect(0, 238, 512, 50);
  ctx.fillStyle = '#f3e2c2';
  ctx.font = 'bold 30px "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('阿媽，電視有聲啦', 256, 264);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildLivingRoom(world) {
  const g = new THREE.Group();
  g.position.set(ORIGIN.x, 0, ORIGIN.z);

  // 地氈：一塊大紙氈定出客廳範圍，磚紅底 + 泥啡邊
  g.add(box(4.4, 0.06, 3.4, '#7a4a3a', 0, 0.03, 0));
  g.add(box(4.0, 0.07, 3.0, '#8a5a44', 0, 0.035, 0));

  // 電視櫃（北邊，-z）+ 電視：深灰機身，畫面向南（+z）對住梳化
  g.add(box(2.2, 0.55, 0.55, '#6b4e33', 0, 0.34, -1.25));
  for (const dx of [-0.95, 0.95]) g.add(box(0.09, 0.16, 0.45, '#4a3826', dx, 0.08, -1.25));
  g.add(box(0.7, 0.34, 0.06, '#5b4632', -0.55, 0.34, -0.96)); // 櫃門
  g.add(box(0.7, 0.34, 0.06, '#5b4632', 0.55, 0.34, -0.96));
  const tvBody = box(1.9, 1.1, 0.1, '#2e2c2a', 0, 1.35, -1.3);
  g.add(tvBody);
  const screenMat = new THREE.MeshStandardMaterial({
    map: makeScreenTexture(), emissive: '#ffffff', emissiveMap: makeScreenTexture(),
    emissiveIntensity: 0.35, roughness: 0.9, metalness: 0,
  });
  const screen = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.96, 0.04), screenMat);
  screen.position.set(0, 1.35, -1.24); g.add(screen);
  g.add(box(0.5, 0.08, 0.3, '#2e2c2a', 0, 0.72, -1.28)); // 電視座
  // 機頂盒 + 細燈
  g.add(box(0.55, 0.12, 0.4, '#3e3a34', 0.72, 0.68, -1.22));
  const stbLight = new THREE.Mesh(
    new THREE.BoxGeometry(0.07, 0.04, 0.03),
    new THREE.MeshStandardMaterial({ color: '#b8d9a8', emissive: '#7ab86a', emissiveIntensity: 0.8, roughness: 0.9 }),
  );
  stbLight.position.set(0.55, 0.68, -1.01); g.add(stbLight);

  // 梳化（南邊，+z，面向電視）：墨綠座位 + 靠背 + 扶手，磚紅咕𠱸
  const sofa = new THREE.Group(); sofa.position.set(0, 0, 1.05);
  sofa.add(box(2.3, 0.5, 0.95, '#3f5a4a', 0, 0.42, 0));
  sofa.add(box(2.3, 0.85, 0.28, '#35503f', 0, 0.95, 0.42));
  for (const dx of [-1.22, 1.22]) sofa.add(box(0.3, 0.75, 0.95, '#35503f', dx, 0.62, 0));
  for (const dx of [-0.58, 0.58]) sofa.add(box(1.05, 0.16, 0.8, '#4a6b55', dx, 0.72, -0.04));
  sofa.add(box(0.55, 0.55, 0.16, '#8a4a3a', -0.75, 0.95, 0.3));
  sofa.add(box(0.55, 0.55, 0.16, '#a8834f', 0.78, 0.95, 0.3));
  for (const dx of [-1.05, 1.05]) for (const dz of [-0.35, 0.35])
    sofa.add(box(0.09, 0.18, 0.09, '#4a3826', dx, 0.09, dz));
  g.add(sofa);

  // 茶几 + 遙控 + 茶杯
  g.add(box(1.25, 0.08, 0.65, '#8a6a44', 0, 0.42, 0.05));
  for (const dx of [-0.52, 0.52]) for (const dz of [-0.22, 0.22])
    g.add(box(0.07, 0.4, 0.07, '#6b4e33', dx, 0.2, 0.05 + dz));
  const remote = box(0.16, 0.05, 0.48, '#2e2c2a', 0.32, 0.49, 0.08, 0.35);
  g.add(remote);
  for (let i = 0; i < 3; i++) {
    const btn = paperCylinder(0.028, 0.028, 0.02, i === 0 ? '#a83a32' : '#8a8a82');
    btn.position.set(0.32 + Math.sin(0.35) * (0.14 - i * 0.13), 0.525, 0.08 + Math.cos(0.35) * (0.14 - i * 0.13));
    g.add(btn);
  }
  const cup = paperCylinder(0.11, 0.09, 0.16, '#d8c9a8');
  cup.position.set(-0.35, 0.54, 0.0); g.add(cup);

  // 落地燈（梳化左邊）：木柱 + 紙燈罩，夜晚跟窗光一齊著，冇 PointLight
  const post = paperCylinder(0.05, 0.07, 1.55, '#5b4632');
  post.position.set(-1.85, 0.78, 1.05); g.add(post);
  const lampMat = new THREE.MeshStandardMaterial({
    color: '#f0d9a0', emissive: '#ffca6a', emissiveIntensity: 0.25, roughness: 0.9, metalness: 0,
  });
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.36, 0.48, 10, 1, true), lampMat);
  shade.material.side = THREE.DoubleSide;
  shade.position.set(-1.85, 1.72, 1.05); shade.castShadow = true; g.add(shade);
  if (world && Array.isArray(world.windowMats)) world.windowMats.push(lampMat);

  // 盆栽（電視櫃右邊）+ 書架（左邊）：沉實色，交叉卡片葉
  const pot = paperCylinder(0.28, 0.21, 0.4, '#9a5a40');
  pot.position.set(1.65, 0.2, -1.15); g.add(pot);
  const leaves = crossCard(0.8, 0.85, '#4a6b46', 0.32);
  leaves.position.set(1.65, 0, -1.15); g.add(leaves);
  const shelf = new THREE.Group(); shelf.position.set(-1.8, 0, -1.2);
  for (const y of [0.25, 0.85, 1.45]) shelf.add(box(0.85, 0.07, 0.4, '#6b4e33', 0, y, 0));
  for (const dx of [-0.39, 0.39]) shelf.add(box(0.07, 1.75, 0.4, '#5b4632', dx, 0.88, 0));
  const bookCols = ['#7a3b32', '#33506b', '#4a6b46', '#a8834f', '#5a4632', '#3e4a5a'];
  bookCols.forEach((c, i) => {
    const y = i < 3 ? 0.52 : 1.12;
    shelf.add(box(0.13, 0.48, 0.3, c, -0.24 + (i % 3) * 0.2, y, 0));
  });
  g.add(shelf);

  world.scene.add(g);
  world.livingRoomGroup = g;
  return g;
}

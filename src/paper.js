import * as THREE from 'three';

// Papercraft 材質工具 — 程序化紙藝紋理（papercraft skill：
// 每塊都係一張有厚度嘅平紙；死啞面、冇反光；紙纖維要靜、唔可以太密；
// 切口係一條幼深啡線 + 向光面一條淡色邊）
//
// 用法：paperMaterial('#a8d08d') 回傳一個 MeshStandardMaterial，
// 內含 Canvas 生成嘅紙纖維紋理（map + bumpMap），roughness 0.95、metalness 0。

const textureCache = new Map();

function hashColor(c) {
  return c;
}

// 一張紙纖維紋理：底色 + 幼纖維短線 + 淡色斑點
export function makePaperTexture(base, { fibre = 90, speckle = 260, size = 256 } = {}) {
  const key = `${base}|${fibre}|${speckle}|${size}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  // 紙纖維：短而淡嘅線，隨機方向
  ctx.globalAlpha = 0.08;
  ctx.strokeStyle = '#ffffff';
  for (let i = 0; i < fibre; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const a = Math.random() * Math.PI;
    const len = 6 + Math.random() * 18;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }
  // 深色纖維少少，製造層次
  ctx.strokeStyle = '#8a7a5a';
  ctx.globalAlpha = 0.05;
  for (let i = 0; i < fibre / 2; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const a = Math.random() * Math.PI;
    const len = 5 + Math.random() * 12;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }
  // 斑點
  ctx.globalAlpha = 0.06;
  ctx.fillStyle = '#6b5b3e';
  for (let i = 0; i < speckle; i++) {
    const r = 0.5 + Math.random() * 1.4;
    ctx.beginPath();
    ctx.arc(Math.random() * size, Math.random() * size, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

// 瓦楞紙板剖面紋理：橫向波浪紋（小島側面泥土層用）
export function makeCardboardTexture(base = '#c9a06a') {
  const key = `cardboard|${base}`;
  if (textureCache.has(key)) return textureCache.get(key);
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  // 瓦楞波浪
  for (let y = 0; y < size; y += 16) {
    ctx.fillStyle = 'rgba(120, 85, 40, 0.25)';
    ctx.beginPath();
    for (let x = 0; x <= size; x += 4) {
      const yy = y + 5 + Math.sin((x / size) * Math.PI * 4) * 3;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    for (let x = size; x >= 0; x -= 4) {
      const yy = y + 11 + Math.sin((x / size) * Math.PI * 4) * 3;
      ctx.lineTo(x, yy);
    }
    ctx.closePath();
    ctx.fill();
  }
  // 泥土斑點
  ctx.fillStyle = 'rgba(90, 60, 30, 0.18)';
  for (let i = 0; i < 200; i++) {
    ctx.beginPath();
    ctx.arc(Math.random() * size, Math.random() * size, 1 + Math.random() * 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

// 水面紋理：淡藍紙 + 白色波紋圈
export function makeWaterTexture() {
  const key = 'water';
  if (textureCache.has(key)) return textureCache.get(key);
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#a8d8e8';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 6 + Math.random() * 16;
    ctx.beginPath();
    ctx.arc(x, y, r, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

// 死啞面紙材質：roughness 0.95、metalness 0，冇反光（papercraft law 2）
export function paperMaterial(base, { repeat = [1, 1], bump = 0.35 } = {}) {
  const tex = makePaperTexture(base);
  tex.repeat.set(repeat[0], repeat[1]);
  return new THREE.MeshStandardMaterial({
    map: tex,
    bumpMap: tex,
    bumpScale: bump,
    roughness: 0.95,
    metalness: 0,
  });
}

// 一塊有切口邊嘅紙板：BoxGeometry + 幼深啡邊線（papercraft law 5：切口）
// 厚度係主角高度嘅 1.5–3% 概念 — 呢度用 0.06–0.12 單位
export function edgedBox(w, h, d, color, edgeColor = '#5b4632') {
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), paperMaterial(color));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(w + 0.005, h + 0.005, d + 0.005)),
    new THREE.LineBasicMaterial({ color: edgeColor, transparent: true, opacity: 0.55 }),
  );
  group.add(edges);
  group.userData.mesh = mesh;
  return group;
}

// 一塊圓柱紙卷（樹幹、煙囪用）
export function paperCylinder(rTop, rBottom, h, color) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, 10), paperMaterial(color));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// 交叉卡片樹 / 灌木（papercraft law 1：圓嘅嘢用兩塊 90 度交叉卡片）
export function crossCard(w, h, color, y = 0) {
  const group = new THREE.Group();
  const mat = paperMaterial(color, { repeat: [1, 1] });
  mat.side = THREE.DoubleSide;
  for (const rot of [0, Math.PI / 2]) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    plane.position.y = y + h / 2;
    plane.rotation.y = rot;
    plane.castShadow = true;
    group.add(plane);
  }
  return group;
}

// 畫一個簡單笑面（主角 / 動物面用嘅 Canvas 貼圖）
export function makeFaceTexture({ eyeColor = '#3a2e22', blush = '#f4a7b9' } = {}) {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  // 眼
  ctx.fillStyle = eyeColor;
  ctx.beginPath(); ctx.arc(42, 52, 7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(86, 52, 7, 0, Math.PI * 2); ctx.fill();
  // 腮紅
  ctx.fillStyle = blush;
  ctx.globalAlpha = 0.7;
  ctx.beginPath(); ctx.arc(30, 76, 9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(98, 76, 9, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  // 嘴
  ctx.strokeStyle = eyeColor;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(64, 70, 14, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export { hashColor };

import * as THREE from 'three';
import { isHD } from './quality.js';

// Papercraft 材質工具 — 程序化紙藝紋理（papercraft skill：
// 每塊都係一張有厚度嘅平紙；死啞面、冇反光；紙纖維要靜、唔可以太密；
// 切口係一條幼深啡線 + 向光面一條淡色邊）
//
// 用法：paperMaterial('#a8d08d') 回傳一個 MeshStandardMaterial，
// 內含 Canvas 生成嘅紙纖維紋理（map + bumpMap），roughness 0.95、metalness 0。

const textureCache = new Map();

// v1.3.0 高清資產：1024 貼圖獨立檔放 public/assets/textures/，唔壓縮唔塞單檔。
// HD 模式載入資產檔；標準模式用返程序生成 256，舊機載入快啲。
const assetLoader = typeof document !== 'undefined' ? new THREE.TextureLoader() : null;
export function assetTexture(name) {
  const key = `asset|${name}`;
  if (textureCache.has(key)) return textureCache.get(key);
  const tex = assetLoader.load(`assets/textures/${name}-1024.png`);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  textureCache.set(key, tex);
  return tex;
}
export function roofMaterial() {
  if (!isHD()) return paperMaterial('#b85c42');
  const tex = assetTexture('roof'); tex.repeat.set(2, 1);
  return new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 0.25, roughness: 0.95, metalness: 0 });
}
export function stoneMaterial(repeat = [1, 1]) {
  if (!isHD()) return paperMaterial('#c9c2b4');
  const tex = assetTexture('stone'); tex.repeat.set(repeat[0], repeat[1]);
  return new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 0.2, roughness: 0.97, metalness: 0 });
}

// 高清模式用 512 紋理，標準模式 256（設定頁可切換，見 quality.js）
const texSize = () => (isHD() ? 512 : 256);
const texAniso = () => (isHD() ? 8 : 2);

// 種子隨機：同一張紋理每次載入都一樣，唔會次次唔同樣
function seeded(seedText) {
  let h = 2166136261;
  for (let i = 0; i < seedText.length; i++) { h ^= seedText.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822519);
    h ^= h >>> 13;
    return ((h >>> 0) % 100000) / 100000;
  };
}
function finishTex(canvas, key) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = texAniso();
  textureCache.set(key, tex);
  return tex;
}

function hashColor(c) {
  return c;
}

// 一張紙纖維紋理：底色 + 幼纖維短線 + 淡色斑點
export function makePaperTexture(base, { fibre = 90, speckle = 260, size = texSize() } = {}) {
  const rand = seeded(`paper|${base}`);
  const k = size / 256; // 高清時纖維數量跟面積加，密度不變
  fibre = Math.round(fibre * k * k);
  speckle = Math.round(speckle * k * k);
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
    const x = rand() * size;
    const y = rand() * size;
    const a = rand() * Math.PI;
    const len = 6 + rand() * 18;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }
  // 深色纖維少少，製造層次
  ctx.strokeStyle = '#8a7a5a';
  ctx.globalAlpha = 0.05;
  for (let i = 0; i < fibre / 2; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const a = rand() * Math.PI;
    const len = 5 + rand() * 12;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }
  // 斑點
  ctx.globalAlpha = 0.06;
  ctx.fillStyle = '#6b5b3e';
  for (let i = 0; i < speckle; i++) {
    const r = 0.5 + rand() * 1.4;
    ctx.beginPath();
    ctx.arc(rand() * size, rand() * size, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  return finishTex(canvas, key);
}

// 瓦楞紙板剖面紋理：橫向波浪紋（小島側面泥土層用）
export function makeCardboardTexture(base = '#c9a06a') {
  if (isHD()) return assetTexture('cardboard');
  const key = `cardboard|${base}|${texSize()}`;
  if (textureCache.has(key)) return textureCache.get(key);
  const rand = seeded(`cardboard|${base}`);
  const size = texSize();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  // 瓦楞波浪
  for (let y = 0; y < size; y += size / 16) {
    ctx.fillStyle = 'rgba(120, 85, 40, 0.25)';
    ctx.beginPath();
    for (let x = 0; x <= size; x += 4) {
      const yy = y + size / 51 + Math.sin((x / size) * Math.PI * 4) * (size / 85);
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    for (let x = size; x >= 0; x -= 4) {
      const yy = y + size / 23 + Math.sin((x / size) * Math.PI * 4) * (size / 85);
      ctx.lineTo(x, yy);
    }
    ctx.closePath();
    ctx.fill();
  }
  // 泥土斑點
  ctx.fillStyle = 'rgba(90, 60, 30, 0.18)';
  for (let i = 0; i < 200 * (size / 256) ** 2; i++) {
    ctx.beginPath();
    ctx.arc(rand() * size, rand() * size, 1 + rand() * 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  return finishTex(canvas, key);
}

// 水面紋理：淡藍紙 + 白色波紋圈
export function makeWaterTexture() {
  if (isHD()) return assetTexture('water');
  const key = `water|${texSize()}`;
  if (textureCache.has(key)) return textureCache.get(key);
  const rand = seeded('water');
  const size = texSize();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#a8d8e8';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = Math.max(2, size / 128);
  for (let i = 0; i < 14 * (size / 256) ** 2; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = (6 + rand() * 16) * (size / 256);
    ctx.beginPath();
    ctx.arc(x, y, r, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  }
  return finishTex(canvas, key);
}


// 木紋紋理：橫向木紋線 + 少量木結（橋板、碼頭、出貨箱、圍欄用）
export function makeWoodTexture(base = '#c9a06a') {
  if (isHD()) return assetTexture('wood');
  const size = texSize();
  const key = `wood|${base}|${size}`;
  if (textureCache.has(key)) return textureCache.get(key);
  const rand = seeded(`wood|${base}`);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  const k = size / 256;
  // 木紋：橫向波浪幼線，深淺交替
  for (let i = 0; i < 46 * k; i++) {
    const y = rand() * size;
    const amp = (1 + rand() * 3) * k;
    const dark = rand() < 0.62;
    ctx.strokeStyle = dark ? 'rgba(101, 67, 33, 0.20)' : 'rgba(255, 240, 210, 0.16)';
    ctx.lineWidth = (0.8 + rand() * 1.6) * k;
    ctx.beginPath();
    for (let x = 0; x <= size; x += 8 * k) {
      const yy = y + Math.sin((x / size) * Math.PI * (2 + rand() * 0.02) + i) * amp;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // 木結：同心橢圓，少少就夠
  for (let i = 0; i < 3; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    for (let r = 9 * k; r > 1.5 * k; r -= 2.2 * k) {
      ctx.strokeStyle = 'rgba(101, 67, 33, 0.28)';
      ctx.lineWidth = 1.1 * k;
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 1.5, r, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // 紙纖維底：保持紙藝感，唔好變真木相
  ctx.globalAlpha = 0.05;
  ctx.strokeStyle = '#ffffff';
  for (let i = 0; i < 70 * k * k; i++) {
    const x = rand() * size; const y = rand() * size; const a = rand() * Math.PI;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * 12 * k, y + Math.sin(a) * 12 * k); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return finishTex(canvas, key);
}

// 草地紋理：近中性淺底 + 草葉短筆觸，顏色由 material.color（季節色）決定，
// 所以四季換色唔使重新生成紋理，冬雪亦唔會綠到出奇。
export function makeGrassTexture() {
  if (isHD()) return assetTexture('grass');
  const size = texSize();
  const key = `grass|${size}`;
  if (textureCache.has(key)) return textureCache.get(key);
  const rand = seeded('grass');
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#eff3e9';
  ctx.fillRect(0, 0, size, size);
  const k = size / 256;
  // 柔和色斑：等草地唔係一塊死色
  for (let i = 0; i < 26 * k * k; i++) {
    const x = rand() * size; const y = rand() * size; const r = (18 + rand() * 42) * k;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const dark = rand() < 0.5;
    g.addColorStop(0, dark ? 'rgba(96, 118, 82, 0.07)' : 'rgba(255, 255, 246, 0.08)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // 草葉：向上短筆觸，深淺兩層
  for (let layer = 0; layer < 2; layer++) {
    ctx.strokeStyle = layer ? 'rgba(84, 108, 66, 0.17)' : 'rgba(120, 142, 96, 0.13)';
    ctx.lineWidth = 1.2 * k;
    ctx.lineCap = 'round';
    const n = Math.round(650 * k * k);
    for (let i = 0; i < n; i++) {
      const x = rand() * size; const y = rand() * size;
      const h = (5 + rand() * 8) * k;
      const lean = (rand() - 0.5) * 5 * k;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + lean * 0.4, y - h * 0.6, x + lean, y - h);
      ctx.stroke();
    }
  }
  return finishTex(canvas, key);
}

export function woodMaterial(base, { repeat = [1, 1], bump = 0.3 } = {}) {
  const tex = makeWoodTexture(base);
  tex.repeat.set(repeat[0], repeat[1]);
  return new THREE.MeshStandardMaterial({
    map: tex, bumpMap: tex, bumpScale: bump, roughness: 0.95, metalness: 0,
  });
}

// 死啞面紙材質：roughness 0.95、metalness 0，冇反光（papercraft law 2）
export function paperMaterial(base, { repeat = [1, 1], bump = 0.35 } = {}) {
  if (isHD()) {
    const tex = assetTexture('paper');
    const mat = new THREE.MeshStandardMaterial({
      map: tex, bumpMap: tex, bumpScale: bump * 0.5,
      color: base, roughness: 0.95, metalness: 0,
    });
    return mat;
  }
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

// 木紋版 edgedBox（橋板、碼頭、出貨箱）
export function edgedWoodBox(w, h, d, color, edgeColor = '#5b4632') {
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), woodMaterial(color));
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

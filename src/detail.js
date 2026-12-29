import * as THREE from 'three';
import { paperMaterial, stoneMaterial, edgedBox } from './paper.js';
import { isHD } from './quality.js';

// v1.3.0 紙藝最靚版細節層 — 純裝飾，唔改玩法/存檔/碰撞。
// 遠景紙山層次、草叢花圃（instanced）、石板路、河岸蘆葦、
// 屋簷木條同窗台花箱。全部啞面紙材質，冇透明 overlay / 反射 / 體積霧。
// 標準模式數量減半，保舊機流暢。

function seededRand(seed) {
  let h = seed;
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822519);
    h ^= h >>> 13;
    return ((h >>> 0) % 100000) / 100000;
  };
}

export function buildDetail(world) {
  const hd = isHD();
  const rand = seededRand(20261229);
  const group = new THREE.Group();
  world.detailGroup = group;
  world.swayItems = [];

  // ── 遠景紙山：三層剪紙山脊，越遠越淡（大氣透視，唔用體積霧）──
  const ridgeLayers = [
    { z: -34, h: 7.5, color: '#9db8a4', y: -1.5 },
    { z: -44, h: 10.5, color: '#aebfae', y: -2 },
    { z: -56, h: 14, color: '#c2cfc0', y: -2.5 },
  ];
  for (const layer of ridgeLayers) {
    const shape = new THREE.Shape();
    shape.moveTo(-70, 0);
    let x = -70;
    while (x < 70) {
      const peakX = x + 6 + rand() * 10;
      shape.lineTo(peakX, layer.h * (0.55 + rand() * 0.45));
      shape.lineTo(peakX + 5 + rand() * 8, layer.h * (0.25 + rand() * 0.3));
      x = peakX + 11 + rand() * 10;
    }
    shape.lineTo(70, 0);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.35, bevelEnabled: false });
    const mat = paperMaterial(layer.color);
    const ridge = new THREE.Mesh(geo, mat);
    ridge.position.set(0, layer.y, layer.z);
    group.add(ridge);
    // 山脊雪頂紙邊：沿高峰加細白紙片（只加最高嗰層前面嗰層）
  }
  // 兩側遠山，包住小島唔好穿幫
  for (const side of [-1, 1]) {
    const shape = new THREE.Shape();
    shape.moveTo(-40, 0);
    let x = -40;
    while (x < 40) {
      const peakX = x + 7 + rand() * 9;
      shape.lineTo(peakX, 6 + rand() * 4);
      shape.lineTo(peakX + 6 + rand() * 7, 2.5 + rand() * 2);
      x = peakX + 13 + rand() * 8;
    }
    shape.lineTo(40, 0);
    shape.closePath();
    const ridge = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape, { depth: 0.35, bevelEnabled: false }),
      paperMaterial('#a9bfa9'),
    );
    ridge.rotation.y = side * Math.PI / 2;
    ridge.position.set(side * 38, -1.8, 0);
    group.add(ridge);
  }

  // ── 草叢（instanced 交叉紙片，風吹搖擺用 shader 太重，改成群組微搖）──
  const tuftCount = hd ? 420 : 180;
  const tuftGeo = new THREE.ConeGeometry(0.16, 0.26, 6);
  const tuftMat = paperMaterial('#7d9b63');
  const tufts = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftCount);
  const dummy = new THREE.Object3D();
  let placed = 0;
  let guard = 0;
  while (placed < tuftCount && guard++ < tuftCount * 30) {
    const x = -12.4 + rand() * 20.4; // 避開東邊河 (x>8)
    const z = -12.4 + rand() * 24.8;
    if (x > -8.6 && x < 1.2 && z > -3 && z < 5.4) continue; // 農田
    if (x > -11.4 && x < -5.6 && z > -11 && z < -5.8) continue; // 屋
    if (x > 1.2 && x < 7.6 && z > 7.4 && z < 12.4) continue; // 牧場
    dummy.position.set(x, 0.1, z);
    dummy.rotation.set((rand() - 0.5) * 0.35, rand() * Math.PI, (rand() - 0.5) * 0.35);
    const s = 0.7 + rand() * 0.9;
    dummy.scale.set(s, s * (0.8 + rand() * 0.7), s);
    dummy.updateMatrix();
    tufts.setMatrixAt(placed++, dummy.matrix);
  }
  tufts.count = placed;
  tufts.castShadow = false;
  tufts.receiveShadow = true;
  group.add(tufts);
  world.grassTufts = tufts;

  // ── 野花（instanced 小紙花，沉實色唔粉彩）──
  const flowerCount = hd ? 160 : 70;
  const flowerGeo = new THREE.SphereGeometry(0.07, 6, 5);
  const flowerMats = ['#c96f4a', '#d9a441', '#b65c5c', '#e3dcc8'].map((c) => paperMaterial(c));
  flowerMats.forEach((mat, mi) => {
    const n = Math.floor(flowerCount / flowerMats.length);
    const flowers = new THREE.InstancedMesh(flowerGeo, mat, n);
    let fp = 0;
    guard = 0;
    while (fp < n && guard++ < n * 40) {
      const x = -12.2 + rand() * 20;
      const z = -12.2 + rand() * 24.4;
      if (x > -8.6 && x < 1.2 && z > -3 && z < 5.4) continue;
      if (x > -11.4 && x < -5.6 && z > -11 && z < -5.8) continue;
      if (x > 1.2 && x < 7.6 && z > 7.4 && z < 12.4) continue;
      dummy.position.set(x, 0.16 + rand() * 0.1, z);
      dummy.rotation.set(0, rand() * Math.PI, 0);
      const s = 0.7 + rand() * 0.8;
      dummy.scale.set(s, s * 0.75, s);
      dummy.updateMatrix();
      flowers.setMatrixAt(fp++, dummy.matrix);
    }
    flowers.count = fp;
    group.add(flowers);
  });

  // ── 石板路：由屋門口去農田同橋邊（1024 石紋資產）──
  const stoneMat = stoneMaterial([1, 1]);
  const pathSpots = [];
  for (let i = 0; i < 6; i++) pathSpots.push([-9.2 + i * 0.15, -5.6 + i * 1.05]);
  for (let i = 0; i < 7; i++) pathSpots.push([-8.4 + i * 1.55, 0.6 + Math.sin(i * 1.2) * 0.25]);
  for (const [x, z] of pathSpots) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.07, 0.8), stoneMat);
    slab.position.set(x, 0.035, z);
    slab.rotation.y = (rand() - 0.5) * 0.22;
    slab.receiveShadow = true;
    slab.castShadow = false;
    group.add(slab);
  }

  // ── 河岸蘆葦：西岸一排紙蘆葦，風吹搖 ──
  const reedMat = paperMaterial('#8a9a5b');
  const reedTipMat = paperMaterial('#a9805a');
  const reedCount = hd ? 46 : 24;
  for (let i = 0; i < reedCount; i++) {
    const reed = new THREE.Group();
    const h = 0.7 + rand() * 0.7;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, h, 5), reedMat);
    stem.position.y = h / 2;
    reed.add(stem);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.24, 6), reedTipMat);
    tip.position.y = h + 0.1;
    reed.add(tip);
    reed.position.set(7.75 + rand() * 0.35, 0, -12 + rand() * 24);
    if (Math.abs(reed.position.z) < 1.4) reed.position.z += 2.2; // 避橋
    reed.userData.phase = rand() * Math.PI * 2;
    group.add(reed);
    world.swayItems.push(reed);
  }

  // ── 屋簷木條 + 窗台花箱（建築細節）──
  if (world.houseGroup) {
    const trimMat = paperMaterial('#8a5a3b');
    for (const s of [-1, 1]) {
      const eave = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.12, 0.14), trimMat);
      eave.position.set(0, 2.78, s * 1.98);
      eave.castShadow = true;
      world.houseGroup.add(eave);
    }
    for (const wx of [-1.5, 1.3]) {
      const box = edgedBox(1.0, 0.24, 0.3, '#a9805a');
      box.position.set(wx, 1.14, 1.95);
      world.houseGroup.add(box);
      for (let i = 0; i < 4; i++) {
        const bloom = new THREE.Mesh(
          new THREE.SphereGeometry(0.1, 6, 5),
          paperMaterial(i % 2 ? '#c96f4a' : '#7d9b63'),
        );
        bloom.position.set(wx - 0.33 + i * 0.22, 1.34, 1.95);
        bloom.scale.y = 0.8;
        world.houseGroup.add(bloom);
      }
    }
  }

  // ── 保守粒子：日頭浮塵光點（細、淡、唔遮畫面）──
  const dustCount = hd ? 90 : 40;
  const dustGeo = new THREE.BufferGeometry();
  const pos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    pos[i * 3] = -12 + rand() * 24;
    pos[i * 3 + 1] = 0.5 + rand() * 3.2;
    pos[i * 3 + 2] = -12 + rand() * 24;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    color: '#fff3d0', size: 0.055, transparent: true, opacity: 0.5,
    depthWrite: false, sizeAttenuation: true,
  }));
  group.add(dust);
  world.dustPoints = dust;

  world.scene.add(group);
  return group;
}

export function updateDetail(world, t) {
  if (world.swayItems) {
    for (const item of world.swayItems) {
      item.rotation.z = Math.sin(t * 1.1 + item.userData.phase) * 0.06;
      item.rotation.x = Math.cos(t * 0.8 + item.userData.phase) * 0.03;
    }
  }
  if (world.dustPoints) {
    world.dustPoints.position.y = Math.sin(t * 0.25) * 0.18;
    world.dustPoints.position.x = Math.sin(t * 0.11) * 0.35;
  }
}

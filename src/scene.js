import * as THREE from 'three';
import gsap from 'gsap';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, VignetteEffect } from 'postprocessing';
import { WORLD_SIZE, PLAYER_SPEED, SEASONS, CROPS, NPCS } from './constants.js';
import { paperMaterial, makeCardboardTexture, makeWaterTexture, makeGrassTexture, woodMaterial, edgedBox, edgedWoodBox, paperCylinder, crossCard, makeFaceTexture, roofMaterial } from './paper.js';
import { isHD } from './quality.js';
import { Effects } from './particles.js';
import { buildDoorstep } from './doorstep.js';
import { buildLivingRoom } from './livingroom.js';
import { buildRooftop } from './rooftop.js';
import { buildParkChess } from './parkchess.js';
import { buildDetail, updateDetail } from './detail.js';

// 紙藝規格（papercraft skill）：
// BRIEF  懸浮紙藝小島：暖紙色、泥土剖面、草皮頂、河、屋、農田、牧場
// STOCK  卡紙 + 瓦楞紙板；纖維要靜（paper.js 的 Canvas 紙紋）
// PALETTE  奶油底 #f6ead2、草綠、泥啡、暖黃燈；季節換色（SEASONS）
// LIGHT  暖色主光 45° 方位、50° 高度；前方補光約 1/3；影帶暖色
// LENS  FOV 28° 長鏡、鏡頭向下約 45°、PCFSoftShadowMap 柔和影
// MOTION  紙只可以繞摺線轉：行路彈跳用 squash + 擺臂；出現用 back.out 彈出
// LIFE  雲、蝴蝶、螢火蟲、雨絲、煙囪煙

const HALF = WORLD_SIZE / 2;

export class World {
  constructor(container) {
    this.container = container;
    this.cameraDistance = 15;
    this.targetCameraDistance = 15;
    this.seasonKey = 'spring';
    this.isNight = false;
    this.isRaining = false;
    this.timeOfDay = 8;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.hd = isHD();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.hd ? 2 : 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    // v1.3.0：ACES 電影感色調映射（單次，唔疊後處理 grade），曝光保守唔洗白
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.hd ? 1.12 : 1.05;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#fdf3e3');
    // 霧效保守升級：高清模式霧推遠少少，遠景清楚啲但唔加體積霧／透明 overlay
    this.scene.fog = new THREE.Fog('#fdf3e3', this.hd ? 44 : 38, this.hd ? 82 : 70);

    this.camera = new THREE.PerspectiveCamera(28, 1, 0.1, 200);
    this.cameraPos = new THREE.Vector3(0, 14, 14);
    this.cameraTarget = new THREE.Vector3(0, 0, 0);

    // 後處理（pmndrs postprocessing 真 EffectComposer）：低強度 Bloom + 柔和暗角，
    // 等光先會發光，唔會成幅洗白（Jack 之前投訴過反光太光，閾值特登設高）
    this.composer = null;
    try {
      const composer = new EffectComposer(this.renderer);
      composer.addPass(new RenderPass(this.scene, this.camera));
      const bloom = new BloomEffect({
        intensity: 0.35, luminanceThreshold: 0.82, luminanceSmoothing: 0.25,
        mipmapBlur: true, radius: 0.55,
      });
      const vignette = new VignetteEffect({ offset: 0.22, darkness: 0.38 });
      composer.addPass(new EffectPass(this.camera, bloom, vignette));
      this.composer = composer;
    } catch (e) {
      console.warn('[post] composer unavailable, plain render', e);
      this.composer = null;
    }

    // three.quarks 粒子（爆發 + 四季飄落）
    this.effects = new Effects(this.scene);

    this._setupLights();
    this._buildSky();
    this._buildIsland();
    this._buildHouse();
    buildDoorstep(this);
    buildLivingRoom(this);
    buildRooftop(this);
    buildParkChess(this);
    this._buildFarm();
    this._buildRiver();
    this._buildTrees();
    this._buildPen();
    this._buildProps();
    this._buildPlayer();
    this._buildNPCs();
    this._buildSkyLife();
    this._buildRain();
    this._buildFireflies();
    buildDetail(this); // v1.3.0 細節層（遠山/草叢/石板路/蘆葦）

    this.resize();
    window.addEventListener('resize', () => this.resize());

    // 開場：鏡頭由遠掃入（GSAP timeline + power2.inOut）
    const intro = gsap.timeline();
    intro.from(this.cameraPos, { y: 26, duration: 1.6, ease: 'power2.inOut' });
  }

  _buildSky() {
    // 漸變天空穹頂（Canvas 漸變貼圖，唔係死色背景）+ 太陽 / 月亮紙碟
    this.skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(90, 24, 16),
      new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false }),
    );
    this.scene.add(this.skyDome);
    this._skyPhase = '';
    this._paintSky('day');
    // 柔和光暈貼圖（太陽 / 月亮共用）
    const glowCanvas = document.createElement('canvas');
    glowCanvas.width = glowCanvas.height = this.hd ? 256 : 128;
    const gctx = glowCanvas.getContext('2d');
    const gc = glowCanvas.width / 2;
    const g = gctx.createRadialGradient(gc, gc, gc / 16, gc, gc, gc);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.85)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    gctx.fillStyle = g;
    gctx.fillRect(0, 0, glowCanvas.width, glowCanvas.height);
    const glowTex = new THREE.CanvasTexture(glowCanvas);
    glowTex.colorSpace = THREE.SRGBColorSpace;
    // 太陽：西北地平線方向（鏡頭望過去嘅方向先見到）
    this.sunDisc = new THREE.Mesh(
      new THREE.CircleGeometry(4.2, 24),
      new THREE.MeshBasicMaterial({ map: glowTex, color: '#ffd98a', transparent: true, opacity: 0.95, fog: false, depthWrite: false }),
    );
    this.sunDisc.position.set(-42, 20, -42);
    this.sunDisc.lookAt(0, 2, 0);
    this.scene.add(this.sunDisc);
    this.sunCore = new THREE.Mesh(
      new THREE.CircleGeometry(2.1, 24),
      new THREE.MeshBasicMaterial({ color: '#fff3c8', fog: false, depthWrite: false }),
    );
    this.sunCore.position.set(-42, 20, -42);
    this.sunCore.lookAt(0, 2, 0);
    this.scene.add(this.sunCore);
    // 月亮：夜晚先出現
    this.moonDisc = new THREE.Mesh(
      new THREE.CircleGeometry(2.4, 24),
      new THREE.MeshBasicMaterial({ map: glowTex, color: '#dfe9ff', transparent: true, opacity: 0.9, fog: false, depthWrite: false }),
    );
    this.moonDisc.position.set(-38, 26, -38);
    this.moonDisc.lookAt(0, 2, 0);
    this.moonDisc.visible = false;
    this.scene.add(this.moonDisc);
    this.moonCore = new THREE.Mesh(
      new THREE.CircleGeometry(1.4, 24),
      new THREE.MeshBasicMaterial({ color: '#f4f6ff', fog: false, depthWrite: false }),
    );
    this.moonCore.position.set(-38, 26, -38);
    this.moonCore.lookAt(0, 2, 0);
    this.moonCore.visible = false;
    this.scene.add(this.moonCore);
    // v1.3.0 夜空星點（紙藝小圓點，夜晚先顯示）
    const starCount = this.hd ? 420 : 180;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const e = 0.25 + Math.random() * 1.25;
      const r = 82;
      starPos[i * 3] = Math.cos(a) * Math.cos(e) * r;
      starPos[i * 3 + 1] = Math.sin(e) * r;
      starPos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
      color: '#f4f6ff', size: 0.55, transparent: true, opacity: 0,
      fog: false, depthWrite: false, sizeAttenuation: true,
    }));
    this.scene.add(this.stars);
  }

  _paintSky(phase) {
    const key = `${phase}|${this.seasonKey}`;
    if (key === this._skyPhase) return;
    this._skyPhase = key;
    // 漸變：日頭（藍天→季節地平線）、黃昏（紫→橙霞）、夜晚（深藍）
    const stops = {
      day: ['#8ec9ee', '#cfe9f7', SEASONS[this.seasonKey].sky],
      dusk: ['#6a5a9e', '#e88a5a', '#ffd9a0'],
      night: ['#10152a', '#1d2742', '#2b3245'],
    }[phase];
    const canvas = document.createElement('canvas');
    canvas.width = 4;
    canvas.height = this.hd ? 512 : 256;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, stops[0]);
    grad.addColorStop(0.55, stops[1]);
    grad.addColorStop(1, stops[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 4, canvas.height);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    if (this.skyDome.material.map) this.skyDome.material.map.dispose();
    this.skyDome.material.map = tex;
    this.skyDome.material.needsUpdate = true;
    // 霧色跟地平線
    this.scene.fog.color.set(stops[2]);
    this.scene.background.set(stops[2]);
  }

  _setupLights() {
    // 主光：暖色，由側面 45° 方位、50° 高度打入（papercraft law 3）
    this.sun = new THREE.DirectionalLight(0xffe3b3, 2.4);
    this.sun.position.set(14, 18, 8);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(this.hd ? 2048 : 1024, this.hd ? 2048 : 1024);
    this.sun.shadow.camera.left = -20;
    this.sun.shadow.camera.right = 20;
    this.sun.shadow.camera.top = 20;
    this.sun.shadow.camera.bottom = -20;
    this.sun.shadow.camera.far = 60;
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.03;
    this.sun.shadow.radius = this.hd ? 4 : 2; // 軟影邊緣 // 減紙面影痤瘡，唔使推 bias 到漏光
    this.scene.add(this.sun);

    // 前方補光：主光約 1/3，唔好等向鏡頭嘅卡片變灰
    this.fill = new THREE.HemisphereLight(0xfff6e0, 0xc9a06a, 0.9);
    this.scene.add(this.fill);
    this.ambient = new THREE.AmbientLight(0xffffff, 0.25);
    this.scene.add(this.ambient);
    // 高清模式加一支低強度背光勾邊（無影，唔加反射／後處理），等紙邊同背景分得開
    this.rim = new THREE.DirectionalLight(0xfff1d6, this.hd ? 0.35 : 0);
    this.rim.position.set(-12, 9, -8);
    this.scene.add(this.rim);
  }

  _buildIsland() {
    const island = new THREE.Group();
    // 草皮頂：稍大一圈，做出紙唇邊
    // 草地：程序草葉紋理（近中性底）x 季節色，換季只改 color
    const grassTex = makeGrassTexture();
    grassTex.repeat.set(7, 7);
    const grassMat = new THREE.MeshStandardMaterial({
      map: grassTex, bumpMap: grassTex, bumpScale: 0.12,
      color: SEASONS[this.seasonKey].grass, roughness: 0.95, metalness: 0,
    });
    this.grassMat = grassMat;
    const top = new THREE.Mesh(new THREE.BoxGeometry(WORLD_SIZE + 0.6, 0.5, WORLD_SIZE + 0.6), grassMat);
    top.position.y = -0.25;
    top.receiveShadow = true;
    island.add(top);
    // 泥土層：瓦楞紙板剖面
    const dirtTex = makeCardboardTexture('#c9a06a');
    dirtTex.repeat.set(4, 1);
    const dirtMat = new THREE.MeshStandardMaterial({ map: dirtTex, bumpMap: dirtTex, bumpScale: 0.4, roughness: 0.95, metalness: 0 });
    const dirt = new THREE.Mesh(new THREE.BoxGeometry(WORLD_SIZE, 2.2, WORLD_SIZE), dirtMat);
    dirt.position.y = -1.6;
    dirt.castShadow = true;
    dirt.receiveShadow = true;
    island.add(dirt);
    // 底部紙板
    const bottom = new THREE.Mesh(
      new THREE.BoxGeometry(WORLD_SIZE - 1, 0.4, WORLD_SIZE - 1),
      paperMaterial('#b98d5e'),
    );
    bottom.position.y = -2.9;
    island.add(bottom);
    this.scene.add(island);

    // 懸浮影：島下面一塊柔和承影平面
    const catcher = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 60),
      new THREE.ShadowMaterial({ opacity: 0.14 }),
    );
    catcher.rotation.x = -Math.PI / 2;
    catcher.position.y = -6;
    catcher.receiveShadow = true;
    this.scene.add(catcher);
  }

  _buildHouse() {
    const house = new THREE.Group();
    house.position.set(-8.5, 0, -8.5);
    // 牆身：摺疊紙盒
    const walls = edgedBox(4.4, 2.6, 3.6, '#f3e2c2');
    walls.position.y = 1.3;
    house.add(walls);
    // 屋頂：兩塊斜紙板
    const roofMat = roofMaterial(); // v1.3.0 HD 1024 屋瓦資產
    for (const s of [-1, 1]) {
      const slope = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.16, 2.3), roofMat);
      slope.position.set(0, 3.35, s * 0.95);
      slope.rotation.x = s * -0.62;
      slope.castShadow = true;
      house.add(slope);
    }
    // 煙囪
    const chimney = paperCylinder(0.28, 0.32, 1.4, '#c9a06a');
    chimney.position.set(1.4, 4.1, -0.8);
    house.add(chimney);
    this.chimneyTop = new THREE.Vector3(-8.5 + 1.4, 4.9, -8.5 - 0.8);
    // 門
    const door = edgedBox(0.9, 1.5, 0.12, '#8a5a3b');
    door.position.set(-0.7, 0.75, 1.83);
    house.add(door);
    // 窗：夜晚會發暖黃光
    this.windowMats = [];
    for (const wx of [-1.5, 1.3]) {
      const winMat = new THREE.MeshStandardMaterial({
        color: '#ffe9a8', emissive: '#ffca6a', emissiveIntensity: 0,
        roughness: 0.4, metalness: 0,
      });
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.1), winMat);
      win.position.set(wx, 1.7, 1.83);
      house.add(win);
      this.windowMats.push(winMat);
      const frame = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(0.92, 0.92, 0.12)),
        new THREE.LineBasicMaterial({ color: '#5b4632', transparent: true, opacity: 0.6 }),
      );
      frame.position.copy(win.position);
      house.add(frame);
    }
    this.scene.add(house);
    this.houseGroup = house;
    this.houseBaseY = 0;
  }

  _buildFarm() {
    // 12 格農田：4 x 3，喺小島左中
    this.plots = [];
    this.plotMeshes = [];
    const startX = -7.5;
    const startZ = -1.5;
    for (let i = 0; i < 12; i++) {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const x = startX + col * 2.2;
      const z = startZ + row * 2.2;
      const soil = edgedBox(1.8, 0.28, 1.8, '#8a6a44');
      soil.position.set(x, 0.14, z);
      this.scene.add(soil);
      // 濕潤提示：淋過水嘅泥會深色啲
      const wetMat = new THREE.Mesh(
        new THREE.BoxGeometry(1.7, 0.05, 1.7),
        new THREE.MeshStandardMaterial({ color: '#5f4630', roughness: 1, transparent: true, opacity: 0 }),
      );
      wetMat.position.set(x, 0.3, z);
      this.scene.add(wetMat);
      const cropGroup = new THREE.Group();
      cropGroup.position.set(x, 0.3, z);
      this.scene.add(cropGroup);
      this.plots.push({ x, z, cropGroup, wetMat, crop: null, stage: 0 });
      this.plotMeshes.push(soil);
    }
  }

  _buildRiver() {
    // 河：東邊一條藍紙帶，帶水紋
    const waterTex = makeWaterTexture();
    waterTex.repeat.set(2, 6);
    this.waterTex = waterTex;
    const waterMat = new THREE.MeshStandardMaterial({
      map: waterTex, roughness: 0.85, metalness: 0, transparent: true, opacity: 0.95,
    });
    const river = new THREE.Mesh(new THREE.PlaneGeometry(4.6, WORLD_SIZE), waterMat);
    river.rotation.x = -Math.PI / 2;
    river.position.set(10.6, 0.06, 0);
    river.receiveShadow = true;
    this.scene.add(river);
    // 河岸紙邊（西岸）
    const bankMat = paperMaterial('#e8d9b0');
    const bank = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, WORLD_SIZE), bankMat);
    bank.position.set(8.1, 0.15, 0);
    bank.receiveShadow = true;
    this.scene.add(bank);
    // 木橋：行得過去
    const bridge = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const plank = edgedWoodBox(1.1, 0.14, 4.8, i % 2 ? '#c9a06a' : '#b98d5e');
      plank.position.set(8.4 + i * 1.05, 0.28 + Math.sin((i / 4) * Math.PI) * 0.25, 0);
      bridge.add(plank);
    }
    this.scene.add(bridge);
    // 釣魚碼頭
    const dock = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const plank = edgedWoodBox(2.2, 0.14, 0.7, '#b98d5e');
      plank.position.set(9.2, 0.3, 5.5 + i * 0.75);
      dock.add(plank);
    }
    this.scene.add(dock);
    this.fishingSpot = { x: 8.6, z: 6.4 };
    this.bottleSpot = { x: 8.6, z: 2.6 };
    // 漂流瓶（預設收起）
    const bottle = new THREE.Group();
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.55, 10),
      new THREE.MeshStandardMaterial({ color: '#a8d8c8', roughness: 0.25, metalness: 0, transparent: true, opacity: 0.75 }),
    );
    glass.rotation.z = Math.PI / 2;
    glass.castShadow = true;
    bottle.add(glass);
    const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.14, 8), paperMaterial('#c9a06a'));
    cork.rotation.z = Math.PI / 2;
    cork.position.x = 0.32;
    bottle.add(cork);
    const note = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.18), paperMaterial('#fff8e0'));
    note.position.set(0, 0.02, 0.17);
    bottle.add(note);
    bottle.position.set(this.bottleSpot.x, 0.35, this.bottleSpot.z);
    bottle.visible = false;
    this.scene.add(bottle);
    this.bottleMesh = bottle;
  }

  _buildTrees() {
    // 5 棵紙樹：樹幹圓柱 + 兩層紙球樹冠（可砍伐，之後會再生）
    this.trees = [];
    const spots = [[-11, 2], [-11, -4], [5, -10], [6.5, -5], [-3, 8.5]];
    const leafColors = ['#7fb069', '#6a994e', '#8ec07a', '#7fb069', '#6a994e'];
    spots.forEach(([x, z], i) => {
      const tree = new THREE.Group();
      tree.position.set(x, 0, z);
      const trunk = paperCylinder(0.22, 0.3, 1.4, '#8a6a44');
      trunk.position.y = 0.7;
      tree.add(trunk);
      const foliage = new THREE.Group();
      const leafMat = paperMaterial(leafColors[i]);
      this._registerLeafMat(leafMat);
      const blobs = [[0, 2.0, 0, 1.05], [0.55, 1.6, 0.2, 0.7], [-0.5, 1.65, -0.15, 0.65]];
      for (const [bx, by, bz, r] of blobs) {
        const blob = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), leafMat);
        blob.position.set(bx, by, bz);
        blob.scale.y = 0.85;
        blob.castShadow = true;
        foliage.add(blob);
      }
      tree.add(foliage);
      tree.userData.foliage = foliage;
      tree.userData.leafMat = leafMat;
      this.scene.add(tree);
      this.trees.push(tree);
    });
    // 裝飾樹（唔可以斬，純粹等小島密啲）+ 灌木 + 石頭
    this.decorTrees = [];
    const decorSpots = [[-12, -6], [-11.5, 9.5], [6.8, -11]];
    decorSpots.forEach(([x, z], i) => {
      const tree = new THREE.Group();
      tree.position.set(x, 0, z);
      const trunk = paperCylinder(0.2, 0.28, 1.2, '#8a6a44');
      trunk.position.y = 0.6;
      tree.add(trunk);
      const leafMat = paperMaterial(['#7fb069', '#6a994e', '#8ec07a'][i]);
      this._registerLeafMat(leafMat);
      const foliage = new THREE.Group();
      const blob = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8), leafMat);
      blob.position.y = 1.9;
      blob.scale.y = 0.85;
      blob.castShadow = true;
      foliage.add(blob);
      tree.add(foliage);
      tree.userData.foliage = foliage;
      this.scene.add(tree);
      this.decorTrees.push(tree);
    });
    // 灌木
    this.bushes = [];
    const bushSpots = [[-12, 0], [7, -9.5], [-1, -11.5], [-12, -9], [6, 11.5]];
    bushSpots.forEach(([x, z], i) => {
      const leafMat = paperMaterial(i % 2 ? '#6a994e' : '#7fb069');
      this._registerLeafMat(leafMat);
      const bush = new THREE.Mesh(new THREE.SphereGeometry(0.5 + (i % 3) * 0.12, 10, 8), leafMat);
      bush.position.set(x, 0.32, z);
      bush.scale.y = 0.7;
      bush.castShadow = true;
      this.scene.add(bush);
      this.bushes.push(bush);
    });
    // 石頭
    const rockMat = paperMaterial('#c9c2b4');
    const rockSpots = [[-9, 8], [3, 8.5], [7.5, -2], [-2, -9.5]];
    rockSpots.forEach(([x, z], i) => {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.35 + (i % 2) * 0.15, 0), rockMat);
      rock.position.set(x, 0.22, z);
      rock.rotation.y = i * 1.1;
      rock.castShadow = true;
      this.scene.add(rock);
    });
  }

  _registerLeafMat(mat) {
    if (!this.leafMats) this.leafMats = [];
    this.leafMats.push(mat);
  }

  _buildPen() {
    // 牧場：右下角圍欄 + 3 隻動物
    const pen = new THREE.Group();
    const fenceMat = woodMaterial('#e8d9b0');
    const fence = (x, z, w, d) => {
      const f = new THREE.Mesh(new THREE.BoxGeometry(w, 0.5, d), fenceMat);
      f.position.set(x, 0.25, z);
      f.castShadow = true;
      pen.add(f);
    };
    fence(4.5, 8.6, 6, 0.18);
    fence(4.5, 11.8, 6, 0.18);
    fence(1.6, 10.2, 0.18, 3.4);
    fence(7.4, 10.2, 0.18, 3.4);
    // 乾草堆
    const hay = new THREE.Mesh(new THREE.ConeGeometry(0.7, 0.9, 8), paperMaterial('#e8c85a'));
    hay.position.set(6.8, 0.45, 11.2);
    hay.castShadow = true;
    pen.add(hay);
    this.scene.add(pen);
    this.animals = {};
    this._buildAnimal('chicken', 2.6, 9.6);
    this._buildAnimal('sheep', 4.5, 10.6);
    this._buildAnimal('cow', 6.4, 9.8);
  }

  _buildAnimal(type, x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    if (type === 'chicken') {
      const body = edgedBox(0.55, 0.5, 0.7, '#fff8e0');
      body.position.y = 0.42;
      g.add(body);
      const comb = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.22, 6), paperMaterial('#e84a6f'));
      comb.position.set(0, 0.78, 0.1);
      g.add(comb);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.2, 6), paperMaterial('#f08c1e'));
      beak.rotation.x = Math.PI / 2;
      beak.position.set(0, 0.55, 0.42);
      g.add(beak);
      // 尾羽 + 肉垂
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.35, 6), paperMaterial('#e8b820'));
      tail.rotation.x = -0.7;
      tail.position.set(0, 0.62, -0.42);
      g.add(tail);
      const wattle = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), paperMaterial('#e84a6f'));
      wattle.position.set(0, 0.42, 0.4);
      g.add(wattle);
    } else if (type === 'sheep') {
      const wool = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), paperMaterial('#f6f1e6'));
      wool.position.y = 0.62;
      wool.scale.y = 0.85;
      wool.castShadow = true;
      g.add(wool);
      // 多一嚿羊毛 + 耳仔
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), paperMaterial('#f6f1e6'));
      puff.position.set(0, 0.95, -0.1);
      g.add(puff);
      for (const s of [-1, 1]) {
        const ear = edgedBox(0.08, 0.16, 0.2, '#5b4632');
        ear.position.set(s * 0.3, 0.78, 0.55);
        g.add(ear);
      }
      const face = edgedBox(0.34, 0.3, 0.3, '#5b4632');
      face.position.set(0, 0.6, 0.55);
      g.add(face);
      for (const s of [-1, 1]) {
        const leg = edgedBox(0.12, 0.3, 0.12, '#5b4632');
        leg.position.set(s * 0.25, 0.15, 0.25);
        g.add(leg);
        const leg2 = edgedBox(0.12, 0.3, 0.12, '#5b4632');
        leg2.position.set(s * 0.25, 0.15, -0.25);
        g.add(leg2);
      }
    } else {
      const body = edgedBox(1.1, 0.7, 0.6, '#fff8e0');
      body.position.y = 0.62;
      g.add(body);
      for (const px of [-0.35, 0.3]) {
        const patch = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.4, 0.62), paperMaterial('#3a2e22'));
        patch.position.set(px, 0.66, 0);
        g.add(patch);
      }
      const head = edgedBox(0.5, 0.5, 0.45, '#fff8e0');
      head.position.set(0.68, 0.72, 0);
      g.add(head);
      for (const s of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 6), paperMaterial('#f3e2c2'));
        horn.position.set(0.68, 1.05, s * 0.18);
        g.add(horn);
        const ear = edgedBox(0.08, 0.14, 0.2, '#f6ead2');
        ear.position.set(0.68, 0.85, s * 0.3);
        g.add(ear);
      }
      // 牛尾（會搖）+ 乳房
      const tail = new THREE.Group();
      tail.position.set(-0.58, 0.75, 0);
      const tailRod = paperCylinder(0.04, 0.04, 0.5, '#fff8e0');
      tailRod.position.y = -0.2;
      tail.add(tailRod);
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), paperMaterial('#3a2e22'));
      tuft.position.y = -0.48;
      tail.add(tuft);
      g.add(tail);
      g.userData.tail = tail;
      const udder = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.18, 0.3), paperMaterial('#f4a7b9'));
      udder.position.set(-0.1, 0.28, 0);
      g.add(udder);
    }
    g.userData.baseY = 0;
    // 牧場內慢慢散步：隨機揀附近目標，行過去，停一陣再揀
    g.userData.home = { x, z };
    g.userData.tx = x;
    g.userData.tz = z;
    g.userData.wait = 1 + Math.random() * 3;
    g.userData.rot = 0;
    this.scene.add(g);
    this.animals[type] = g;
  }

  _buildProps() {
    // 出貨箱（木箱 + 旗）
    const ship = new THREE.Group();
    ship.position.set(-4.2, 0, -8.6);
    const box = edgedWoodBox(1.7, 1.1, 1.7, '#c9a06a');
    box.position.y = 0.55;
    ship.add(box);
    const pole = paperCylinder(0.05, 0.05, 1.1, '#8a6a44');
    pole.position.set(0.7, 1.4, -0.7);
    ship.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.45), paperMaterial('#e8703a'));
    flag.material.side = THREE.DoubleSide;
    flag.position.set(1.05, 1.75, -0.7);
    ship.add(flag);
    this.scene.add(ship);
    this.shippingBox = { x: -4.2, z: -8.6 };
    this.houseDoor = { x: -9.2, z: -6.6 };

    // 花叢：幾組唔同色嘅紙花（交叉卡片 + 花心）
    this.flowers = [];
    const flowerColors = ['#f4a7b9', '#f2c230', '#e84a6f', '#ffffff', '#f4a7b9'];
    const flowerSpots = [[-11.5, 6], [0, -11], [7, -8], [-1, 11], [11.5, -2]];
    flowerSpots.forEach(([x, z], i) => {
      const f = new THREE.Group();
      f.position.set(x, 0, z);
      for (let k = 0; k < 3; k++) {
        const stem = paperCylinder(0.03, 0.03, 0.5, '#6a994e');
        stem.position.set((k - 1) * 0.3, 0.25, (k % 2) * 0.2 - 0.1);
        f.add(stem);
        const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), paperMaterial(flowerColors[(i + k) % flowerColors.length]));
        bloom.position.set((k - 1) * 0.3, 0.55, (k % 2) * 0.2 - 0.1);
        bloom.castShadow = true;
        f.add(bloom);
      }
      this.scene.add(f);
      this.flowers.push(f);
    });

    // 石頭小徑：由屋企去河邊嘅扁圓紙石
    const stoneMat = paperMaterial('#d8cfc0');
    for (let i = 0; i < 6; i++) {
      const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.08, 10), stoneMat);
      stone.position.set(-6 + i * 2.3, 0.04, -6.4 + i * 1.9);
      stone.receiveShadow = true;
      this.scene.add(stone);
    }

    // 井
    const well = new THREE.Group();
    well.position.set(2.5, 0, -8.8);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.75, 0.7, 12, 1, true), paperMaterial('#b98d5e'));
    ring.material.side = THREE.DoubleSide;
    ring.position.y = 0.35;
    ring.castShadow = true;
    well.add(ring);
    const roofPost1 = paperCylinder(0.06, 0.06, 1.2, '#8a6a44');
    roofPost1.position.set(-0.6, 0.9, 0);
    well.add(roofPost1);
    const roofPost2 = paperCylinder(0.06, 0.06, 1.2, '#8a6a44');
    roofPost2.position.set(0.6, 0.9, 0);
    well.add(roofPost2);
    const wellRoof = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.55, 4), paperMaterial('#d96f5a'));
    wellRoof.position.y = 1.7;
    wellRoof.rotation.y = Math.PI / 4;
    wellRoof.castShadow = true;
    well.add(wellRoof);
    this.scene.add(well);

    // 更多花叢（等小島花啲）+ 屋邊花圃
    const extraFlowerSpots = [[-4, 6.5], [3, -3], [6, 7], [-11, -1], [1, -6.5], [-6, 9.5]];
    extraFlowerSpots.forEach(([x, z], i) => {
      const f = new THREE.Group();
      f.position.set(x, 0, z);
      for (let k = 0; k < 3; k++) {
        const stem = paperCylinder(0.03, 0.03, 0.5, '#6a994e');
        stem.position.set((k - 1) * 0.3, 0.25, (k % 2) * 0.2 - 0.1);
        f.add(stem);
        const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), paperMaterial(flowerColors[(i + k + 2) % flowerColors.length]));
        bloom.position.set((k - 1) * 0.3, 0.55, (k % 2) * 0.2 - 0.1);
        bloom.castShadow = true;
        f.add(bloom);
      }
      this.scene.add(f);
      this.flowers.push(f);
    });
    const bed = new THREE.Group();
    bed.position.set(-5.5, 0, -6.6);
    const bedSoil = edgedBox(2.6, 0.3, 1.3, '#8a6a44');
    bedSoil.position.y = 0.15;
    bed.add(bedSoil);
    for (let k = 0; k < 6; k++) {
      const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), paperMaterial(flowerColors[k % flowerColors.length]));
      bloom.position.set(-1 + k * 0.4, 0.5, (k % 2) * 0.3 - 0.15);
      bloom.castShadow = true;
      bed.add(bloom);
      const stem = paperCylinder(0.03, 0.03, 0.35, '#6a994e');
      stem.position.set(-1 + k * 0.4, 0.3, (k % 2) * 0.3 - 0.15);
      bed.add(stem);
    }
    this.scene.add(bed);

    // 第二條石路：農田去牧場
    for (let i = 0; i < 4; i++) {
      const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.08, 10), stoneMat);
      stone.position.set(-4 + i * 1.9, 0.04, 4 + i * 1.5);
      stone.receiveShadow = true;
      this.scene.add(stone);
    }

    // 河邊蘆葦 + 荷葉
    const reedMat = paperMaterial('#6a994e');
    const reedSpots = [[8.0, -6], [8.0, -3], [8.0, 3.5], [8.0, 8]];
    reedSpots.forEach(([x, z]) => {
      for (let k = 0; k < 3; k++) {
        const reed = paperCylinder(0.04, 0.05, 1.1, '#6a994e');
        reed.position.set(x + (k - 1) * 0.25, 0.55, z + (k % 2) * 0.3);
        this.scene.add(reed);
        const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.35, 8), paperMaterial('#8a5a3b'));
        tip.position.set(x + (k - 1) * 0.25, 1.2, z + (k % 2) * 0.3);
        this.scene.add(tip);
      }
    });
    const lilyMat = paperMaterial('#4e9b47');
    const lilySpots = [[9.8, -4], [11, 0.5], [10.2, 4.5], [12, -7], [9.5, 8.5]];
    lilySpots.forEach(([x, z]) => {
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.05, 10), lilyMat);
      pad.position.set(x, 0.09, z);
      pad.receiveShadow = true;
      this.scene.add(pad);
    });

    // 路燈（夜晚暖黃光）
    this.lampMats = [];
    for (const [x, z] of [[-5, -5.2], [5.5, 3]]) {
      const lamp = new THREE.Group();
      lamp.position.set(x, 0, z);
      const pole = paperCylinder(0.06, 0.08, 2.0, '#5b4632');
      pole.position.y = 1.0;
      lamp.add(pole);
      const lampMat = new THREE.MeshStandardMaterial({
        color: '#ffe9a8', emissive: '#ffca6a', emissiveIntensity: 0, roughness: 0.4, metalness: 0,
      });
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), lampMat);
      bulb.position.y = 2.15;
      lamp.add(bulb);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.3, 4), paperMaterial('#3a2e22'));
      cap.position.y = 2.5;
      cap.rotation.y = Math.PI / 4;
      lamp.add(cap);
      this.scene.add(lamp);
      this.lampMats.push(lampMat);
    }

    // 風車（葉片會轉）
    const mill = new THREE.Group();
    mill.position.set(2.5, 0, -11);
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.1, 3.2, 8), paperMaterial('#f3e2c2'));
    tower.position.y = 1.6;
    tower.castShadow = true;
    mill.add(tower);
    const millRoof = new THREE.Mesh(new THREE.ConeGeometry(0.9, 0.9, 8), paperMaterial('#d96f5a'));
    millRoof.position.y = 3.6;
    millRoof.castShadow = true;
    mill.add(millRoof);
    const blades = new THREE.Group();
    blades.position.set(0, 3.1, 0.85);
    const bladeMat = paperMaterial('#f6ead2');
    bladeMat.side = THREE.DoubleSide;
    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 1.5), bladeMat);
      const pivot = new THREE.Group();
      blade.position.y = 0.85;
      pivot.add(blade);
      pivot.rotation.z = (i * Math.PI) / 2;
      blades.add(pivot);
    }
    mill.add(blades);
    this.windmillBlades = blades;
    this.scene.add(mill);
    this.windmillPos = { x: 2.5, z: -11 };

    // 稻草人（農田邊）
    const scare = new THREE.Group();
    scare.position.set(-8.2, 0, 3.6);
    const sPole = paperCylinder(0.06, 0.06, 1.6, '#8a6a44');
    sPole.position.y = 0.8;
    scare.add(sPole);
    const sBody = edgedBox(0.9, 0.5, 0.2, '#5a8fc9');
    sBody.position.y = 1.15;
    scare.add(sBody);
    const sHead = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), paperMaterial('#f2c230'));
    sHead.position.y = 1.6;
    scare.add(sHead);
    const sHat = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.35, 10), paperMaterial('#8a6a44'));
    sHat.position.y = 1.85;
    scare.add(sHat);
    this.scene.add(scare);
    this.scarecrow = scare;
  }

  _buildPlayer() {
    // 主角：立體紙偶（~10 張卡拼成），由邊邊都睇得明
    const p = new THREE.Group();
    // 身：奶油色紙衣 + 綠圍裙 + 紅頸巾 + 背囊（等主角精緻啲）
    const body = edgedBox(0.62, 0.66, 0.42, '#f3e2c2');
    body.position.y = 0.62;
    p.add(body);
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.06), paperMaterial('#7fb069'));
    apron.position.set(0, 0.58, 0.23);
    p.add(apron);
    const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.46), paperMaterial('#e84a6f'));
    scarf.position.y = 1.0;
    p.add(scarf);
    const pack = edgedBox(0.4, 0.45, 0.18, '#c9a06a');
    pack.position.set(0, 0.66, -0.28);
    p.add(pack);
    // 頭：帶笑面貼圖
    const faceTex = makeFaceTexture();
    const headMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.9, metalness: 0 });
    const headBack = paperMaterial('#ffd9b3');
    const headMats = [headBack, headBack, headBack, headBack, headMat, headBack];
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.52, 0.5), headMats);
    head.position.y = 1.22;
    head.castShadow = true;
    p.add(head);
    // 草帽
    const hat = new THREE.Group();
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.5, 0.07, 12), paperMaterial('#f2c230'));
    brim.position.y = 1.52;
    brim.castShadow = true;
    hat.add(brim);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.2, 12), paperMaterial('#e8b820'));
    top.position.y = 1.62;
    hat.add(top);
    p.add(hat);
    this.hat = hat;
    // 手臂
    this.armL = edgedBox(0.16, 0.5, 0.16, '#ffd9b3');
    this.armL.position.set(-0.42, 0.66, 0);
    p.add(this.armL);
    this.armR = edgedBox(0.16, 0.5, 0.16, '#ffd9b3');
    this.armR.position.set(0.42, 0.66, 0);
    p.add(this.armR);
    // 腳
    this.legL = edgedBox(0.18, 0.34, 0.18, '#7a5a3a');
    this.legL.position.set(-0.16, 0.17, 0);
    p.add(this.legL);
    this.legR = edgedBox(0.18, 0.34, 0.18, '#7a5a3a');
    this.legR.position.set(0.16, 0.17, 0);
    p.add(this.legR);

    p.position.set(-6, 0, -5);
    this.scene.add(p);
    this.player = p;
    this.playerTargetRot = 0;
    this.walkPhase = 0;
    this.moving = false;
  }

  _buildNPCs() {
    // 村民：三個唔同樣嘅紙偶，企喺島上面，行近可以傾偈 / 送禮 / 幫手
    this.npcs = {};
    for (const [id, def] of Object.entries(NPCS)) {
      const g = new THREE.Group();
      const [x, z] = def.spot;
      g.position.set(x, 0, z);
      // 身：村民顏色紙衣
      const body = edgedBox(0.6, 0.7, 0.4, def.color);
      body.position.y = 0.6;
      g.add(body);
      // 頭
      const faceTex = makeFaceTexture();
      const headMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.9, metalness: 0 });
      const skin = paperMaterial('#ffd9b3');
      const headMats = [skin, skin, skin, skin, headMat, skin];
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.5, 0.46), headMats);
      head.position.y = 1.2;
      head.castShadow = true;
      g.add(head);
      if (id === 'mei') {
        // 阿梅：灰色髮髻
        const bun = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), paperMaterial('#d8d2c8'));
        bun.position.set(0, 1.52, -0.1);
        g.add(bun);
        const shawl = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.18, 0.44), paperMaterial('#e8b820'));
        shawl.position.y = 0.92;
        g.add(shawl);
      } else if (id === 'keung') {
        // 阿強：漁夫帽 + 釣竿
        const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.42, 0.08, 12), paperMaterial('#5a8fc9'));
        hat.position.y = 1.5;
        g.add(hat);
        const rod = paperCylinder(0.03, 0.03, 1.5, '#8a6a44');
        rod.position.set(0.4, 0.9, 0.2);
        rod.rotation.z = -0.35;
        g.add(rod);
      } else {
        // 小花：孖辮
        for (const s of [-1, 1]) {
          const braid = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), paperMaterial('#3a2e22'));
          braid.position.set(s * 0.34, 1.2, 0);
          g.add(braid);
        }
        const bow = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.06), paperMaterial('#e84a6f'));
        bow.position.set(0, 1.52, 0.24);
        g.add(bow);
      }
      // 手臂
      for (const s of [-1, 1]) {
        const arm = edgedBox(0.14, 0.45, 0.14, '#ffd9b3');
        arm.position.set(s * 0.38, 0.62, 0);
        g.add(arm);
      }
      g.userData.baseY = 0;
      g.userData.seed = Math.random() * 10;
      this.scene.add(g);
      this.npcs[id] = g;
    }
  }

  _buildSkyLife() {
    // 雲：白色扁紙球，慢慢飄
    this.clouds = [];
    for (let i = 0; i < 4; i++) {
      const cloud = new THREE.Group();
      const mat = paperMaterial('#ffffff');
      for (const [ox, oy, s] of [[0, 0, 1], [0.9, 0.15, 0.7], [-0.85, 0.1, 0.75]]) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.9 * s, 10, 8), mat);
        puff.position.set(ox, oy, 0);
        puff.scale.y = 0.55;
        cloud.add(puff);
      }
      cloud.position.set(-16 + i * 10, 9 + (i % 2) * 1.5, -8 + i * 4);
      this.scene.add(cloud);
      this.clouds.push(cloud);
    }
    // 蝴蝶：兩塊小翼，喺花叢附近飛
    this.butterflies = [];
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Group();
      const wingMat = paperMaterial(i === 0 ? '#f4a7b9' : i === 1 ? '#f2c230' : '#a8c8e0');
      wingMat.side = THREE.DoubleSide;
      const wl = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.2), wingMat);
      wl.position.x = -0.15;
      const wr = wl.clone();
      wr.position.x = 0.15;
      b.add(wl);
      b.add(wr);
      b.userData = { wl, wr, seed: i * 2.1, cx: -6 + i * 6, cz: 4 - i * 3 };
      b.position.set(-6 + i * 6, 1.2, 4 - i * 3);
      this.scene.add(b);
      this.butterflies.push(b);
    }
    // 煙：煙囪上面慢慢升嘅小紙圈
    this.smoke = [];
    const smokeMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55 });
    for (let i = 0; i < 5; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.16 + i * 0.05, 8, 6), smokeMat.clone());
      puff.position.copy(this.chimneyTop);
      this.scene.add(puff);
      this.smoke.push(puff);
    }
    // 雀仔：三隻紙雀喺島上面盤旋
    this.birds = [];
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Group();
      const wingMat = paperMaterial(i === 0 ? '#5b4632' : i === 1 ? '#8a7a5a' : '#3a2e22');
      wingMat.side = THREE.DoubleSide;
      const wl = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.22), wingMat);
      wl.position.x = -0.26;
      const wr = wl.clone();
      wr.position.x = 0.26;
      b.add(wl);
      b.add(wr);
      b.userData = { wl, wr, seed: i * 2.4, r: 9 + i * 2.5, h: 8.5 + i * 1.2, speed: 0.22 + i * 0.05 };
      this.scene.add(b);
      this.birds.push(b);
    }
    // 雲影：雲下面地面一塊淡淡嘅影，等天空同地面有連繫
    this.cloudShadows = [];
    const shadowMat = new THREE.MeshBasicMaterial({ color: '#5b4632', transparent: true, opacity: 0.07, depthWrite: false });
    for (let i = 0; i < 4; i++) {
      const sh = new THREE.Mesh(new THREE.CircleGeometry(2.6, 20), shadowMat);
      sh.rotation.x = -Math.PI / 2;
      sh.position.y = 0.03;
      this.scene.add(sh);
      this.cloudShadows.push(sh);
    }
  }

  _buildRain() {
    // 細線狀紙絲雨：300 條幼線
    const positions = new Float32Array(300 * 2 * 3);
    for (let i = 0; i < 300; i++) {
      const x = (Math.random() - 0.5) * 30;
      const y = Math.random() * 14;
      const z = (Math.random() - 0.5) * 30;
      positions.set([x, y, z, x, y - 0.5, z], i * 6);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.rain = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#bcd8e8', transparent: true, opacity: 0.55 }));
    this.rain.visible = false;
    this.scene.add(this.rain);
  }

  _buildFireflies() {
    // 螢火蟲：夜晚先出現嘅光點
    const count = 42;
    const positions = new Float32Array(count * 3);
    this.fireflySeeds = [];
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 24;
      positions[i * 3 + 1] = 0.8 + Math.random() * 2.2;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 24;
      this.fireflySeeds.push(Math.random() * Math.PI * 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.fireflies = new THREE.Points(geo, new THREE.PointsMaterial({
      color: '#ffe98a', size: 0.22, transparent: true, opacity: 0.9,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    this.fireflies.visible = false;
    this.scene.add(this.fireflies);
  }

  resize() {
    const w = this.container.clientWidth || 1;
    const h = this.container.clientHeight || 1;
    this.renderer.setSize(w, h);
    if (this.composer) this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  zoomBy(delta) {
    this.targetCameraDistance = THREE.MathUtils.clamp(this.targetCameraDistance + delta, 10, 22);
  }

  // ---------- 互動點 ----------
  getNearestInteractable() {
    const px = this.player.position.x;
    const pz = this.player.position.z;
    const cands = [];
    for (let i = 0; i < this.plots.length; i++) {
      const p = this.plots[i];
      cands.push({ type: 'plot', id: i, label: '農田', x: p.x, z: p.z });
    }
    this.trees.forEach((t, i) => cands.push({ type: 'tree', id: i, label: '大樹', x: t.position.x, z: t.position.z }));
    Object.entries(this.animals).forEach(([type, g]) => {
      cands.push({ type: 'animal', id: type, label: type === 'chicken' ? '小雞' : type === 'sheep' ? '綿羊' : '乳牛', x: g.position.x, z: g.position.z });
    });
    Object.entries(this.npcs).forEach(([id, g]) => {
      cands.push({ type: 'npc', id, label: NPCS[id].name, x: g.position.x, z: g.position.z });
    });
    cands.push({ type: 'house', id: 0, label: '小屋', x: this.houseDoor.x, z: this.houseDoor.z });
    cands.push({ type: 'ship', id: 0, label: '出貨箱', x: this.shippingBox.x, z: this.shippingBox.z });
    cands.push({ type: 'fish', id: 0, label: '釣魚', x: this.fishingSpot.x, z: this.fishingSpot.z });
    if (this.bottleMesh.visible) {
      cands.push({ type: 'bottle', id: 0, label: '漂流瓶', x: this.bottleSpot.x, z: this.bottleSpot.z });
    }
    let best = null;
    let bestD = 1.9;
    for (const c of cands) {
      const d = Math.hypot(c.x - px, c.z - pz);
      if (d < bestD) { bestD = d; best = c; }
    }
    return best;
  }

  // ---------- 農田 / 樹 / 動物外觀 ----------
  setCropVisual(i, crop, stage) {
    const plot = this.plots[i];
    if (!plot) return;
    plot.crop = crop;
    plot.stage = stage;
    const g = plot.cropGroup;
    while (g.children.length) {
      const c = g.children.pop();
      c.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    }
    if (!crop) return;
    const def = CROPS[crop];
    const scale = [0.25, 0.55, 0.85, 1.15][stage] || 0.25;
    // 幼苗：綠色交叉卡片
    const sprout = crossCard(0.5 * scale + 0.2, 0.55 * scale + 0.15, '#7fb069', 0);
    g.add(sprout);
    if (stage >= 2) {
      // 果實：作物顏色紙球
      const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.26 * scale, 10, 8), paperMaterial(def.color));
      fruit.position.y = 0.3 * scale + 0.15;
      fruit.castShadow = true;
      g.add(fruit);
      if (crop === 'sunflower') {
        const face = new THREE.Mesh(new THREE.CylinderGeometry(0.3 * scale, 0.3 * scale, 0.06, 12), paperMaterial('#8a5a3b'));
        face.rotation.x = Math.PI / 2.4;
        face.position.set(0, 0.55 * scale + 0.1, 0.12);
        g.add(face);
      }
    }
    // 出現彈跳（GSAP back.out：紙摺起嘅 overshoot）
    gsap.from(g.scale, { x: 0.2, y: 0.2, z: 0.2, duration: 0.45, ease: 'back.out(1.7)' });
  }

  setWetVisual(i, watered) {
    const plot = this.plots[i];
    if (!plot) return;
    gsap.to(plot.wetMat.material, { opacity: watered ? 0.55 : 0, duration: 0.4 });
  }

  chopTree(i) {
    const tree = this.trees[i];
    if (!tree) return;
    // 斬樹：樹冠左右搖（GSAP 彈簧式搖晃）
    gsap.fromTo(tree.userData.foliage.rotation, { z: 0 }, {
      z: 0.14, duration: 0.09, yoyo: true, repeat: 3, ease: 'sine.inOut',
      onComplete: () => { tree.userData.foliage.rotation.z = 0; },
    });
  }

  setTreeGone(i, gone) {
    const tree = this.trees[i];
    if (!tree) return;
    tree.userData.foliage.visible = !gone;
    if (gone) gsap.to(tree.scale, { x: 1, y: 0.55, z: 1, duration: 0.4, ease: 'power2.out' });
    else gsap.to(tree.scale, { x: 1, y: 1, z: 1, duration: 0.5, ease: 'back.out(1.7)' });
  }

  hopAnimal(type) {
    const g = this.animals[type];
    if (!g) return;
    gsap.to(g.position, { y: 0.35, duration: 0.18, yoyo: true, repeat: 1, ease: 'power2.out' });
  }

  setHouseLevel(level) {
    // Lv.2 加大、Lv.3 加露台（簡單放大 + 多一層）
    const s = level === 1 ? 1 : level === 2 ? 1.12 : 1.22;
    gsap.to(this.houseGroup.scale, { x: s, y: s, z: s, duration: 0.6, ease: 'back.out(1.4)' });
  }

  setBottleVisible(v) {
    this.bottleMesh.visible = v;
    if (v) {
      // 漂流瓶喺水面輕輕浮沉（GSAP yoyo）
      gsap.to(this.bottleMesh.position, { y: 0.45, duration: 1.4, yoyo: true, repeat: -1, ease: 'sine.inOut' });
      gsap.to(this.bottleMesh.rotation, { z: 0.25, duration: 1.8, yoyo: true, repeat: -1, ease: 'sine.inOut' });
    } else {
      gsap.killTweensOf(this.bottleMesh.position);
      gsap.killTweensOf(this.bottleMesh.rotation);
    }
  }

  // ---------- 天氣 / 時間 / 季節 ----------
  setTimeOfDay(hour) {
    this.timeOfDay = hour;
    const night = hour < 6 || hour >= 19;
    const dusk = (hour >= 17 && hour < 19) || (hour >= 5 && hour < 6);
    const phase = night ? 'night' : dusk ? 'dusk' : 'day';
    this.isNight = night;
    this._paintSky(phase);
    if (night) {
      // 夜晚：冷藍月光，窗同路燈暖黃
      this.sun.intensity = 0.35;
      this.sun.color.set('#9fb4dd');
      this.fill.intensity = 0.35;
      if (this.rim) this.rim.intensity = this.hd ? 0.08 : 0;
      this.windowMats.forEach((m) => { m.emissiveIntensity = 1.6; });
      if (this.lampMats) this.lampMats.forEach((m) => { m.emissiveIntensity = 2.2; });
      this.fireflies.visible = true;
      this.sunDisc.visible = false;
      this.sunCore.visible = false;
      this.moonDisc.visible = true;
      this.moonCore.visible = true;
      if (this.stars) this.stars.material.opacity = 0.9;
    } else if (dusk) {
      // 黃昏金光：暖橙主光、太陽貼近地平線
      this.sun.intensity = 1.5;
      this.sun.color.set('#ff9a5a');
      this.fill.intensity = 0.6;
      if (this.rim) this.rim.intensity = this.hd ? 0.22 : 0;
      this.windowMats.forEach((m) => { m.emissiveIntensity = 0.7; });
      if (this.lampMats) this.lampMats.forEach((m) => { m.emissiveIntensity = 1.2; });
      this.fireflies.visible = false;
      this.sunDisc.visible = true;
      this.sunCore.visible = true;
      this.sunDisc.position.set(-48, 7, -48);
      this.sunCore.position.set(-48, 7, -48);
      this.sunDisc.lookAt(0, 2, 0);
      this.sunCore.lookAt(0, 2, 0);
      this.moonDisc.visible = false;
      this.moonCore.visible = false;
      if (this.stars) this.stars.material.opacity = 0.25;
    } else {
      this.sun.intensity = 2.4;
      this.sun.color.set('#ffe3b3');
      this.fill.intensity = 0.9;
      if (this.rim) this.rim.intensity = this.hd ? 0.35 : 0;
      this.windowMats.forEach((m) => { m.emissiveIntensity = 0; });
      if (this.lampMats) this.lampMats.forEach((m) => { m.emissiveIntensity = 0; });
      this.fireflies.visible = false;
      this.sunDisc.visible = true;
      this.sunCore.visible = true;
      this.sunDisc.position.set(-42, 20, -42);
      this.sunCore.position.set(-42, 20, -42);
      this.sunDisc.lookAt(0, 2, 0);
      this.sunCore.lookAt(0, 2, 0);
      this.moonDisc.visible = false;
      this.moonCore.visible = false;
      if (this.stars) this.stars.material.opacity = 0;
    }
  }

  setWeather(condition) {
    this.isRaining = condition === 'rain' || condition === 'snow';
    this.rain.visible = this.isRaining;
    if (condition === 'rain') {
      this.rain.material.color.set('#bcd8e8');
    } else if (condition === 'snow') {
      this.rain.material.color.set('#ffffff');
    }
  }

  applySeason(key, instant = false) {
    this.seasonKey = key;
    const pal = SEASONS[key];
    // 四季飄落粒子（three.quarks）：花瓣 / 花粉 / 落葉 / 雪花
    if (this.effects) this.effects.setAmbient(key);
    if (instant) {
      // 直接換色（載入時用）
      this.grassMat.color.set(pal.grass);
      this._skyPhase = '';
      const h = this.timeOfDay ?? 8;
      this._paintSky(h < 6 || h >= 19 ? 'night' : (h >= 17 && h < 19) || (h >= 5 && h < 6) ? 'dusk' : 'day');
      if (this.leafMats) this.leafMats.forEach((m) => m.color.set(pal.leaf));
    } else {
      // GSAP 顏色漸變（季節切換動畫）
      const grassC = new THREE.Color(pal.grass);
      const skyC = new THREE.Color(pal.sky);
      gsap.to(this.grassMat.color, { r: grassC.r, g: grassC.g, b: grassC.b, duration: 1.2, ease: 'power2.inOut' });
      gsap.to(this.scene.background, { r: skyC.r, g: skyC.g, b: skyC.b, duration: 1.2 });
      gsap.to(this.scene.fog.color, { r: skyC.r, g: skyC.g, b: skyC.b, duration: 1.2 });
      if (this.leafMats) {
        this.leafMats.forEach((m) => {
          const c = new THREE.Color(pal.leaf);
          gsap.to(m.color, { r: c.r, g: c.g, b: c.b, duration: 1.2 });
        });
      }
    }
  }

  screenshot() {
    this._render();
    return this.renderer.domElement.toDataURL('image/png');
  }

  _render() {
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }

  // ---------- 主循環 ----------
  update(dt, input, state) {
    // 自行累積時間（唔依賴 THREE.Clock，避免 getDelta 冇叫過導致時間停咗）
    this._t = (this._t || 0) + dt;
    const t = this._t;
    // --- 玩家移動（鏡頭相對方向）---
    const camDir = new THREE.Vector3();
    this.camera.getWorldDirection(camDir);
    camDir.y = 0;
    camDir.normalize();
    const camRight = new THREE.Vector3().crossVectors(camDir, new THREE.Vector3(0, 1, 0));
    const move = new THREE.Vector3()
      .addScaledVector(camDir, input.y)
      .addScaledVector(camRight, input.x);
    this.moving = move.lengthSq() > 0.001;
    if (this.moving) {
      move.normalize();
      const p = this.player.position;
      const nx = p.x + move.x * PLAYER_SPEED * dt;
      const nz = p.z + move.z * PLAYER_SPEED * dt;
      if (this._canWalk(nx, nz)) {
        p.x = nx;
        p.z = nz;
      }
      // 轉向行緊嘅方向
      this.playerTargetRot = Math.atan2(move.x, move.z);
      this.walkPhase += dt * 11;
    }
    // 轉向平滑
    let dr = this.playerTargetRot - this.player.rotation.y;
    while (dr > Math.PI) dr -= Math.PI * 2;
    while (dr < -Math.PI) dr += Math.PI * 2;
    this.player.rotation.y += dr * Math.min(1, dt * 12);
    // 行路彈跳：squash + 擺手擺腳（papercraft：紙只繞摺線轉）
    const bob = this.moving ? Math.abs(Math.sin(this.walkPhase)) : 0;
    this.player.position.y = bob * 0.12;
    this.player.scale.y = 1 + (this.moving ? Math.sin(this.walkPhase * 2) * 0.03 : Math.sin(t * 2) * 0.012);
    const swing = this.moving ? Math.sin(this.walkPhase) * 0.7 : Math.sin(t * 2) * 0.06;
    this.armL.rotation.x = swing;
    this.armR.rotation.x = -swing;
    this.legL.rotation.x = -swing * 0.9;
    this.legR.rotation.x = swing * 0.9;

    // --- 鏡頭平滑跟隨（macro lens：向下 ~45°）---
    this.cameraDistance += (this.targetCameraDistance - this.cameraDistance) * Math.min(1, dt * 4);
    const d = this.cameraDistance;
    const desired = new THREE.Vector3(
      this.player.position.x + d * 0.55,
      d * 0.72,
      this.player.position.z + d * 0.55,
    );
    this.cameraPos.lerp(desired, Math.min(1, dt * 5));
    this.camera.position.copy(this.cameraPos);
    this.cameraTarget.lerp(new THREE.Vector3(this.player.position.x, 0.6, this.player.position.z), Math.min(1, dt * 6));
    this.camera.lookAt(this.cameraTarget);

    // --- 世界生命：雲飄、蝴蝶、煙、水紋、樹搖 ---
    this.clouds.forEach((c, i) => {
      c.position.x += dt * (0.25 + i * 0.06);
      if (c.position.x > 22) c.position.x = -22;
    });
    this.butterflies.forEach((b) => {
      const u = b.userData;
      const tt = t * 0.5 + u.seed;
      b.position.set(u.cx + Math.sin(tt) * 2.2, 1.1 + Math.sin(t * 1.7 + u.seed) * 0.35, u.cz + Math.cos(tt * 0.8) * 1.8);
      const flap = Math.sin(t * 14 + u.seed) * 0.9;
      u.wl.rotation.y = flap;
      u.wr.rotation.y = -flap;
    });
    this.smoke.forEach((puff, i) => {
      const cycle = ((t * 0.25 + i * 0.2) % 1);
      puff.position.set(
        this.chimneyTop.x + Math.sin(cycle * 5 + i) * 0.3,
        this.chimneyTop.y + cycle * 2.2,
        this.chimneyTop.z,
      );
      puff.material.opacity = 0.5 * (1 - cycle);
      puff.scale.setScalar(0.6 + cycle * 1.4);
    });
    this.waterTex.offset.y -= dt * 0.02;
    this.trees.forEach((tree, i) => {
      tree.userData.foliage.rotation.z = Math.sin(t * 0.9 + i * 1.3) * 0.02;
    });
    // 雨落
    if (this.rain.visible) {
      const pos = this.rain.geometry.attributes.position;
      for (let i = 0; i < pos.count; i += 2) {
        let y = pos.getY(i) - dt * 9;
        if (y < 0) y = 14;
        pos.setY(i, y);
        pos.setY(i + 1, y - 0.5);
      }
      pos.needsUpdate = true;
    }
    // 螢火蟲漂移
    if (this.fireflies.visible) {
      const pos = this.fireflies.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const s = this.fireflySeeds[i];
        pos.setX(i, pos.getX(i) + Math.sin(t * 0.7 + s) * dt * 0.4);
        pos.setY(i, pos.getY(i) + Math.cos(t * 0.9 + s) * dt * 0.25);
      }
      pos.needsUpdate = true;
      this.fireflies.material.opacity = 0.6 + Math.sin(t * 2.4) * 0.3;
    }
    // 雀仔盤旋
    this.birds.forEach((b) => {
      const u = b.userData;
      const a = t * u.speed + u.seed;
      b.position.set(Math.cos(a) * u.r, u.h + Math.sin(t * 0.8 + u.seed) * 0.5, Math.sin(a) * u.r);
      b.rotation.y = -a;
      const flap = Math.sin(t * 9 + u.seed) * 0.7;
      u.wl.rotation.z = flap;
      u.wr.rotation.z = -flap;
    });
    // 天台風箏輕輕搖（rooftop.js 暴露嘅 kiteGroup，幅度細，唔遮畫面）
    if (this.kiteGroup) {
      this.kiteGroup.rotation.z = 0.18 + Math.sin(t * 0.8) * 0.05;
      this.kiteGroup.rotation.x = -0.35 + Math.sin(t * 0.63) * 0.04;
      this.kiteGroup.position.y = 4.55 + Math.sin(t * 0.9) * 0.08;
    }
    // 風車葉片轉
    if (this.windmillBlades) this.windmillBlades.rotation.z += dt * 0.9;
    // 稻草人微微搖
    if (this.scarecrow) this.scarecrow.rotation.z = Math.sin(t * 0.8) * 0.03;
    // 雲影跟住雲飄
    this.clouds.forEach((c, i) => {
      const sh = this.cloudShadows[i];
      if (sh) { sh.position.x = c.position.x; sh.position.z = c.position.z + 3; }
    });
    // 裝飾樹搖曳
    this.decorTrees.forEach((tree, i) => {
      tree.userData.foliage.rotation.z = Math.sin(t * 0.9 + i * 1.7) * 0.025;
    });
    // 動物喺牧場慢慢散步
    Object.values(this.animals).forEach((g, ai) => {
      const u = g.userData;
      if (u.wait > 0) {
        u.wait -= dt;
      } else {
        const dx = u.tx - g.position.x;
        const dz = u.tz - g.position.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.1) {
          u.wait = 2 + Math.random() * 4;
          u.tx = THREE.MathUtils.clamp(u.home.x + (Math.random() - 0.5) * 3.4, 2.1, 7.0);
          u.tz = THREE.MathUtils.clamp(u.home.z + (Math.random() - 0.5) * 1.8, 9.2, 11.3);
        } else {
          const sp = 0.45;
          g.position.x += (dx / d) * sp * dt;
          g.position.z += (dz / d) * sp * dt;
          const targetRot = Math.atan2(dx, dz);
          let dr = targetRot - g.rotation.y;
          while (dr > Math.PI) dr -= Math.PI * 2;
          while (dr < -Math.PI) dr += Math.PI * 2;
          g.rotation.y += dr * Math.min(1, dt * 6);
        }
      }
      // 牛尾搖
      if (u.tail) u.tail.rotation.x = Math.sin(t * 1.6 + ai * 2) * 0.5;
    });
    // 村民企定定呼吸 + 間中望下四周
    Object.values(this.npcs).forEach((g) => {
      const u = g.userData;
      g.position.y = Math.sin(t * 1.8 + u.seed) * 0.03;
      g.rotation.y = Math.sin(t * 0.25 + u.seed) * 0.5;
    });
    // 主角企定嗰陣草帽輕輕搖
    if (this.hat && !this.moving) this.hat.rotation.z = Math.sin(t * 1.2) * 0.05;
    else if (this.hat) this.hat.rotation.z = 0;
    // three.quarks 粒子（爆發 + 四季飄落）
    if (this.effects) this.effects.update(dt);
    updateDetail(this, t); // 蘆葦搖擺 + 浮塵

    this._render();
  }

  _canWalk(x, z) {
    const m = 0.6;
    if (Math.abs(x) > HALF - m || Math.abs(z) > HALF - m) return false;
    // 河：x > 7.5 係水，木橋（z -1..1）先行得過
    if (x > 7.5 && !(z > -1.1 && z < 1.1)) return false;
    // 屋企
    if (x > -11 && x < -6 && z > -10.6 && z < -6.4) return false;
    // 井
    if (Math.hypot(x - 2.5, z + 8.8) < 1.1) return false;
    // 出貨箱
    if (Math.hypot(x + 4.2, z + 8.6) < 1.3) return false;
    // 風車
    if (Math.hypot(x - 2.5, z + 11) < 1.2) return false;
    return true;
  }
}

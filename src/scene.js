import * as THREE from 'three';
import gsap from 'gsap';
import { WORLD_SIZE, PLAYER_SPEED, SEASONS, CROPS } from './constants.js';
import { paperMaterial, makeCardboardTexture, makeWaterTexture, edgedBox, paperCylinder, crossCard, makeFaceTexture } from './paper.js';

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
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#fdf3e3');
    this.scene.fog = new THREE.Fog('#fdf3e3', 38, 70);

    this.camera = new THREE.PerspectiveCamera(28, 1, 0.1, 200);
    this.cameraPos = new THREE.Vector3(0, 14, 14);
    this.cameraTarget = new THREE.Vector3(0, 0, 0);

    this._setupLights();
    this._buildIsland();
    this._buildHouse();
    this._buildFarm();
    this._buildRiver();
    this._buildTrees();
    this._buildPen();
    this._buildProps();
    this._buildPlayer();
    this._buildSkyLife();
    this._buildRain();
    this._buildFireflies();

    this.resize();
    window.addEventListener('resize', () => this.resize());

    // 開場：鏡頭由遠掃入（GSAP timeline + power2.inOut）
    const intro = gsap.timeline();
    intro.from(this.cameraPos, { y: 26, duration: 1.6, ease: 'power2.inOut' });
  }

  _setupLights() {
    // 主光：暖色，由側面 45° 方位、50° 高度打入（papercraft law 3）
    this.sun = new THREE.DirectionalLight(0xffe3b3, 2.4);
    this.sun.position.set(14, 18, 8);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.left = -20;
    this.sun.shadow.camera.right = 20;
    this.sun.shadow.camera.top = 20;
    this.sun.shadow.camera.bottom = -20;
    this.sun.shadow.camera.far = 60;
    this.sun.shadow.bias = -0.002;
    this.scene.add(this.sun);

    // 前方補光：主光約 1/3，唔好等向鏡頭嘅卡片變灰
    this.fill = new THREE.HemisphereLight(0xfff6e0, 0xc9a06a, 0.9);
    this.scene.add(this.fill);
    this.ambient = new THREE.AmbientLight(0xffffff, 0.25);
    this.scene.add(this.ambient);
  }

  _buildIsland() {
    const island = new THREE.Group();
    // 草皮頂：稍大一圈，做出紙唇邊
    const grassMat = paperMaterial(SEASONS[this.seasonKey].grass, { repeat: [6, 6] });
    this.grassMat = grassMat;
    const top = new THREE.Mesh(new THREE.BoxGeometry(WORLD_SIZE + 0.6, 0.5, WORLD_SIZE + 0.6), grassMat);
    top.position.y = -0.25;
    top.receiveShadow = true;
    island.add(top);
    // 泥土層：瓦楞紙板剖面
    const dirtTex = makeCardboardTexture('#c9a06a');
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
    const roofMat = paperMaterial('#d96f5a');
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
      const plank = edgedBox(1.1, 0.14, 4.8, i % 2 ? '#c9a06a' : '#b98d5e');
      plank.position.set(8.4 + i * 1.05, 0.28 + Math.sin((i / 4) * Math.PI) * 0.25, 0);
      bridge.add(plank);
    }
    this.scene.add(bridge);
    // 釣魚碼頭
    const dock = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const plank = edgedBox(2.2, 0.14, 0.7, '#b98d5e');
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
  }

  _registerLeafMat(mat) {
    if (!this.leafMats) this.leafMats = [];
    this.leafMats.push(mat);
  }

  _buildPen() {
    // 牧場：右下角圍欄 + 3 隻動物
    const pen = new THREE.Group();
    const fenceMat = paperMaterial('#e8d9b0');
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
    } else if (type === 'sheep') {
      const wool = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), paperMaterial('#f6f1e6'));
      wool.position.y = 0.62;
      wool.scale.y = 0.85;
      wool.castShadow = true;
      g.add(wool);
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
      }
    }
    g.userData.baseY = 0;
    this.scene.add(g);
    this.animals[type] = g;
  }

  _buildProps() {
    // 出貨箱（木箱 + 旗）
    const ship = new THREE.Group();
    ship.position.set(-4.2, 0, -8.6);
    const box = edgedBox(1.7, 1.1, 1.7, '#c9a06a');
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
  }

  _buildPlayer() {
    // 主角：立體紙偶（~10 張卡拼成），由邊邊都睇得明
    const p = new THREE.Group();
    // 身：奶油色紙衣
    const body = edgedBox(0.62, 0.66, 0.42, '#f3e2c2');
    body.position.y = 0.62;
    p.add(body);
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
  }

  _buildRain() {
    // 細線狀紙絲雨：200 條幼線
    const positions = new Float32Array(200 * 2 * 3);
    for (let i = 0; i < 200; i++) {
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
    this.isNight = night;
    if (night) {
      this.sun.intensity = 0.35;
      this.sun.color.set('#9fb4dd');
      this.fill.intensity = 0.35;
      this.scene.background.set('#2b3245');
      this.scene.fog.color.set('#2b3245');
      this.windowMats.forEach((m) => { m.emissiveIntensity = 1.6; });
      this.fireflies.visible = true;
    } else if (dusk) {
      this.sun.intensity = 1.4;
      this.sun.color.set('#ffb27a');
      this.fill.intensity = 0.6;
      this.scene.background.set('#fbe3c8');
      this.scene.fog.color.set('#fbe3c8');
      this.windowMats.forEach((m) => { m.emissiveIntensity = 0.7; });
      this.fireflies.visible = false;
    } else {
      this.sun.intensity = 2.4;
      this.sun.color.set('#ffe3b3');
      this.fill.intensity = 0.9;
      this.scene.background.set(SEASONS[this.seasonKey].sky);
      this.scene.fog.color.set(SEASONS[this.seasonKey].sky);
      this.windowMats.forEach((m) => { m.emissiveIntensity = 0; });
      this.fireflies.visible = false;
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
    if (instant) {
      // 直接換色（載入時用）
      this.grassMat.color.set(pal.grass);
      this.scene.background.set(pal.sky);
      this.scene.fog.color.set(pal.sky);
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
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL('image/png');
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
    const camRight = new THREE.Vector3().crossVectors(camDir, new THREE.Vector3(0, 1, 0)).negate();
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

    this.renderer.render(this.scene, this.camera);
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
    return true;
  }
}

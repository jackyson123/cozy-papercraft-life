import * as THREE from 'three';
import {
  BatchedRenderer,
  ParticleSystem,
  ConstantValue,
  IntervalValue,
  ConstantColor,
  SphereEmitter,
  RectangleEmitter,
  ApplyForce,
  SizeOverLife,
  PiecewiseBezier,
  Bezier,
  RenderMode,
} from 'three.quarks';

// three.quarks 粒子特效（真係用咗個 library，唔係得個名）：
// - 爆發：收成 / 釣到魚 / 煮餸 / 升級 / 任務完成（SphereEmitter + 拋物線）
// - 四季飄落：春花瓣 / 夏花粉 / 秋落葉 / 冬雪花（RectangleEmitter + 向下力）
function makeSoftTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.7)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const BURST_DEFS = {
  harvest: { color: '#a8d35a', count: 26, speed: [2, 4.2], life: [0.5, 0.9], size: [0.12, 0.26] },
  catch: { color: '#6ec6e8', count: 34, speed: [2.5, 5], life: [0.5, 1], size: [0.12, 0.26] },
  cook: { color: '#ffffff', count: 18, speed: [0.4, 0.9], life: [0.9, 1.4], size: [0.16, 0.3], rise: true },
  upgrade: { color: '#f2c230', count: 40, speed: [2.5, 5.5], life: [0.6, 1.1], size: [0.12, 0.28] },
  quest: { color: '#f4a7b9', count: 48, speed: [3, 6], life: [0.7, 1.2], size: [0.12, 0.3] },
};

const AMBIENT_DEFS = {
  spring: { color: '#f4a7b9', rate: 7, size: [0.14, 0.24], life: [6, 9], fall: 1.4 },
  summer: { color: '#f2c230', rate: 5, size: [0.08, 0.14], life: [7, 10], fall: 0.9 },
  autumn: { color: '#e8703a', rate: 8, size: [0.16, 0.28], life: [6, 9], fall: 1.8 },
  winter: { color: '#ffffff', rate: 9, size: [0.1, 0.2], life: [7, 10], fall: 1.2 },
};

export class Effects {
  constructor(scene) {
    this.batch = new BatchedRenderer();
    scene.add(this.batch);
    this.softTex = makeSoftTexture();
    this.bursts = {};
    for (const [kind, def] of Object.entries(BURST_DEFS)) {
      const behaviors = [
        new ApplyForce(
          new THREE.Vector3(0, def.rise ? 1 : -1, 0),
          new ConstantValue(def.rise ? 1.2 : 4),
        ),
        new SizeOverLife(new PiecewiseBezier([
          [new Bezier(def.rise ? 0.4 : 1, def.rise ? 1 : 0.6, def.rise ? 1.3 : 0.25, def.rise ? 1.1 : 0), 0],
        ])),
      ];
      const ps = new ParticleSystem({
        duration: 1.4,
        looping: false,
        startLife: new IntervalValue(def.life[0], def.life[1]),
        startSpeed: new IntervalValue(def.speed[0], def.speed[1]),
        startSize: new IntervalValue(def.size[0], def.size[1]),
        startColor: new ConstantColor(new THREE.Vector4(
          parseInt(def.color.slice(1, 3), 16) / 255,
          parseInt(def.color.slice(3, 5), 16) / 255,
          parseInt(def.color.slice(5, 7), 16) / 255,
          1,
        )),
        maxParticle: 60,
        emissionBursts: [{ time: 0, count: new ConstantValue(def.count), cycle: 1, interval: 0.01, probability: 1 }],
        shape: new SphereEmitter({ radius: 0.15 }),
        material: new THREE.MeshBasicMaterial({ map: this.softTex, transparent: true, depthWrite: false }),
        renderMode: RenderMode.BillBoard,
        behaviors,
        worldSpace: true,
      });
      ps.emitter.position.set(0, -10, 0); // 收起喺島下面，唔用嗰陣唔會見到
      scene.add(ps.emitter);
      this.batch.addSystem(ps);
      ps.stop();
      this.bursts[kind] = ps;
    }
    // 四季飄落：四個系統，一次只開一個
    this.ambient = {};
    for (const [season, def] of Object.entries(AMBIENT_DEFS)) {
      const ps = new ParticleSystem({
        duration: 12,
        looping: true,
        startLife: new IntervalValue(def.life[0], def.life[1]),
        startSpeed: new IntervalValue(0.1, 0.4),
        startSize: new IntervalValue(def.size[0], def.size[1]),
        startColor: new ConstantColor(new THREE.Vector4(
          parseInt(def.color.slice(1, 3), 16) / 255,
          parseInt(def.color.slice(3, 5), 16) / 255,
          parseInt(def.color.slice(5, 7), 16) / 255,
          0.9,
        )),
        maxParticle: 90,
        emissionOverTime: new ConstantValue(def.rate),
        shape: new RectangleEmitter({ width: 28, height: 28 }),
        material: new THREE.MeshBasicMaterial({ map: this.softTex, transparent: true, depthWrite: false }),
        renderMode: RenderMode.BillBoard,
        behaviors: [
          new ApplyForce(new THREE.Vector3(0, -1, 0), new ConstantValue(def.fall)),
          new SizeOverLife(new PiecewiseBezier([[new Bezier(0.6, 1, 1, 0.7), 0]])),
        ],
        worldSpace: true,
      });
      // 水平鋪開喺小島上空（RectangleEmitter 預設係 XY 平面，轉 90° 變 XZ）
      ps.emitter.position.set(0, 10, 0);
      ps.emitter.rotation.x = Math.PI / 2;
      scene.add(ps.emitter);
      this.batch.addSystem(ps);
      ps.stop();
      this.ambient[season] = ps;
    }
    this.currentAmbient = null;
  }

  burst(kind, x, y = 1, z = 0) {
    const ps = this.bursts[kind];
    if (!ps) return;
    ps.emitter.position.set(x, y, z);
    ps.restart();
    ps.play();
  }

  setAmbient(season) {
    if (this.currentAmbient === season) return;
    if (this.currentAmbient && this.ambient[this.currentAmbient]) this.ambient[this.currentAmbient].stop();
    this.currentAmbient = season;
    const ps = this.ambient[season];
    if (ps) ps.play();
  }

  update(dt) {
    this.batch.update(dt);
  }
}

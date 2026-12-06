import { CROPS, FISH, ANIMALS, RECIPES, UPGRADES, SEASONS, BOTTLE_QUEUE_KEY, BOTTLE_SEED_MESSAGES, DAY_LENGTH_SEC, seasonForMonth, DAILY_TASKS, QUESTS, ACHIEVEMENTS, NPCS, rankForXp } from './constants.js';
import { gameState } from './state.js';
import { bus } from './eventbus.js';

const GIFT_SEED_MAP = { '向日葵種子': 'sunflower', '草莓種子': 'strawberry', '南瓜種子': 'pumpkin', '蘿蔔種子': 'radish' };

function visualStage(crop, growth) {
  if (!crop) return 0;
  const days = CROPS[crop].days;
  return Math.min(3, Math.round((growth / days) * 3));
}

function pickWeightedFish() {
  const total = FISH.reduce((s, f) => s + f.weight, 0);
  let r = Math.random() * total;
  for (const f of FISH) {
    r -= f.weight;
    if (r <= 0) return f;
  }
  return FISH[0];
}

export class Game {
  constructor(world) {
    this.world = world;
    this.state = gameState.get();
    this.fishing = { phase: 'idle', waitT: 0, biteT: 0, marker: 0, dir: 1, zone: [0.35, 0.65] };
    this._syncAllVisuals();
    this._applySeasonInstant();
    this._applyWeatherToWorld();
    this._checkDailyBottle();
    this._flushBottleQueue();
    this._ensureDailyTasks();
    this._noteSeasonSeen();
  }

  // ---------- 每日任務 / 主線 / 成就 / 經驗 ----------
  _todayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  _ensureDailyTasks() {
    const s = this.state;
    const today = this._todayStr();
    if (s.dailyTasks.date === today && s.dailyTasks.items.length === 3) return;
    // 按日期做種子，每日固定抽 3 個唔同任務
    const seedNum = Number(today.replace(/-/g, ''));
    let seed = seedNum;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const pool = [...DAILY_TASKS];
    const items = [];
    for (let i = 0; i < 3 && pool.length; i++) {
      const pick = pool.splice(Math.floor(rand() * pool.length), 1)[0];
      items.push({ id: pick.id, progress: 0, done: false, claimed: false });
    }
    s.dailyTasks = { date: today, items };
    gameState.touch();
  }

  _progressTask(kind, n = 1) {
    const s = this.state;
    let changed = false;
    for (const item of s.dailyTasks.items) {
      const def = DAILY_TASKS.find((t) => t.id === item.id);
      if (!def || def.kind !== kind || item.done) continue;
      item.progress = Math.min(def.target, item.progress + n);
      changed = true;
      if (item.progress >= def.target) {
        item.done = true;
        bus.emit('ui:toast', `每日任務完成：${def.name}！去任務版領獎 🎁`);
        bus.emit('game:sound', 'quest');
      }
    }
    if (changed) gameState.touch();
    this._progressQuest(kind, n);
  }

  _progressQuest(kind, n = 0) {
    const s = this.state;
    const q = QUESTS[s.questIdx];
    if (!q || q.kind !== kind) return;
    // 絕對值類：用現有數值做進度；其他類：累加
    if (kind === 'earn') s.questProgress = s.totalEarned;
    else if (kind === 'house') s.questProgress = s.upgrades.house;
    else if (kind === 'fishKinds') s.questProgress = Object.keys(s.fishBook).length;
    else s.questProgress += n;
    if (s.questProgress >= q.target) {
      s.questIdx += 1;
      s.questProgress = 0;
      gameState.addCoins(q.reward);
      if (q.rewardSeeds) for (const [seed, count] of Object.entries(q.rewardSeeds)) gameState.addSeeds(seed, count);
      this.addXp(50);
      bus.emit('game:questDone', q);
      bus.emit('game:sound', 'quest');
      this.checkAchievements();
      gameState.touch();
    } else {
      gameState.touch();
    }
  }

  claimDailyTask(id) {
    const s = this.state;
    const item = s.dailyTasks.items.find((t) => t.id === id);
    const def = DAILY_TASKS.find((t) => t.id === id);
    if (!item || !def || !item.done || item.claimed) return false;
    item.claimed = true;
    gameState.addCoins(def.reward);
    this.addXp(20);
    gameState.touch();
    bus.emit('ui:toast', `領取咗 ${def.reward} 金幣獎勵 🪙`);
    bus.emit('game:sound', 'coin');
    return true;
  }

  addXp(n) {
    const s = this.state;
    const before = rankForXp(s.xp).rank.name;
    s.xp += n;
    const after = rankForXp(s.xp).rank.name;
    gameState.touch();
    bus.emit('game:xp', s.xp);
    if (after !== before) {
      bus.emit('game:levelup', { rank: after, xp: s.xp });
      bus.emit('game:sound', 'levelup');
    }
  }

  checkAchievements() {
    const s = this.state;
    const has = (id) => !!s.achievements[id];
    const conds = {
      'first-harvest': s.stats.harvests >= 1,
      'harvest-10': s.stats.harvests >= 10,
      'fish-1': s.stats.fishCaught >= 1,
      'fish-10': s.stats.fishCaught >= 10,
      'fish-all': Object.keys(s.fishBook).length >= 6,
      'cook-1': s.stats.dishesCooked >= 1,
      'cook-all': Object.keys(s.dishes).length >= 4,
      'earn-500': s.totalEarned >= 500,
      'earn-2000': s.totalEarned >= 2000,
      'bottle-1': s.bottlesOpened >= 1,
      'friend-1': Object.values(s.npcAffinity).some((v) => v >= 60),
      'seasons-4': s.seasonsSeen.length >= 4,
      'day-7': s.day >= 7,
      'quest-all': s.questIdx >= QUESTS.length,
    };
    for (const a of ACHIEVEMENTS) {
      if (!has(a.id) && conds[a.id]) {
        s.achievements[a.id] = true;
        this.addXp(30);
        bus.emit('game:achievement', a);
        bus.emit('game:sound', 'achievement');
      }
    }
    gameState.touch();
  }

  _noteSeasonSeen() {
    const s = this.state;
    if (!s.seasonsSeen.includes(s.season)) {
      s.seasonsSeen.push(s.season);
      gameState.touch();
      this.checkAchievements();
    }
  }

  // ---------- 村民 NPC ----------
  giftNpc(npcId, itemId) {
    const s = this.state;
    const npc = NPCS[npcId];
    if (!npc || (s.inventory[itemId] || 0) <= 0) return false;
    gameState.addItem(itemId, -1);
    const before = s.npcAffinity[npcId] || 0;
    const after = Math.min(100, before + 10);
    s.npcAffinity[npcId] = after;
    s.stats.giftsGiven += 1;
    this.addXp(10);
    this._progressTask('gift');
    // 親密度里程碑：第一次到 30 / 60 / 100 有回禮
    let bonus = null;
    if (before < 30 && after >= 30) { gameState.addSeeds('sunflower', 2); bonus = '向日葵種子 ×2'; }
    else if (before < 60 && after >= 60) { gameState.addCoins(80); bonus = '80 金幣'; }
    else if (before < 100 && after >= 100) { gameState.addCoins(200); bonus = '200 金幣'; }
    gameState.touch();
    this.checkAchievements();
    bus.emit('game:sound', 'gift');
    bus.emit('ui:toast', bonus ? `${npc.name}好開心！回禮：${bonus} 💛` : `${npc.name}好鍾意你送嘅禮物！親密度 +10 💛`);
    return true;
  }

  npcQuestAvailable(npcId) {
    return this.state.npcQuestDay[npcId] !== this._todayStr();
  }

  doNpcQuest(npcId) {
    const s = this.state;
    const npc = NPCS[npcId];
    if (!npc || !this.npcQuestAvailable(npcId)) return false;
    const q = npc.quest;
    if ((s.inventory[q.need] || 0) < q.count) {
      bus.emit('ui:toast', `仲差 ${q.count - (s.inventory[q.need] || 0)} 個，搵齊再嚟啦`);
      return false;
    }
    gameState.addItem(q.need, -q.count);
    gameState.addCoins(q.rewardCoins);
    if (q.rewardSeeds) for (const [seed, count] of Object.entries(q.rewardSeeds)) gameState.addSeeds(seed, count);
    s.npcQuestDay[npcId] = this._todayStr();
    this.addXp(25);
    gameState.touch();
    bus.emit('game:sound', 'quest');
    bus.emit('ui:toast', `${npc.name}：多謝你！賺咗 ${q.rewardCoins} 金幣 💛`);
    return true;
  }

  // ---------- 時間 / 日夜 ----------
  update(dt) {
    const s = this.state;
    s.timeOfDay += dt * (24 / DAY_LENGTH_SEC);
    if (s.timeOfDay >= 24) this.newDay();
    this._tickFishing(dt);
    // 夜晚 / 日頭光效（現實同步開咗就跟現實）
    const hour = s.weatherSync ? (s.weather.isDay ? 13 : 21) : s.timeOfDay;
    this.world.setTimeOfDay(hour);
    bus.emit('game:clock', { day: s.day, time: s.timeOfDay });
  }

  newDay() {
    const s = this.state;
    s.day += 1;
    s.timeOfDay = 6;
    // 農作物：淋過水先會生長
    s.plots.forEach((p, i) => {
      if (p.crop) {
        if (p.watered) {
          p.stage += 1;
          this.world.setCropVisual(i, p.crop, visualStage(p.crop, p.stage));
        }
        p.watered = false;
        this.world.setWetVisual(i, false);
      }
    });
    // 樹再生
    s.trees.forEach((t, i) => {
      if (t.regrowDays > 0) {
        t.regrowDays -= 1;
        if (t.regrowDays <= 0) this.world.setTreeGone(i, false);
      }
    });
    // 落雨自動淋水（現實同步開咗 + 真係落雨）
    if (s.weatherSync && s.weather.condition === 'rain') this.waterAll(true);
    gameState.touch();
    this._checkDailyBottle();
    this._ensureDailyTasks();
    this.checkAchievements();
    bus.emit('game:newday', s.day);
    bus.emit('ui:toast', `第 ${s.day} 天開始喇 ☀️`);
  }

  sleep() {
    // 瞓覺：直接跳去聽朝 6 點
    this.newDay();
    bus.emit('game:sound', 'sleep');
  }

  // ---------- 農田 ----------
  plant(plotIdx, cropId) {
    const s = this.state;
    const p = s.plots[plotIdx];
    if (!p || p.crop) return false;
    if ((s.seeds[cropId] || 0) <= 0) {
      bus.emit('ui:toast', '冇呢隻種子喇，去商店買啲啦 🌱');
      return false;
    }
    s.seeds[cropId] -= 1;
    p.crop = cropId;
    p.stage = 0;
    p.watered = false;
    this.world.setCropVisual(plotIdx, cropId, 0);
    gameState.touch();
    this._progressTask('plant');
    this.addXp(5);
    bus.emit('game:plots', s.plots);
    bus.emit('game:sound', 'plant');
    return true;
  }

  water(plotIdx) {
    const s = this.state;
    const p = s.plots[plotIdx];
    if (!p || !p.crop || p.watered) return false;
    p.watered = true;
    this.world.setWetVisual(plotIdx, true);
    gameState.touch();
    this._progressTask('water');
    bus.emit('game:sound', 'water');
    return true;
  }

  waterAll(silent = false) {
    const s = this.state;
    let n = 0;
    s.plots.forEach((p, i) => {
      if (p.crop && !p.watered) {
        p.watered = true;
        this.world.setWetVisual(i, true);
        n += 1;
      }
    });
    if (n > 0) {
      gameState.touch();
      this._progressTask('water', n);
      if (!silent) bus.emit('ui:toast', `淋咗 ${n} 格田 💧`);
    }
    return n;
  }

  harvest(plotIdx) {
    const s = this.state;
    const p = s.plots[plotIdx];
    if (!p || !p.crop) return false;
    if (p.stage < CROPS[p.crop].days) {
      bus.emit('ui:toast', '未熟得食住，等多陣啦 🌱');
      return false;
    }
    const cropId = p.crop;
    gameState.addItem(cropId, 1);
    p.crop = null;
    p.stage = 0;
    p.watered = false;
    this.world.setCropVisual(plotIdx, null, 0);
    this.world.setWetVisual(plotIdx, false);
    s.stats.harvests += 1;
    this._progressTask('harvest');
    this.addXp(10);
    this.checkAchievements();
    bus.emit('game:harvest', { crop: cropId });
    bus.emit('game:sound', 'harvest');
    return true;
  }

  // ---------- 釣魚 ----------
  startFishing() {
    if (this.fishing.phase !== 'idle') return;
    this.fishing.phase = 'waiting';
    this.fishing.waitT = 1.5 + Math.random() * 2;
    bus.emit('game:fishing', { phase: 'waiting' });
    bus.emit('game:sound', 'cast');
  }

  pullRod() {
    const f = this.fishing;
    if (f.phase === 'waiting') {
      // 太心急：嚇走條魚
      f.phase = 'idle';
      bus.emit('game:fishing', { phase: 'escaped', reason: 'too-early' });
      return;
    }
    if (f.phase !== 'bite') return;
    if (f.marker >= f.zone[0] && f.marker <= f.zone[1]) {
      const fish = pickWeightedFish();
      const s = this.state;
      s.fishBook[fish.id] = (s.fishBook[fish.id] || 0) + 1;
      gameState.addItem(fish.id, 1);
      s.stats.fishCaught += 1;
      this._progressTask('fish');
      this._progressQuest('fishKinds');
      this.addXp(20);
      this.checkAchievements();
      f.phase = 'idle';
      bus.emit('game:fishing', { phase: 'caught', fish });
      bus.emit('game:caught', fish);
      bus.emit('game:sound', 'catch');
    } else {
      f.phase = 'idle';
      bus.emit('game:fishing', { phase: 'escaped', reason: 'missed' });
    }
  }

  _tickFishing(dt) {
    const f = this.fishing;
    if (f.phase === 'waiting') {
      f.waitT -= dt;
      if (f.waitT <= 0) {
        f.phase = 'bite';
        f.biteT = 2.6;
        f.marker = 0.1;
        f.dir = 1;
        f.zone = [0.3 + Math.random() * 0.3, 0.3 + Math.random() * 0.3 + 0.3];
        bus.emit('game:fishing', { phase: 'bite' });
        bus.emit('game:sound', 'bite');
      }
    } else if (f.phase === 'bite') {
      f.biteT -= dt;
      f.marker += f.dir * dt * 0.9;
      if (f.marker > 1) { f.marker = 1; f.dir = -1; }
      if (f.marker < 0) { f.marker = 0; f.dir = 1; }
      bus.emit('game:fishing:tick', { marker: f.marker, zone: f.zone, left: f.biteT });
      if (f.biteT <= 0) {
        f.phase = 'idle';
        bus.emit('game:fishing', { phase: 'escaped', reason: 'timeout' });
      }
    }
  }

  // ---------- 伐木 ----------
  chopTree(i) {
    const s = this.state;
    const t = s.trees[i];
    if (!t || t.regrowDays > 0) return false;
    const oneHit = s.upgrades.axe >= 2;
    t.hits += oneHit ? 3 : 1;
    this.world.chopTree(i);
    bus.emit('game:sound', 'chop');
    if (t.hits >= 3) {
      t.hits = 0;
      t.regrowDays = 2;
      gameState.addItem('wood', 3);
      s.stats.treesChopped += 1;
      this._progressTask('chop');
      this.world.setTreeGone(i, true);
      bus.emit('ui:toast', '斬到 3 份木材 🪵');
    }
    gameState.touch();
    return true;
  }

  // ---------- 動物 ----------
  feedAnimal(type, idx = 0) {
    const s = this.state;
    const list = s.animals[type];
    if (!list || !list[idx]) return false;
    const a = list[idx];
    if (a.fed) {
      bus.emit('ui:toast', '佢已經食飽喇，等佢慢慢消化 🐾');
      return false;
    }
    if (!gameState.addCoins(-ANIMALS[type].feedPrice)) {
      bus.emit('ui:toast', '金幣唔夠買飼料 💰');
      return false;
    }
    a.fed = true;
    a.productAt = Date.now() + ANIMALS[type].cooldownSec * 1000;
    this.world.hopAnimal(type);
    gameState.touch();
    this._progressTask('feed');
    bus.emit('game:sound', 'feed');
    return true;
  }

  collectAnimal(type, idx = 0) {
    const s = this.state;
    const a = s.animals[type]?.[idx];
    if (!a || !a.fed || Date.now() < a.productAt) return false;
    const productKey = type === 'chicken' ? 'egg' : type === 'sheep' ? 'wool' : 'milk';
    gameState.addItem(productKey, 1);
    a.fed = false;
    a.productAt = 0;
    this.world.hopAnimal(type);
    bus.emit('ui:toast', `收到 1 個${ANIMALS[type].product} ${ANIMALS[type].productEmoji}`);
    bus.emit('game:sound', 'collect');
    return true;
  }

  buyAnimal(type) {
    const s = this.state;
    const max = s.upgrades.ranch >= 2 ? 2 : 1;
    if ((s.animals[type] || []).length >= max) {
      bus.emit('ui:toast', '牧場滿喇，先升級牧場啦 🐾');
      return false;
    }
    const price = type === 'chicken' ? 50 : type === 'sheep' ? 80 : 120;
    if (!gameState.addCoins(-price)) {
      bus.emit('ui:toast', '金幣唔夠 💰');
      return false;
    }
    s.animals[type].push({ fed: false, productAt: 0 });
    gameState.touch();
    bus.emit('game:animals', s.animals);
    bus.emit('ui:toast', `新成員加入：${ANIMALS[type].name} ${ANIMALS[type].emoji}`);
    return true;
  }

  // ---------- 烹飪 ----------
  cook(recipeId) {
    const s = this.state;
    const r = RECIPES[recipeId];
    if (!r) return false;
    if (s.upgrades.house < r.houseLevel) {
      bus.emit('ui:toast', `要小屋 Lv.${r.houseLevel} 先煮到呢味餸 🏠`);
      return false;
    }
    for (const [item, n] of Object.entries(r.needs)) {
      if ((s.inventory[item] || 0) < n) {
        bus.emit('ui:toast', '材料唔夠，睇下仲差咩 🧺');
        return false;
      }
    }
    for (const [item, n] of Object.entries(r.needs)) gameState.addItem(item, -n);
    gameState.addItem(recipeId, 1);
    s.dishes[recipeId] = (s.dishes[recipeId] || 0) + 1;
    s.stats.dishesCooked += 1;
    this._progressTask('cook');
    this.addXp(15);
    this.checkAchievements();
    bus.emit('ui:toast', `煮好喇：${r.name} ${r.emoji}`);
    bus.emit('game:sound', 'cook');
    return true;
  }

  // ---------- 買賣 / 升級 ----------
  priceOf(id) {
    if (CROPS[id]) return CROPS[id].sellPrice;
    const fish = FISH.find((f) => f.id === id);
    if (fish) return fish.price;
    if (RECIPES[id]) return RECIPES[id].sellPrice;
    if (id === 'egg') return ANIMALS.chicken.sellPrice;
    if (id === 'wool') return ANIMALS.sheep.sellPrice;
    if (id === 'milk') return ANIMALS.cow.sellPrice;
    if (id === 'wood') return 8;
    return 0;
  }

  sellItem(id, n = 1) {
    const s = this.state;
    const have = s.inventory[id] || 0;
    const count = n === 'all' ? have : Math.min(n, have);
    if (count <= 0) return false;
    const total = this.priceOf(id) * count;
    gameState.addItem(id, -count);
    gameState.addCoins(total);
    this._progressTask('earn', total);
    this._progressQuest('earn');
    this.checkAchievements();
    bus.emit('ui:toast', `賣咗 ${count} 個，賺咗 ${total} 金幣 🪙`);
    bus.emit('game:sound', 'coin');
    return true;
  }

  buySeed(id) {
    const s = this.state;
    const price = CROPS[id].seedPrice;
    if (!gameState.addCoins(-price)) {
      bus.emit('ui:toast', '金幣唔夠 💰');
      return false;
    }
    gameState.addSeeds(id, 1);
    return true;
  }

  buyUpgrade(id) {
    const s = this.state;
    const u = UPGRADES[id];
    if (!u) return false;
    if (id === 'house2' && s.upgrades.house >= 2) return false;
    if (id === 'house3' && s.upgrades.house >= 3) return false;
    if (id === 'can2' && s.upgrades.can >= 2) return false;
    if (id === 'axe2' && s.upgrades.axe >= 2) return false;
    if (id === 'ranch2' && s.upgrades.ranch >= 2) return false;
    if (id === 'house3' && s.upgrades.house < 2) {
      bus.emit('ui:toast', '要先升 Lv.2 🏠');
      return false;
    }
    if (!gameState.addCoins(-u.cost)) {
      bus.emit('ui:toast', '金幣唔夠 💰');
      return false;
    }
    if (id === 'house2') { s.upgrades.house = 2; this.world.setHouseLevel(2); }
    if (id === 'house3') { s.upgrades.house = 3; this.world.setHouseLevel(3); }
    if (id === 'can2') s.upgrades.can = 2;
    if (id === 'axe2') s.upgrades.axe = 2;
    if (id === 'ranch2') s.upgrades.ranch = 2;
    gameState.touch();
    this._progressQuest('house');
    bus.emit('ui:toast', `升級成功：${u.name} ✨`);
    bus.emit('game:sound', 'upgrade');
    return true;
  }

  // ---------- 天氣同步 ----------
  async fetchWeather() {
    const s = this.state;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const r = await fetch('/api/weather', { signal: controller.signal });
      clearTimeout(timer);
      if (!r.ok) throw new Error('weather api failed');
      const data = await r.json();
      s.weather = {
        condition: data.condition || 'clear',
        temperature: data.temperature ?? null,
        isDay: data.isDay !== false,
        source: data.source || 'api',
      };
    } catch {
      // 離線：本地模擬（按季節 + 時間）
      const now = new Date();
      const month = now.getMonth() + 1;
      const roll = (now.getDate() * 37 + month * 11) % 100;
      let condition = 'clear';
      if (month >= 5 && month <= 9) condition = roll < 35 ? 'rain' : roll < 60 ? 'cloudy' : 'clear';
      else condition = roll < 20 ? 'rain' : roll < 50 ? 'cloudy' : 'clear';
      s.weather = { condition, temperature: null, isDay: now.getHours() >= 6 && now.getHours() < 18, source: 'local' };
    }
    gameState.touch();
    this._applyWeatherToWorld();
    bus.emit('game:weather', s.weather);
    return s.weather;
  }

  setWeatherSync(on) {
    this.state.weatherSync = on;
    gameState.touch();
    if (on) this.fetchWeather();
    else this._applyWeatherToWorld();
    bus.emit('game:weatherSync', on);
  }

  _applyWeatherToWorld() {
    const s = this.state;
    if (s.weatherSync) {
      this.world.setWeather(s.weather.condition);
      if (s.weather.condition === 'rain') this.waterAll(true);
    } else {
      this.world.setWeather('clear');
    }
  }

  // ---------- 漂流瓶 ----------
  _checkDailyBottle() {
    const s = this.state;
    this.world.setBottleVisible(s.bottleOpenedDay !== s.day);
  }

  async openBottle() {
    const s = this.state;
    if (s.bottleOpenedDay === s.day) return null;
    let msg = null;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      const r = await fetch('/api/bottles', { signal: controller.signal });
      clearTimeout(timer);
      if (r.ok) msg = await r.json();
    } catch { /* 離線用本地訊息 */ }
    if (!msg) {
      const text = BOTTLE_SEED_MESSAGES[Math.floor(Math.random() * BOTTLE_SEED_MESSAGES.length)];
      msg = { text, gift: Math.random() < 0.25 ? '向日葵種子' : null, source: 'local' };
    }
    s.bottleOpenedDay = s.day;
    s.bottlesOpened += 1;
    if (msg.gift && GIFT_SEED_MAP[msg.gift]) {
      gameState.addSeeds(GIFT_SEED_MAP[msg.gift], 1);
      bus.emit('ui:toast', `漂流瓶入面有禮物：${msg.gift} 🎁`);
    }
    gameState.touch();
    this._progressTask('bottle');
    this.checkAchievements();
    this.world.setBottleVisible(false);
    bus.emit('game:sound', 'bottle');
    return msg;
  }

  async sendBottle(text) {
    const clean = String(text || '').trim().slice(0, 200);
    if (!clean) return false;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      const r = await fetch('/api/bottles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: clean }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!r.ok) throw new Error('post failed');
      await this._flushBottleQueue();
      return true;
    } catch {
      // 離線：排入隊列，下次再試
      try {
        const q = JSON.parse(localStorage.getItem(BOTTLE_QUEUE_KEY) || '[]');
        q.push(clean);
        localStorage.setItem(BOTTLE_QUEUE_KEY, JSON.stringify(q.slice(-20)));
      } catch { /* ignore */ }
      return true; // 本地已收起，唔當失敗
    }
  }

  async _flushBottleQueue() {
    try {
      const q = JSON.parse(localStorage.getItem(BOTTLE_QUEUE_KEY) || '[]');
      if (!q.length) return;
      const rest = [];
      for (const text of q) {
        try {
          const r = await fetch('/api/bottles', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text }),
          });
          if (!r.ok) rest.push(text);
        } catch {
          rest.push(text);
        }
      }
      localStorage.setItem(BOTTLE_QUEUE_KEY, JSON.stringify(rest));
    } catch { /* ignore */ }
  }

  // ---------- 明信片存檔 ----------
  capturePostcard() {
    const shot = this.world.screenshot();
    const s = this.state;
    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 900;
    const ctx = canvas.getContext('2d');
    const img = new Image();
    return new Promise((resolve) => {
      img.onload = () => {
        // 奶油紙底 + 相片
        ctx.fillStyle = '#f6ead2';
        ctx.fillRect(0, 0, 900, 900);
        const scale = Math.max(900 / img.width, 700 / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (900 - w) / 2, 40 + (700 - h) / 2, w, h);
        // 郵戳：圓形印
        ctx.strokeStyle = '#c65a4a';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(770, 130, 62, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(770, 130, 48, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#c65a4a';
        ctx.font = 'bold 26px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('悠閒人生', 770, 122);
        ctx.font = '20px sans-serif';
        ctx.fillText(`第 ${s.day} 天`, 770, 152);
        // 底字
        ctx.fillStyle = '#5b4632';
        ctx.font = 'bold 34px sans-serif';
        ctx.fillText('悠閒人生 · Cozy Papercraft Life', 450, 810);
        ctx.font = '24px sans-serif';
        ctx.fillStyle = '#8a7a5a';
        const seasonName = SEASONS[s.season].name;
        ctx.fillText(`第 ${s.day} 天 · ${seasonName} · ${s.coins} 金幣`, 450, 852);
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = () => resolve(shot);
      img.src = shot;
    });
  }

  encodeSave() {
    const json = JSON.stringify(this.state);
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  decodeSave(code) {
    try {
      const b64 = code.replace(/-/g, '+').replace(/_/g, '/');
      const bin = atob(b64);
      const bytes = new Uint8Array([...bin].map((c) => c.charCodeAt(0)));
      const json = new TextDecoder().decode(bytes);
      const data = JSON.parse(json);
      if (typeof data.coins !== 'number' || !Array.isArray(data.plots)) return false;
      gameState.state = { ...gameState.state, ...data };
      this.state = gameState.get();
      gameState.save();
      this._syncAllVisuals();
      this._applySeasonInstant();
      this._applyWeatherToWorld();
      return true;
    } catch {
      return false;
    }
  }

  // ---------- 季節 ----------
  setSeason(key, manual = true) {
    const s = this.state;
    s.season = key;
    if (manual) s.seasonOverride = key;
    gameState.touch();
    this.world.applySeason(key);
    this._noteSeasonSeen();
    bus.emit('game:season', key);
  }

  autoSeason() {
    const s = this.state;
    s.seasonOverride = null;
    const key = seasonForMonth(new Date().getMonth() + 1);
    this.setSeason(key, false);
  }

  // ---------- 視覺同步 ----------
  _syncAllVisuals() {
    const s = this.state;
    s.plots.forEach((p, i) => {
      this.world.setCropVisual(i, p.crop, visualStage(p.crop, p.stage));
      this.world.setWetVisual(i, p.watered);
    });
    s.trees.forEach((t, i) => this.world.setTreeGone(i, t.regrowDays > 0));
    this.world.setHouseLevel(s.upgrades.house);
  }

  _applySeasonInstant() {
    this.world.applySeason(this.state.season, true);
  }
}

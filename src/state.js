import { SAVE_KEY, CROPS, ANIMALS, seasonForMonth } from './constants.js';
import { bus } from './eventbus.js';

// GameState 單例 — 全部遊戲狀態集中喺呢度（threejs-game-skills 模式）
// 每次改動自動寫入 localStorage，reload 唔會唔見。
export function defaultState() {
  return {
    coins: 100,
    day: 1,
    timeOfDay: 8, // 0–24，朝早 8 點開始
    season: seasonForMonth(new Date().getMonth() + 1),
    seasonOverride: null, // 手動揀季節時用
    inventory: { wood: 0 },
    seeds: { radish: 3, strawberry: 2, pumpkin: 1, sunflower: 2 },
    // 12 格農田：{ crop: null|'radish'|..., stage: 0–3, watered: false }
    plots: Array.from({ length: 12 }, () => ({ crop: null, stage: 0, watered: false })),
    // 5 棵樹：{ hits: 0, regrowDays: 0 }
    trees: Array.from({ length: 5 }, () => ({ hits: 0, regrowDays: 0 })),
    // 動物：每種一隻起步 { fed: false, productAt: 0 (時間戳) }
    animals: {
      chicken: [{ fed: false, productAt: 0 }],
      sheep: [{ fed: false, productAt: 0 }],
      cow: [{ fed: false, productAt: 0 }],
    },
    fishBook: {}, // { fishId: count }
    dishes: {},
    upgrades: { house: 1, can: 1, axe: 1, ranch: 1 },
    weatherSync: false,
    weather: { condition: 'clear', temperature: 26, isDay: true, source: 'local' },
    bottleOpenedDay: 0, // 邊一日拎過漂流瓶
    bottlesOpened: 0,
    totalEarned: 0,
    muted: false,
    seenPostcard: false,
    // v1.1 新增（舊存檔冇呢啲欄位，load() 會用預設值補齊）
    xp: 0,
    achievements: {}, // { achievementId: true }
    stats: { harvests: 0, fishCaught: 0, dishesCooked: 0, treesChopped: 0, giftsGiven: 0 },
    dailyTasks: { date: '', items: [] }, // { id, progress, done, claimed }
    questIdx: 0, // 主線做到第幾個
    questProgress: 0,
    npcAffinity: {}, // { npcId: 0–100 }
    npcQuestDay: {}, // { npcId: 'YYYY-MM-DD' } 每日可幫一次
    seasonsSeen: [],
    musicOn: true,
    ambienceOn: true, // 環境音（風／雀／蟲／雨，WebAudio 程序生成）
  };
}

class GameState {
  constructor() {
    this.state = defaultState();
    this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      this.state = { ...defaultState(), ...data };
      // 補齊新版本可能新增嘅欄位
      if (!this.state.plots || this.state.plots.length !== 12) this.state.plots = defaultState().plots;
      if (!this.state.trees || this.state.trees.length !== 5) this.state.trees = defaultState().trees;
      // 巢狀物件要深合併，唔好等舊存檔漏咗新 key 就 undefined
      const d = defaultState();
      this.state.stats = { ...d.stats, ...(data.stats || {}) };
      this.state.achievements = data.achievements || {};
      this.state.npcAffinity = data.npcAffinity || {};
      this.state.npcQuestDay = data.npcQuestDay || {};
      this.state.dailyTasks = data.dailyTasks && Array.isArray(data.dailyTasks.items) ? data.dailyTasks : d.dailyTasks;
      if (!Array.isArray(this.state.seasonsSeen)) this.state.seasonsSeen = d.seasonsSeen;
      if (typeof this.state.xp !== 'number') this.state.xp = 0;
      if (typeof this.state.questIdx !== 'number') this.state.questIdx = 0;
      if (typeof this.state.questProgress !== 'number') this.state.questProgress = 0;
      if (typeof this.state.musicOn !== 'boolean') this.state.musicOn = true;
      if (typeof this.state.ambienceOn !== 'boolean') this.state.ambienceOn = true;
    } catch {
      this.state = defaultState();
    }
  }

  save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.state));
    } catch { /* 儲存空間滿咗都唔好彈錯 */ }
  }

  reset() {
    this.state = defaultState();
    this.save();
    bus.emit('game:reset');
  }

  get() {
    return this.state;
  }

  // 改錢：正數加、負數扣；唔夠錢扣唔到，return false
  addCoins(n) {
    const s = this.state;
    if (n < 0 && s.coins + n < 0) return false;
    s.coins += n;
    if (n > 0) s.totalEarned += n;
    this.save();
    bus.emit('game:coins', s.coins);
    return true;
  }

  addItem(id, n = 1) {
    const s = this.state;
    s.inventory[id] = (s.inventory[id] || 0) + n;
    if (s.inventory[id] <= 0) delete s.inventory[id];
    this.save();
    bus.emit('game:inventory', s.inventory);
  }

  addSeeds(id, n = 1) {
    const s = this.state;
    s.seeds[id] = (s.seeds[id] || 0) + n;
    this.save();
    bus.emit('game:seeds', s.seeds);
  }

  touch() {
    this.save();
  }
}

export const gameState = new GameState();

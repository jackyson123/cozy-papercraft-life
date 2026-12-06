// 全部遊戲數值集中喺呢度（threejs-game-skills：Constants 模式）
export const SAVE_KEY = 'cozy-papercraft-life-save-v1';
export const BOTTLE_QUEUE_KEY = 'cozy-papercraft-life-bottle-queue';
export const WORLD_SIZE = 26; // 小島邊長（單位）
export const DAY_LENGTH_SEC = 240; // 現實 240 秒 = 遊戲一日
export const PLAYER_SPEED = 6.5;

export const CROPS = {
  radish: { name: '蘿蔔', emoji: '🥕', days: 2, seedPrice: 10, sellPrice: 25, color: '#e8703a', sprout: '#7fb069' },
  strawberry: { name: '草莓', emoji: '🍓', days: 3, seedPrice: 15, sellPrice: 40, color: '#e84a6f', sprout: '#7fb069' },
  pumpkin: { name: '南瓜', emoji: '🎃', days: 4, seedPrice: 20, sellPrice: 60, color: '#f08c1e', sprout: '#6a994e' },
  sunflower: { name: '向日葵', emoji: '🌻', days: 3, seedPrice: 12, sellPrice: 35, color: '#f2c230', sprout: '#7fb069' },
};

export const FISH = [
  { id: 'minnow', name: '小鯽魚', emoji: '🐟', price: 15, weight: 45 },
  { id: 'goldfish', name: '紙金魚', emoji: '🐠', price: 30, weight: 25 },
  { id: 'koi', name: '錦鯉', emoji: '🎏', price: 60, weight: 15 },
  { id: 'rainbow', name: '彩虹魚', emoji: '🌈', price: 90, weight: 9 },
  { id: 'moon', name: '月光魚', emoji: '🌙', price: 130, weight: 5 },
  { id: 'dragon', name: '傳說龍魚', emoji: '🐉', price: 300, weight: 1 },
];

export const ANIMALS = {
  chicken: { name: '小雞', emoji: '🐔', product: '雞蛋', productEmoji: '🥚', feedPrice: 5, sellPrice: 12, cooldownSec: 30 },
  sheep: { name: '綿羊', emoji: '🐑', product: '羊毛', productEmoji: '🧶', feedPrice: 8, sellPrice: 20, cooldownSec: 45 },
  cow: { name: '乳牛', emoji: '🐄', product: '牛奶', productEmoji: '🥛', feedPrice: 10, sellPrice: 28, cooldownSec: 60 },
};

export const RECIPES = {
  radishSoup: { name: '蘿蔔湯', emoji: '🍲', needs: { radish: 2 }, sellPrice: 70, houseLevel: 1 },
  sunflowerBouquet: { name: '向日葵花束', emoji: '💐', needs: { sunflower: 3 }, sellPrice: 110, houseLevel: 1 },
  pumpkinPie: { name: '南瓜派', emoji: '🥧', needs: { pumpkin: 1, egg: 1 }, sellPrice: 150, houseLevel: 2 },
  strawberryCake: { name: '草莓蛋糕', emoji: '🍰', needs: { strawberry: 2, egg: 1, milk: 1 }, sellPrice: 220, houseLevel: 3 },
};

export const UPGRADES = {
  house2: { name: '小屋升級 Lv.2', cost: 200, desc: '解鎖南瓜派食譜，小屋變大啲' },
  house3: { name: '小屋升級 Lv.3', cost: 500, desc: '解鎖草莓蛋糕食譜，小屋有露台' },
  can2: { name: '灑水壺 Lv.2', cost: 150, desc: '一次過淋晒所有農田' },
  axe2: { name: '斧頭 Lv.2', cost: 150, desc: '斬樹一嘢就得' },
  ranch2: { name: '牧場擴建', cost: 300, desc: '每種動物可以養多一隻' },
};

export const SEASONS = {
  spring: { name: '春櫻', emoji: '🌸', grass: '#a8d08d', leaf: '#7fb069', accent: '#f4a7b9', sky: '#fdf3e3', ground: '#b5d99c' },
  summer: { name: '夏綠', emoji: '🌿', grass: '#8ec07a', leaf: '#4e9b47', accent: '#f2c230', sky: '#fdf6df', ground: '#9ccb7f' },
  autumn: { name: '秋楓', emoji: '🍁', grass: '#c9b458', leaf: '#d96f32', accent: '#e8703a', sky: '#fbeeda', ground: '#cdb26a' },
  winter: { name: '冬雪', emoji: '❄️', grass: '#e8eef2', leaf: '#9db8a6', accent: '#a8c8e0', sky: '#eef3f6', ground: '#dde7ec' },
};

export function seasonForMonth(month) {
  if (month >= 3 && month <= 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  if (month >= 9 && month <= 11) return 'autumn';
  return 'winter';
}

export const BOTTLE_SEED_MESSAGES = [
  '慢慢嚟，唔使急，今日嘅陽光都係為你而曬。',
  '你今日已經做得好好，記得飲啖水，抖下。',
  '種子唔會一日就發芽，你都唔使一日就變好。',
  '河水一直流，但佢從來都唔趕時間。',
  '今晚早啲瞓，聽朝嘅小島會開滿花等你。',
  '唔開心就嚟河邊坐下，魚仔會陪你。',
  '每一日都係一張新嘅紙，等你摺出新嘅形狀。',
  '你唔係一個人，成個小島嘅紙偶都喺度陪你。',
];

export const ITEM_NAMES = {
  radish: '蘿蔔', strawberry: '草莓', pumpkin: '南瓜', sunflower: '向日葵',
  egg: '雞蛋', wool: '羊毛', milk: '牛奶',
  radishSoup: '蘿蔔湯', sunflowerBouquet: '向日葵花束', pumpkinPie: '南瓜派', strawberryCake: '草莓蛋糕',
  wood: '木材', minnow: '小鯽魚', goldfish: '紙金魚', koi: '錦鯉', rainbow: '彩虹魚', moon: '月光魚', dragon: '傳說龍魚',
};

export const ITEM_EMOJI = {
  radish: '🥕', strawberry: '🍓', pumpkin: '🎃', sunflower: '🌻',
  egg: '🥚', wool: '🧶', milk: '🥛',
  radishSoup: '🍲', sunflowerBouquet: '💐', pumpkinPie: '🥧', strawberryCake: '🍰',
  wood: '🪵', minnow: '🐟', goldfish: '🐠', koi: '🎏', rainbow: '🌈', moon: '🌙', dragon: '🐉',
};

// ---------- 村民 NPC ----------
// affinity：0–100；30 相熟、60 好友、100 知己
export const NPCS = {
  mei: {
    name: '阿梅', emoji: '👵', color: '#f4a7b9', spot: [-5.5, -5.2],
    title: '小島阿婆',
    dialogues: [
      '後生仔，田種得唔錯喎，記得淋水呀。',
      '我煲緊蘿蔔湯，你聞唔聞到香味？',
      '細個嗰陣呢座島得幾間屋咋，而家熱鬧多啦。',
      '慢慢嚟，悠閒先係人生嘅真諦。',
    ],
    quest: { need: 'radish', count: 2, rewardCoins: 60, rewardSeeds: { strawberry: 1 }, text: '阿婆想煮蘿蔔湯，幫我搵 2 個蘿蔔嚟好嗎？' },
  },
  keung: {
    name: '阿強', emoji: '👨‍🌾', color: '#5a8fc9', spot: [6.8, 5.2],
    title: '釣魚高手',
    dialogues: [
      '呢條河嘅魚精過人，要有耐性先釣到。',
      '我琴日釣到條錦鯉，靚到唔捨得賣。',
      '落雨嗰陣魚會游近水面，係釣魚好時機。',
      '傳說龍魚？聽講夜晚先會出現…',
    ],
    quest: { need: 'minnow', count: 1, rewardCoins: 50, rewardSeeds: { radish: 2 }, text: '我想用小鯽魚做魚餌，釣一條畀我得唔得？' },
  },
  fa: {
    name: '小花', emoji: '👧', color: '#f2c230', spot: [0.5, 4.8],
    title: '小島小朋友',
    dialogues: [
      '哥哥姐姐！你種嘅向日葵好靚呀！',
      '我想要草莓蛋糕做生日禮物…',
      '小雞好得意，我成日餵佢食嘢。',
      '第日我要做小島最叻嘅農夫！',
    ],
    quest: { need: 'strawberry', count: 2, rewardCoins: 70, rewardSeeds: { sunflower: 2 }, text: '我好想食草莓呀，幫我搵 2 粒草莓啦！' },
  },
};

// ---------- 每日任務（每日按日期抽 3 個）----------
export const DAILY_TASKS = [
  { id: 'plant3', kind: 'plant', target: 3, name: '種 3 格田', reward: 30 },
  { id: 'water4', kind: 'water', target: 4, name: '淋 4 格田', reward: 30 },
  { id: 'harvest2', kind: 'harvest', target: 2, name: '收成 2 個作物', reward: 40 },
  { id: 'fish1', kind: 'fish', target: 1, name: '釣到 1 條魚', reward: 40 },
  { id: 'fish3', kind: 'fish', target: 3, name: '釣到 3 條魚', reward: 80 },
  { id: 'chop1', kind: 'chop', target: 1, name: '斬 1 棵樹', reward: 30 },
  { id: 'feed1', kind: 'feed', target: 1, name: '餵 1 隻動物', reward: 30 },
  { id: 'cook1', kind: 'cook', target: 1, name: '煮 1 味餸', reward: 50 },
  { id: 'earn150', kind: 'earn', target: 150, name: '賣嘢賺 150 金幣', reward: 60 },
  { id: 'bottle1', kind: 'bottle', target: 1, name: '開 1 個漂流瓶', reward: 40 },
  { id: 'gift1', kind: 'gift', target: 1, name: '送 1 份禮物畀村民', reward: 40 },
];

// ---------- 主線任務（順序完成）----------
export const QUESTS = [
  { id: 'q1', kind: 'plant', target: 4, name: '開荒：種滿 4 格田', reward: 50, rewardSeeds: { radish: 2 } },
  { id: 'q2', kind: 'water', target: 4, name: '灌溉：淋水 4 格田', reward: 50, rewardSeeds: { strawberry: 1 } },
  { id: 'q3', kind: 'harvest', target: 2, name: '豐收：收成 2 個作物', reward: 80, rewardSeeds: { pumpkin: 1 } },
  { id: 'q4', kind: 'fish', target: 1, name: '初試釣魚：釣到第一條魚', reward: 80, rewardSeeds: { sunflower: 2 } },
  { id: 'q5', kind: 'cook', target: 1, name: '入廚：煮出第一味餸', reward: 100, rewardSeeds: { strawberry: 2 } },
  { id: 'q6', kind: 'earn', target: 500, name: '小富翁：累計賺 500 金幣', reward: 120, rewardSeeds: { pumpkin: 2 } },
  { id: 'q7', kind: 'house', target: 2, name: '安居：小屋升到 Lv.2', reward: 150, rewardSeeds: { sunflower: 3 } },
  { id: 'q8', kind: 'fishKinds', target: 5, name: '釣魚達人：圖鑑收集 5 種魚', reward: 200, rewardSeeds: { strawberry: 3, pumpkin: 2 } },
];

// ---------- 成就 ----------
export const ACHIEVEMENTS = [
  { id: 'first-harvest', name: '第一個收成', desc: '收成第一個作物', icon: '🌱' },
  { id: 'harvest-10', name: '豐收農夫', desc: '累計收成 10 個作物', icon: '🧺' },
  { id: 'fish-1', name: '初釣者', desc: '釣到第一條魚', icon: '🎣' },
  { id: 'fish-10', name: '釣魚好手', desc: '累計釣到 10 條魚', icon: '🐟' },
  { id: 'fish-all', name: '魚王', desc: '圖鑑收集齊 6 種魚', icon: '🐉' },
  { id: 'cook-1', name: '初試廚藝', desc: '煮出第一味餸', icon: '🍳' },
  { id: 'cook-all', name: '小島名廚', desc: '煮齊 4 味餸', icon: '👨‍🍳' },
  { id: 'earn-500', name: '小富翁', desc: '累計賺 500 金幣', icon: '💰' },
  { id: 'earn-2000', name: '大富翁', desc: '累計賺 2000 金幣', icon: '💎' },
  { id: 'bottle-1', name: '漂流瓶', desc: '開第一個漂流瓶', icon: '🍾' },
  { id: 'friend-1', name: '新朋友', desc: '同任何村民成為好友（親密度 60）', icon: '💛' },
  { id: 'seasons-4', name: '四季島民', desc: '經歷齊春夏秋冬四個季節', icon: '🍂' },
  { id: 'day-7', name: '一星期島民', desc: '喺小島住滿 7 日', icon: '📅' },
  { id: 'quest-all', name: '主線完成', desc: '完成全部主線任務', icon: '🏆' },
];

// ---------- 玩家等級 ----------
export const RANKS = [
  { xp: 0, name: '見習島民' },
  { xp: 100, name: '小島新手' },
  { xp: 250, name: '悠閒農夫' },
  { xp: 500, name: '釣魚達人' },
  { xp: 900, name: '小島名廚' },
  { xp: 1500, name: '悠閒大師' },
];

export function rankForXp(xp) {
  let r = RANKS[0];
  for (const cand of RANKS) if (xp >= cand.xp) r = cand;
  const idx = RANKS.indexOf(r);
  const next = RANKS[idx + 1] || null;
  return { rank: r, next, idx };
}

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

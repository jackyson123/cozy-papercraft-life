import './style.css';
import gsap from 'gsap';
import confetti from 'canvas-confetti';
import { World } from './scene.js';
import { Game } from './game.js';
import { gameState } from './state.js';
import { bus } from './eventbus.js';
import { CROPS, FISH, ANIMALS, RECIPES, UPGRADES, SEASONS, ITEM_NAMES, ITEM_EMOJI } from './constants.js';

// ---------- 小音效（WebAudio 程序化，唔使音檔）----------
let audioCtx = null;
function ensureAudio() {
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch { /* 唔支援就算 */ }
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
}
function tone(freq, dur = 0.12, type = 'sine', vol = 0.12, delay = 0) {
  if (!audioCtx || gameState.get().muted) return;
  const t0 = audioCtx.currentTime + delay;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}
const SOUNDS = {
  plant: () => tone(420, 0.1, 'triangle'),
  water: () => { tone(600, 0.08, 'sine', 0.08); tone(800, 0.1, 'sine', 0.07, 0.07); },
  harvest: () => { tone(523, 0.1, 'triangle'); tone(659, 0.1, 'triangle', 0.12, 0.08); tone(784, 0.14, 'triangle', 0.12, 0.16); },
  catch: () => { tone(523, 0.1, 'triangle'); tone(659, 0.1, 'triangle', 0.12, 0.07); tone(784, 0.12, 'triangle', 0.12, 0.14); tone(1047, 0.16, 'triangle', 0.12, 0.21); },
  coin: () => { tone(988, 0.08, 'square', 0.06); tone(1319, 0.12, 'square', 0.06, 0.07); },
  chop: () => tone(160, 0.12, 'triangle', 0.16),
  feed: () => tone(500, 0.1, 'sine'),
  collect: () => tone(700, 0.1, 'sine'),
  cook: () => { tone(392, 0.12, 'triangle'); tone(523, 0.14, 'triangle', 0.12, 0.1); },
  upgrade: () => { tone(523, 0.1, 'triangle'); tone(784, 0.16, 'triangle', 0.12, 0.09); },
  sleep: () => { tone(392, 0.2, 'sine', 0.1); tone(330, 0.25, 'sine', 0.1, 0.18); },
  cast: () => tone(300, 0.15, 'sine', 0.08),
  bite: () => { tone(880, 0.08, 'square', 0.08); tone(880, 0.08, 'square', 0.08, 0.12); },
  bottle: () => { tone(660, 0.12, 'sine'); tone(880, 0.16, 'sine', 0.1, 0.1); },
};
bus.on('game:sound', (name) => { if (SOUNDS[name]) SOUNDS[name](); });

// ---------- DOM ----------
const $ = (id) => document.getElementById(id);
const container = $('game-container');
const world = new World(container);
const game = new Game(world);

// ---------- 輸入：鍵盤 + 虛擬搖桿 ----------
const keys = {};
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
  keys[e.key.toLowerCase()] = true;
  if (e.key.toLowerCase() === 'e' || e.key === ' ') interact();
});
window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });

const joy = { x: 0, y: 0, active: false, id: null };
const joyEl = $('joystick');
const knobEl = $('joystick-knob');
function joyUpdate(e) {
  const rect = joyEl.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  let dx = (e.clientX - cx) / (rect.width / 2);
  let dy = (e.clientY - cy) / (rect.height / 2);
  const len = Math.hypot(dx, dy);
  if (len > 1) { dx /= len; dy /= len; }
  joy.x = dx;
  joy.y = -dy; // 上 = 前
  knobEl.style.transform = `translate(calc(-50% + ${dx * 34}px), calc(-50% + ${dy * 34}px))`;
}
joyEl.addEventListener('pointerdown', (e) => {
  joy.active = true;
  joy.id = e.pointerId;
  joyEl.setPointerCapture(e.pointerId);
  joyUpdate(e);
});
joyEl.addEventListener('pointermove', (e) => { if (joy.active && e.pointerId === joy.id) joyUpdate(e); });
function joyEnd(e) {
  if (e.pointerId !== joy.id) return;
  joy.active = false;
  joy.x = 0;
  joy.y = 0;
  knobEl.style.transform = 'translate(-50%, -50%)';
}
joyEl.addEventListener('pointerup', joyEnd);
joyEl.addEventListener('pointercancel', joyEnd);

$('btn-action').addEventListener('pointerdown', (e) => { e.preventDefault(); interact(); });
container.addEventListener('wheel', (e) => {
  e.preventDefault();
  world.zoomBy(e.deltaY > 0 ? 1.6 : -1.6);
}, { passive: false });

function readInput() {
  let x = 0;
  let y = 0;
  if (keys['w'] || keys['arrowup']) y += 1;
  if (keys['s'] || keys['arrowdown']) y -= 1;
  if (keys['a'] || keys['arrowleft']) x -= 1;
  if (keys['d'] || keys['arrowright']) x += 1;
  x += joy.x;
  y += joy.y;
  const len = Math.hypot(x, y);
  if (len > 1) { x /= len; y /= len; }
  return { x, y };
}

// ---------- 互動 ----------
let currentTarget = null;
function refreshPrompt() {
  const t = world.getNearestInteractable();
  currentTarget = t;
  const prompt = $('interact-prompt');
  if (!t) { prompt.classList.add('hidden'); return; }
  $('interact-label').textContent = t.label;
  prompt.classList.remove('hidden');
}

function interact() {
  ensureAudio();
  if (!currentTarget) return;
  const t = currentTarget;
  if (t.type === 'plot') openPanel('farm', { plot: t.id });
  else if (t.type === 'tree') { game.chopTree(t.id); refreshPrompt(); }
  else if (t.type === 'animal') openPanel('animal', { type: t.id });
  else if (t.type === 'house') openPanel('house');
  else if (t.type === 'ship') openPanel('ship');
  else if (t.type === 'fish') startFishingUI();
  else if (t.type === 'bottle') openBottleRead();
}

// ---------- HUD ----------
let lastClock = '';
function fmtTime(h) {
  const hh = Math.floor(h) % 24;
  const mm = Math.floor((h % 1) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}
function updateHUD() {
  const s = gameState.get();
  $('hud-coins').textContent = `🪙 ${s.coins}`;
  $('hud-day').textContent = `第 ${s.day} 天`;
  const clockStr = `${s.day}|${fmtTime(s.timeOfDay)}`;
  if (clockStr !== lastClock) {
    lastClock = clockStr;
    const hour = s.timeOfDay;
    const icon = hour < 6 || hour >= 19 ? '🌙' : hour >= 17 ? '🌇' : '☀️';
    $('hud-time').textContent = `${icon} ${fmtTime(hour)}`;
  }
  const w = s.weather;
  const wIcon = w.condition === 'rain' ? '🌧️' : w.condition === 'snow' ? '❄️' : w.condition === 'cloudy' ? '☁️' : '🌤️';
  const wName = w.condition === 'rain' ? '落雨' : w.condition === 'snow' ? '落雪' : w.condition === 'cloudy' ? '多雲' : '晴';
  $('hud-weather').textContent = `${wIcon} ${wName}${w.temperature != null ? ` ${w.temperature}°C` : ''}${s.weatherSync ? ' · 同步' : ''}`;
  const season = SEASONS[s.season];
  $('hud-season').textContent = `${season.emoji} ${season.name}`;
  $('btn-sound').textContent = s.muted ? '🔇' : '🔊';
}
bus.on('game:coins', updateHUD);
bus.on('game:clock', updateHUD);
bus.on('game:weather', updateHUD);
bus.on('game:season', updateHUD);
bus.on('game:newday', updateHUD);
bus.on('game:reset', updateHUD);

// ---------- Toast ----------
function toast(msg) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  $('toasts').appendChild(el);
  gsap.from(el, { y: -12, autoAlpha: 0, duration: 0.35, ease: 'back.out(1.7)' });
  setTimeout(() => {
    gsap.to(el, { autoAlpha: 0, y: -8, duration: 0.3, onComplete: () => el.remove() });
  }, 3200);
}
bus.on('ui:toast', toast);

// ---------- 彩紙 ----------
bus.on('game:harvest', () => {
  confetti({ particleCount: 40, spread: 60, origin: { y: 0.4 }, colors: ['#f2c230', '#7fb069', '#f4a7b9', '#e8703a'] });
});
bus.on('game:caught', (fish) => {
  const big = fish.price >= 90;
  confetti({ particleCount: big ? 120 : 60, spread: 80, origin: { y: 0.5 }, colors: ['#f2c230', '#a8d8e8', '#f4a7b9', '#ffffff'] });
  toast(`釣到${fish.name} ${fish.emoji}！值 ${fish.price} 金幣`);
});

// ---------- 彈窗 ----------
let panelCtx = {};
function openPanel(name, ctx = {}) {
  panelCtx = { name, ...ctx };
  const titles = {
    farm: '🌱 農田', backpack: '🎒 背包', shop: '🛒 商店', cook: '🍳 廚房',
    ship: '📦 出貨箱', book: '📖 圖鑑', animal: '🐾 動物', house: '🏠 小屋',
    bottle: '🍾 漂流瓶', postcard: '💌 明信片', settings: '⚙️ 設定',
  };
  $('panel-title').textContent = titles[name] || '悠閒人生';
  renderPanel();
  const overlay = $('panel-overlay');
  overlay.classList.remove('hidden');
  overlay.classList.add('flex');
  gsap.fromTo('#panel', { scale: 0.92, y: 24, autoAlpha: 0 }, { scale: 1, y: 0, autoAlpha: 1, duration: 0.35, ease: 'back.out(1.5)' });
}
function closePanel() {
  gsap.to('#panel', {
    scale: 0.95, y: 12, autoAlpha: 0, duration: 0.18, ease: 'power2.in',
    onComplete: () => {
      $('panel-overlay').classList.add('hidden');
      $('panel-overlay').classList.remove('flex');
      gsap.set('#panel', { clearProps: 'all' });
    },
  });
}
$('panel-close').addEventListener('click', closePanel);
$('panel-overlay').addEventListener('click', (e) => { if (e.target === $('panel-overlay')) closePanel(); });

function chip(text) { return `<span class="chip">${text}</span>`; }
function invChips() {
  const s = gameState.get();
  const items = Object.entries(s.inventory).filter(([, n]) => n > 0);
  if (!items.length) return '<p class="text-[#8a7a5a]">背包空空如也，去種下田先啦 🌱</p>';
  return `<div class="flex flex-wrap gap-1.5">${items.map(([id, n]) => chip(`${ITEM_EMOJI[id] || '📦'} ${ITEM_NAMES[id] || id} × ${n}`)).join('')}</div>`;
}

function renderPanel() {
  const s = gameState.get();
  const body = $('panel-body');
  const name = panelCtx.name;

  if (name === 'farm') {
    const p = s.plots[panelCtx.plot];
    const crop = p.crop;
    let html = '';
    if (!crop) {
      html += '<p class="mb-2 font-bold">呢格田未種嘢，揀隻種子種落去：</p><div class="flex flex-col gap-2">';
      for (const [id, c] of Object.entries(CROPS)) {
        const n = s.seeds[id] || 0;
        html += `<button class="panel-btn" data-plant="${id}" ${n <= 0 ? 'disabled' : ''}>${c.emoji} ${c.name}（${c.days} 日熟 · 賣 ${c.sellPrice} 金幣）— 種子 × ${n}</button>`;
      }
      html += '</div>';
    } else {
      const c = CROPS[crop];
      const ready = p.stage >= c.days;
      html += `<p class="mb-2 font-bold">${c.emoji} ${c.name} — ${ready ? '熟喇，可以收成！' : `生長中（${p.stage} / ${c.days} 日）`}</p>`;
      html += `<p class="mb-3 text-[#8a7a5a]">${p.watered ? '💧 已經淋過水，聽日會大啲' : '💧 未淋水，淋水先會生長'}</p><div class="flex flex-col gap-2">`;
      if (!p.watered) html += `<button class="panel-btn" data-water="1">💧 淋水</button>`;
      if (s.upgrades.can >= 2) html += `<button class="panel-btn" data-waterall="1">💧 一次淋晒所有田（灑水壺 Lv.2）</button>`;
      if (ready) html += `<button class="panel-btn" data-harvest="1">🧺 收成</button>`;
      html += '</div>';
    }
    body.innerHTML = html;
    body.querySelectorAll('[data-plant]').forEach((b) => b.addEventListener('click', () => {
      if (game.plant(panelCtx.plot, b.dataset.plant)) { closePanel(); toast('種好喇，記得淋水 🌱'); }
    }));
    body.querySelectorAll('[data-water]').forEach((b) => b.addEventListener('click', () => { game.water(panelCtx.plot); renderPanel(); }));
    body.querySelectorAll('[data-waterall]').forEach((b) => b.addEventListener('click', () => { game.waterAll(); renderPanel(); }));
    body.querySelectorAll('[data-harvest]').forEach((b) => b.addEventListener('click', () => { game.harvest(panelCtx.plot); closePanel(); }));
  }

  if (name === 'backpack') {
    const seeds = Object.entries(s.seeds).filter(([, n]) => n > 0);
    body.innerHTML = `
      <p class="mb-2 font-bold">物品</p>${invChips()}
      <p class="mb-2 mt-4 font-bold">種子</p>
      ${seeds.length ? `<div class="flex flex-wrap gap-1.5">${seeds.map(([id, n]) => chip(`${CROPS[id].emoji} ${CROPS[id].name} × ${n}`)).join('')}</div>` : '<p class="text-[#8a7a5a]">冇種子，去商店買啲啦</p>'}
      <p class="mt-4 text-[#8a7a5a]">金幣：${s.coins} 🪙 · 累計賺咗：${s.totalEarned} 🪙</p>`;
  }

  if (name === 'shop') {
    let html = '<p class="mb-2 font-bold">🌱 種子</p><div class="flex flex-col gap-2">';
    for (const [id, c] of Object.entries(CROPS)) {
      html += `<button class="panel-btn" data-seed="${id}">${c.emoji} ${c.name}種子 — ${c.seedPrice} 金幣（有 ×${s.seeds[id] || 0}）</button>`;
    }
    html += '</div><p class="mb-2 mt-4 font-bold">🐾 動物</p><div class="flex flex-col gap-2">';
    for (const [type, a] of Object.entries(ANIMALS)) {
      const price = type === 'chicken' ? 50 : type === 'sheep' ? 80 : 120;
      const max = s.upgrades.ranch >= 2 ? 2 : 1;
      const owned = (s.animals[type] || []).length;
      html += `<button class="panel-btn" data-animal="${type}" ${owned >= max ? 'disabled' : ''}>${a.emoji} ${a.name} — ${price} 金幣（有 ${owned}/${max} 隻）</button>`;
    }
    html += '</div><p class="mb-2 mt-4 font-bold">⬆️ 升級</p><div class="flex flex-col gap-2">';
    for (const [id, u] of Object.entries(UPGRADES)) {
      const owned = (id === 'house2' && s.upgrades.house >= 2) || (id === 'house3' && s.upgrades.house >= 3)
        || (id === 'can2' && s.upgrades.can >= 2) || (id === 'axe2' && s.upgrades.axe >= 2) || (id === 'ranch2' && s.upgrades.ranch >= 2);
      html += `<button class="panel-btn" data-upgrade="${id}" ${owned ? 'disabled' : ''}>${u.name} — ${u.cost} 金幣<br><span class="text-xs text-[#8a7a5a]">${u.desc}</span>${owned ? '（已擁有）' : ''}</button>`;
    }
    html += '</div>';
    body.innerHTML = html;
    body.querySelectorAll('[data-seed]').forEach((b) => b.addEventListener('click', () => { if (game.buySeed(b.dataset.seed)) renderPanel(); updateHUD(); }));
    body.querySelectorAll('[data-animal]').forEach((b) => b.addEventListener('click', () => { if (game.buyAnimal(b.dataset.animal)) renderPanel(); updateHUD(); }));
    body.querySelectorAll('[data-upgrade]').forEach((b) => b.addEventListener('click', () => { if (game.buyUpgrade(b.dataset.upgrade)) renderPanel(); updateHUD(); }));
  }

  if (name === 'cook') {
    let html = `<p class="mb-2 text-[#8a7a5a]">小屋 Lv.${s.upgrades.house} · 用農作物同動物產品煮餸，賣得貴啲</p><div class="flex flex-col gap-2">`;
    for (const [id, r] of Object.entries(RECIPES)) {
      const needs = Object.entries(r.needs).map(([item, n]) => `${ITEM_EMOJI[item]} ${ITEM_NAMES[item]} ×${n}（有 ${s.inventory[item] || 0}）`).join(' + ');
      const locked = s.upgrades.house < r.houseLevel;
      html += `<button class="panel-btn" data-cook="${id}" ${locked ? 'disabled' : ''}>${r.emoji} ${r.name} — 賣 ${r.sellPrice} 金幣<br><span class="text-xs text-[#8a7a5a]">${needs}</span>${locked ? `<br><span class="text-xs">要小屋 Lv.${r.houseLevel}</span>` : ''}</button>`;
    }
    html += '</div>';
    body.innerHTML = html;
    body.querySelectorAll('[data-cook]').forEach((b) => b.addEventListener('click', () => { if (game.cook(b.dataset.cook)) renderPanel(); }));
  }

  if (name === 'ship') {
    const items = Object.entries(s.inventory).filter(([, n]) => n > 0);
    if (!items.length) { body.innerHTML = '<p class="text-[#8a7a5a]">背包冇嘢賣，去田入面收成先啦 🧺</p>'; return; }
    let html = '<p class="mb-2 font-bold">將收成放上出貨箱賺金幣：</p><div class="flex flex-col gap-2">';
    for (const [id, n] of items) {
      const price = game.priceOf(id);
      html += `<div class="panel-btn" style="cursor:default">${ITEM_EMOJI[id] || '📦'} ${ITEM_NAMES[id] || id} × ${n}（每個 ${price} 金幣）
        <div class="mt-2 flex gap-2">
          <button class="chip" data-sell="${id}" data-n="1">賣 1 個</button>
          <button class="chip" data-sell="${id}" data-n="all">賣晒</button>
        </div></div>`;
    }
    html += '</div>';
    body.innerHTML = html;
    body.querySelectorAll('[data-sell]').forEach((b) => b.addEventListener('click', () => {
      game.sellItem(b.dataset.sell, b.dataset.n === 'all' ? 'all' : 1);
      updateHUD();
      renderPanel();
    }));
  }

  if (name === 'book') {
    let html = '<p class="mb-2 font-bold">🐟 釣魚圖鑑</p><div class="flex flex-wrap gap-1.5">';
    for (const f of FISH) {
      const n = s.fishBook[f.id] || 0;
      html += chip(n > 0 ? `${f.emoji} ${f.name} × ${n}` : `❓ ???（值 ${f.price} 金幣）`);
    }
    html += `</div><p class="mb-2 mt-4 font-bold">🌱 作物</p><div class="flex flex-wrap gap-1.5">`;
    for (const [id, c] of Object.entries(CROPS)) html += chip(`${c.emoji} ${c.name}`);
    html += `</div><p class="mt-4 text-[#8a7a5a]">漂流瓶開過 ${s.bottlesOpened} 個 · 累計賺咗 ${s.totalEarned} 金幣</p>`;
    body.innerHTML = html;
  }

  if (name === 'animal') {
    const type = panelCtx.type;
    const a = ANIMALS[type];
    const list = s.animals[type] || [];
    let html = `<p class="mb-2 font-bold">${a.emoji} ${a.name} — 餵食後等一陣就可以收${a.product}</p><div class="flex flex-col gap-2">`;
    list.forEach((an, i) => {
      const ready = an.fed && Date.now() >= an.productAt;
      const waiting = an.fed && Date.now() < an.productAt;
      html += `<div class="panel-btn" style="cursor:default">${a.emoji} ${a.name} #${i + 1} — ${ready ? '有嘢收喇！' : waiting ? '食飽等緊…' : '肚餓緊'}
        <div class="mt-2 flex gap-2">
          ${!an.fed ? `<button class="chip" data-feed="${i}">🌾 餵食（${a.feedPrice} 金幣）</button>` : ''}
          ${ready ? `<button class="chip" data-collect="${i}">🧺 收${a.product}</button>` : ''}
        </div></div>`;
    });
    html += '</div>';
    body.innerHTML = html;
    body.querySelectorAll('[data-feed]').forEach((b) => b.addEventListener('click', () => { if (game.feedAnimal(type, Number(b.dataset.feed))) renderPanel(); updateHUD(); }));
    body.querySelectorAll('[data-collect]').forEach((b) => b.addEventListener('click', () => { if (game.collectAnimal(type, Number(b.dataset.collect))) renderPanel(); }));
  }

  if (name === 'house') {
    body.innerHTML = `
      <p class="mb-3">🏠 小屋 Lv.${s.upgrades.house} — 瞓一覺就去聽朝，農作物會生長一格（要淋過水先得）。</p>
      <button class="panel-btn" id="house-sleep">😴 瞓覺去聽日</button>
      <button class="panel-btn mt-2" id="house-cook">🍳 去廚房煮餸</button>`;
    $('house-sleep').addEventListener('click', () => { game.sleep(); closePanel(); updateHUD(); });
    $('house-cook').addEventListener('click', () => openPanel('cook'));
  }

  if (name === 'bottle') {
    const canOpen = s.bottleOpenedDay !== s.day;
    body.innerHTML = `
      <p class="mb-3 text-[#8a7a5a]">河邊每日會沖上一個摺紙漂流瓶，入面係其他玩家留低嘅治癒短句，有時仲有小禮物。</p>
      ${canOpen ? '<button class="panel-btn" id="bottle-open">🍾 開今日嘅漂流瓶</button>' : '<p class="mb-3 font-bold">今日嘅漂流瓶已經開過喇，聽日再嚟 👋</p>'}
      <p class="mb-2 mt-4 font-bold">寫一張紙條掟入河：</p>
      <textarea id="bottle-text" rows="3" maxlength="200" class="w-full rounded-2xl border border-[#eadfc8] bg-white p-3" placeholder="寫句治癒說話畀下一個玩家…"></textarea>
      <button class="panel-btn mt-2" id="bottle-send">🌊 掟入河中</button>`;
    const openBtn = $('bottle-open');
    if (openBtn) openBtn.addEventListener('click', async () => { await openBottleRead(); renderPanel(); });
    $('bottle-send').addEventListener('click', async () => {
      const text = $('bottle-text').value;
      if (!text.trim()) { toast('寫啲嘢先啦 ✍️'); return; }
      await game.sendBottle(text);
      toast('紙條已經掟入河，唔知會漂去邊個玩家度呢 🌊');
      closePanel();
    });
  }

  if (name === 'postcard') {
    body.innerHTML = `
      <p class="mb-3 text-[#8a7a5a]">拍一張明信片：將而家嘅 3D 畫面連埋存檔進度，整成一張有郵戳嘅明信片。通行碼可以喺另一部裝置繼續玩。</p>
      <button class="panel-btn" id="postcard-shoot">📸 拍攝明信片</button>
      <div id="postcard-result" class="mt-3 hidden">
        <img id="postcard-img" class="w-full rounded-2xl shadow" alt="明信片" />
        <input id="postcard-code" readonly class="mt-2 w-full rounded-xl border border-[#eadfc8] bg-white p-2 text-xs" />
        <div class="mt-2 flex gap-2">
          <button class="chip" id="postcard-copy">🔗 複製分享連結</button>
          <button class="chip" id="postcard-dl">⬇️ 下載明信片</button>
        </div>
      </div>`;
    $('postcard-shoot').addEventListener('click', async () => {
      const dataUrl = await game.capturePostcard();
      const code = game.encodeSave();
      const link = `${location.origin}${location.pathname}?save=${code}`;
      $('postcard-img').src = dataUrl;
      $('postcard-code').value = code;
      $('postcard-result').classList.remove('hidden');
      $('postcard-dl').onclick = () => {
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = `cozy-papercraft-life-day${s.day}.png`;
        a.click();
        toast('明信片已經下載，去通知欄睇下 💌');
      };
      $('postcard-copy').onclick = async () => {
        try { await navigator.clipboard.writeText(link); toast('分享連結已經複製 🔗'); }
        catch { $('postcard-code').select(); toast('撳住通行碼複製啦'); }
      };
      toast('明信片拍好喇 💌');
    });
  }

  if (name === 'settings') {
    const seasons = Object.entries(SEASONS).map(([k, v]) => `<button class="season-btn ${s.season === k ? 'active' : ''}" data-season="${k}">${v.emoji}<br>${v.name}</button>`).join('');
    body.innerHTML = `
      <p class="mb-2 font-bold">🍂 季節主題</p>
      <div class="flex gap-1.5">${seasons}</div>
      <button class="panel-btn mt-2" id="season-auto">🌍 跟返現實日期自動換季</button>
      <p class="mb-2 mt-4 font-bold">🌦️ 現實天氣同步</p>
      <button class="panel-btn" id="weather-toggle">${s.weatherSync ? '✅ 已開啟：跟住香港真實天氣' : '⭕ 未開啟：用遊戲內天氣'}</button>
      <p class="mt-1 text-xs text-[#8a7a5a]">開啟後，現實落雨遊戲都會落雨兼自動淋田；現實夜晚小屋會著燈、有螢火蟲。離線會自動用本地模擬天氣。</p>
      <p class="mb-2 mt-4 font-bold">🔊 音效</p>
      <button class="panel-btn" id="sound-toggle">${s.muted ? '🔇 已靜音' : '🔊 音效開緊'}</button>
      <p class="mb-2 mt-4 font-bold">🗑️ 存檔</p>
      <button class="panel-btn" id="reset-save" style="color:#c65a4a">重新開始（會清晒所有進度）</button>
      <p class="mt-4 text-xs leading-relaxed text-[#8a7a5a]">悠閒人生 v1.0 · 免費遊玩 · 進度存喺呢部裝置（localStorage）· 天氣用 Open-Meteo 免費 API，漂流瓶用 Vercel KV（冇設定都會用本地模式，唔會報錯）。</p>`;
    body.querySelectorAll('[data-season]').forEach((b) => b.addEventListener('click', () => { game.setSeason(b.dataset.season); renderPanel(); updateHUD(); }));
    $('season-auto').addEventListener('click', () => { game.autoSeason(); renderPanel(); updateHUD(); toast('已經跟返現實日期換季 🌍'); });
    $('weather-toggle').addEventListener('click', () => { game.setWeatherSync(!s.weatherSync); renderPanel(); updateHUD(); });
    $('sound-toggle').addEventListener('click', () => { s.muted = !s.muted; gameState.touch(); renderPanel(); updateHUD(); });
    let armed = false;
    $('reset-save').addEventListener('click', (e) => {
      if (!armed) { armed = true; e.target.textContent = '再撳一次確認清晒佢'; return; }
      gameState.reset();
      location.search = '';
      location.reload();
    });
  }
}

document.querySelectorAll('[data-panel]').forEach((b) => b.addEventListener('click', () => openPanel(b.dataset.panel)));
$('btn-sleep').addEventListener('click', () => { ensureAudio(); game.sleep(); updateHUD(); });
$('btn-sound').addEventListener('click', () => {
  const s = gameState.get();
  s.muted = !s.muted;
  gameState.touch();
  updateHUD();
});

// ---------- 釣魚 ----------
function startFishingUI() {
  $('fishing-ui').classList.remove('hidden');
  gsap.from('#fishing-ui', { y: -14, autoAlpha: 0, duration: 0.3, ease: 'back.out(1.5)' });
  game.startFishing();
}
$('btn-pull').addEventListener('click', () => game.pullRod());
$('btn-fish-cancel').addEventListener('click', () => {
  game.fishing.phase = 'idle';
  $('fishing-ui').classList.add('hidden');
});
bus.on('game:fishing', ({ phase, fish, reason }) => {
  const ui = $('fishing-ui');
  if (phase === 'waiting') $('fish-status').textContent = '等魚上釣…唔好心急 🎣';
  if (phase === 'bite') $('fish-status').textContent = '上釣喇！睇準綠色格撳拉竿！';
  if (phase === 'caught') {
    $('fish-status').textContent = `釣到 ${fish.name} ${fish.emoji}！`;
    setTimeout(() => ui.classList.add('hidden'), 1400);
  }
  if (phase === 'escaped') {
    $('fish-status').textContent = reason === 'too-early' ? '太心急，嚇走條魚喇…' : '走甩咗…下次啦 🎣';
    setTimeout(() => ui.classList.add('hidden'), 1400);
  }
});
bus.on('game:fishing:tick', ({ marker, zone }) => {
  $('fish-marker').style.left = `${marker * 100}%`;
  $('fish-zone').style.left = `${zone[0] * 100}%`;
  $('fish-zone').style.width = `${(zone[1] - zone[0]) * 100}%`;
});

// ---------- 漂流瓶（讀） ----------
async function openBottleRead() {
  const msg = await game.openBottle();
  if (!msg) { toast('今日嘅漂流瓶已經開過喇 👋'); return; }
  openPanel('bottle');
  // 用 toast + 面板顯示內容
  toast('🍾 漂流瓶：' + msg.text);
  updateHUD();
}

// ---------- 開場 / 主循環 ----------
$('btn-start').addEventListener('click', () => {
  ensureAudio();
  gsap.to('#splash', {
    autoAlpha: 0, duration: 0.5, ease: 'power2.inOut',
    onComplete: () => $('splash').remove(),
  });
  if (gameState.get().weatherSync) game.fetchWeather();
  toast('歡迎返到小島 🏝️ 行去農田開始種嘢啦');
});

// 明信片通行碼：?save=xxx
(function bootSave() {
  const code = new URLSearchParams(location.search).get('save');
  if (!code) return;
  if (game.decodeSave(code)) {
    history.replaceState(null, '', location.pathname);
    setTimeout(() => toast('明信片存檔已經載入 💌 歡迎返嚟！'), 600);
  } else {
    setTimeout(() => toast('呢個明信片通行碼開唔到，可能已經過期'), 600);
  }
})();

updateHUD();

// 主循環：setAnimationLoop（官方做法，隱藏分頁會自動停）
let last = performance.now();
world.renderer.setAnimationLoop(() => {
  const now = performance.now();
  const dt = Math.min((now - last) / 1000, 0.05); // clamp，避免切換分頁後暴衝
  last = now;
  game.update(dt);
  world.update(dt, readInput(), gameState.get());
  refreshPrompt();
});

// 每 10 分鐘更新一次現實天氣（開咗同步先）
setInterval(() => { if (gameState.get().weatherSync) game.fetchWeather(); }, 10 * 60 * 1000);

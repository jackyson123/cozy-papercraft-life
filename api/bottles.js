/**
 * /api/bottles — 雲端漂流瓶
 * GET  → 隨機拎一個漂流瓶訊息（可能附送小禮物）
 * POST → 寫一張紙條掟入河（{ text }，最多 200 字）
 *
 * 有 Vercel KV（KV_REST_API_URL + KV_REST_API_TOKEN）就用 KV 儲存，
 * 冇就用伺服器記憶體 + 內置廣東話治癒訊息種子，永不報錯。
 * 注意：Serverless 記憶體係短暫嘅，正式環境建議接駁 Vercel KV。
 */

const SEED_MESSAGES = [
  { text: '慢慢嚟，唔使急，今日嘅陽光都係為你而曬。', gift: null },
  { text: '你今日已經做得好好，記得飲啖水，抖下。', gift: null },
  { text: '種子唔會一日就發芽，你都唔使一日就變好。', gift: '向日葵種子' },
  { text: '河水一直流，但佢從來都唔趕時間。', gift: null },
  { text: '今晚早啲瞓，聽朝嘅小島會開滿花等你。', gift: '草莓種子' },
  { text: '唔開心就嚟河邊坐下，魚仔會陪你。', gift: null },
  { text: '每一日都係一張新嘅紙，等你摺出新嘅形狀。', gift: '南瓜種子' },
  { text: '你唔係一個人，成個小島嘅紙偶都喺度陪你。', gift: null },
];

// 伺服器記憶體備援（冇 KV 時用）
let memoryBottles = [...SEED_MESSAGES];

const GIFTS = ['向日葵種子', '草莓種子', '南瓜種子', '蘿蔔種子'];

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function sanitize(text) {
  return String(text || '')
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u001f]/g, '')
    .trim()
    .slice(0, 200);
}

async function kvGet() {
  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  try {
    const r = await fetch(`${url}/lrange/cozy-bottles/0/-1`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!r.ok) return null;
    const data = await r.json();
    const items = (data.result || []).map((s) => {
      try { return JSON.parse(s); } catch { return null; }
    }).filter(Boolean);
    return items.length ? items : null;
  } catch {
    return null;
  }
}

async function kvPush(item) {
  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;
  if (!url || !token) return false;
  try {
    const r = await fetch(`${url}/rpush/cozy-bottles/${encodeURIComponent(JSON.stringify(item))}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return r.ok;
  } catch {
    return false;
  }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'GET') {
    try {
      const kvItems = await kvGet();
      const pool = kvItems && kvItems.length ? kvItems : memoryBottles;
      const msg = pick(pool);
      // 兩成機會附送稀有種子禮物
      const gift = msg.gift || (Math.random() < 0.2 ? pick(GIFTS) : null);
      return res.status(200).json({
        text: msg.text,
        gift,
        source: kvItems ? 'kv' : 'local',
      });
    } catch {
      const msg = pick(SEED_MESSAGES);
      return res.status(200).json({ text: msg.text, gift: msg.gift || null, source: 'local' });
    }
  }

  if (req.method === 'POST') {
    try {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
      const text = sanitize(body.text);
      if (!text) return res.status(200).json({ ok: false, error: 'empty' });
      const item = { text, gift: null, at: Date.now() };
      const saved = await kvPush(item);
      if (!saved) {
        memoryBottles.push(item);
        if (memoryBottles.length > 200) memoryBottles = memoryBottles.slice(-200);
      }
      return res.status(200).json({ ok: true, source: saved ? 'kv' : 'local' });
    } catch {
      return res.status(200).json({ ok: false, error: 'bad-request' });
    }
  }

  return res.status(200).json({ ok: false, error: 'method' });
}

/**
 * GET /api/weather — 現實天氣同步（香港預設座標）
 * 串接免費 Open-Meteo API（唔使 Key）。任何失敗都會回傳本地模擬天氣，永不報錯。
 * 環境變數（全部選填）：OPEN_METEO_LATITUDE、OPEN_METEO_LONGITUDE
 */

// WMO 天氣代碼 → 簡化狀況
function mapWeatherCode(code) {
  if (code === 0 || code === 1) return 'clear';
  if (code === 2 || code === 3 || code === 45 || code === 48) return 'cloudy';
  if (code >= 51 && code <= 67) return 'rain';
  if (code >= 71 && code <= 77) return 'snow';
  if (code >= 80 && code <= 82) return 'rain';
  if (code >= 85 && code <= 86) return 'snow';
  if (code >= 95) return 'rain';
  return 'clear';
}

// 本地模擬：按香港季節 + 時間推算一個合理天氣（離線備援）
function simulatedWeather(lat, lon) {
  const now = new Date();
  const hour = now.getHours();
  const month = now.getMonth() + 1;
  const isDay = hour >= 6 && hour < 18;
  // 香港：5–9 月多雨，12–2 月較乾冷；用日期做種子，令同一日結果穩定
  const seed = now.getFullYear() * 10000 + month * 100 + now.getDate();
  const roll = ((seed * 2654435761) % 100 + 100) % 100;
  let condition = 'clear';
  if (month >= 5 && month <= 9) {
    condition = roll < 35 ? 'rain' : roll < 60 ? 'cloudy' : 'clear';
  } else if (month >= 12 || month <= 2) {
    condition = roll < 10 ? 'rain' : roll < 40 ? 'cloudy' : 'clear';
  } else {
    condition = roll < 20 ? 'rain' : roll < 50 ? 'cloudy' : 'clear';
  }
  const temp = month >= 6 && month <= 9 ? 28 + (roll % 5) : month >= 12 || month <= 2 ? 16 + (roll % 6) : 22 + (roll % 5);
  return {
    temperature: temp,
    condition,
    isDay,
    sunrise: '06:30',
    sunset: '18:30',
    source: 'simulated',
    latitude: lat,
    longitude: lon,
  };
}

export default async function handler(req, res) {
  const lat = Number(process.env.OPEN_METEO_LATITUDE) || 22.3193;
  const lon = Number(process.env.OPEN_METEO_LONGITUDE) || 114.1694;
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,weather_code,is_day&daily=sunrise,sunset&timezone=auto&forecast_days=1`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const r = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!r.ok) throw new Error(`Open-Meteo HTTP ${r.status}`);
    const data = await r.json();
    const cur = data.current || {};
    const daily = data.daily || {};
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=60');
    return res.status(200).json({
      temperature: typeof cur.temperature_2m === 'number' ? cur.temperature_2m : null,
      condition: mapWeatherCode(cur.weather_code ?? 0),
      weatherCode: cur.weather_code ?? 0,
      isDay: cur.is_day === 1,
      sunrise: daily.sunrise?.[0] ? daily.sunrise[0].slice(11, 16) : null,
      sunset: daily.sunset?.[0] ? daily.sunset[0].slice(11, 16) : null,
      source: 'open-meteo',
      latitude: lat,
      longitude: lon,
    });
  } catch (err) {
    // 任何失敗：回傳模擬天氣，唔報錯
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json(simulatedWeather(lat, lon));
  }
}

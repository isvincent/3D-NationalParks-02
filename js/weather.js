// 即時氣象：Open-Meteo（免金鑰、支援跨網域）。只送出園區的公開座標；離線時回傳 null，介面改標示「示意值」。
import { PARKS } from './data/parks.js';

const KEY = 'np3d-weather-v1';
const MARINE = ['kenting', 'dongsha', 'taijiang', 'penghu', 'kinmen', 'shoushan'];
const MARINE_POS = { kenting: [120.8, 21.85], dongsha: [116.6, 20.7], taijiang: [120.0, 23.05], penghu: [119.65, 23.2], kinmen: [118.35, 24.3], shoushan: [120.2, 22.6] };
const WMO = { 0: '晴朗', 1: '大致晴朗', 2: '局部多雲', 3: '陰天', 45: '有霧', 48: '霧淞', 51: '毛毛雨', 53: '毛毛雨', 55: '毛毛雨', 61: '小雨', 63: '下雨', 65: '大雨', 71: '小雪', 73: '下雪', 75: '大雪', 77: '雪粒', 80: '短暫陣雨', 81: '陣雨', 82: '強陣雨', 85: '陣雪', 86: '強陣雪', 95: '雷雨', 96: '雷雨夾冰雹', 99: '強雷雨夾冰雹' };

let data = null;
export const getWeather = (id) => data?.[id] || null;

async function json(url) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), 9000);
  try {
    const r = await fetch(url, { signal: c.signal });
    if (!r.ok) throw new Error(r.status);
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}

export async function loadWeather() {
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    if (s && Date.now() - s.at < 15 * 60e3) return (data = s.data);
  } catch { /* 無痕模式可能禁止存取 */ }
  try {
    const q = (list) => `latitude=${list.map((c) => c[1]).join()}&longitude=${list.map((c) => c[0]).join()}&timezone=Asia%2FTaipei`;
    const [w, m] = await Promise.all([
      json(`https://api.open-meteo.com/v1/forecast?${q(PARKS.map((p) => p.coords))}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,surface_pressure,weather_code&hourly=temperature_2m&daily=sunrise,sunset&forecast_days=1&wind_speed_unit=ms`),
      json(`https://marine-api.open-meteo.com/v1/marine?${q(MARINE.map((i) => MARINE_POS[i]))}&current=wave_height,sea_surface_temperature`).catch(() => null)
    ]);
    const out = {};
    PARKS.forEach((p, i) => {
      const c = w[i].current;
      out[p.id] = {
        temp: c.temperature_2m, hum: c.relative_humidity_2m, wind: c.wind_speed_10m, dir: c.wind_direction_10m, press: c.surface_pressure,
        sky: WMO[c.weather_code] || '—', time: c.time.slice(11), date: c.time.slice(0, 10), elev: w[i].elevation, temps: w[i].hourly.temperature_2m,
        rise: w[i].daily.sunrise[0].slice(11), set: w[i].daily.sunset[0].slice(11)
      };
    });
    if (m) MARINE.forEach((id, i) => {
      const c = m[i]?.current;
      if (c && c.wave_height != null) Object.assign(out[id], { wave: c.wave_height, sst: c.sea_surface_temperature });
    });
    data = out;
    try { sessionStorage.setItem(KEY, JSON.stringify({ at: Date.now(), data })); } catch { /* 略 */ }
  } catch (e) {
    console.info('即時氣象暫時無法取得，改用示意值：', e?.message || e);
  }
  return data;
}

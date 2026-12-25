// 彙整臺灣國家公園體系全部 10 座園區（9 座國家公園 ＋ 1 座國家自然公園）與地理投影輔助函式
import { PARKS_PART1 } from './parks-part1.js';
import { PARKS_PART2 } from './parks-part2.js';

export const PARKS = [...PARKS_PART1, ...PARKS_PART2];

export const PARK_CATEGORIES = [
  { id: 'all', label: '全部園區 (10)' },
  { id: 'alpine', label: '高山與峽谷 (3)' },
  { id: 'volcanic', label: '火山與石灰岩 (2)' },
  { id: 'marine', label: '海洋與島嶼 (3)' },
  { id: 'cultural', label: '濕地與人文史蹟 (2)' }
];

/**
 * 將經緯度 [lng, lat] 投影至「全臺灣 3D 島嶼全景舞台」座標 [x, z]
 * 臺灣本島經度約 120.0 ~ 122.0，緯度約 21.9 ~ 25.3
 * 對金門 (118.38, 24.45) 與東沙 (116.73, 20.70) 採用視覺微縮嵌合比例，使其在全景視野中既保有真實方位又清晰可點選
 */
export function geoToIslandXZ(lng, lat) {
  // 東沙環礁特調至西南外海清晰海域（確保桌面版不被左側面板遮蔽）
  if (lng < 117.5) {
    return [-13.8, 17.8];
  }
  // 金門列島特調至西北外海清晰海域
  if (lng < 119.0) {
    return [-14.2, -10.8];
  }
  // 臺灣本島與澎湖群島線性等比投影
  const centerLng = 120.95;
  const centerLat = 23.65;
  const x = (lng - centerLng) * 10.81; // 23.65°N 處經度 1° 的實際距離約為緯度的 0.916 倍
  const z = -(lat - centerLat) * 11.8;
  return [x, z];
}

export function getParkById(id) {
  return PARKS.find((p) => p.id === id) || null;
}

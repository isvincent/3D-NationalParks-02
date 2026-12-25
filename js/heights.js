// 十座園區互動縮景的地形高度函式：大地形輪廓 ＋ 碎形細節 ＋ 建築基地整平
import { fbm } from './kit.js';

function baseHeight(parkId, x, z) {
  const r = Math.hypot(x, z);
  switch (parkId) {
    case 'kenting': {
      // 北高南低入海，西北大尖山奇峰，東北龍磐崩崖台地，東南鵝鑾鼻岬角
      let h = -z * 0.16 + 0.8;
      // 大尖石山 (-11, -10)
      h += 10.5 * Math.exp(-((x + 11) ** 2 + (z + 10) ** 2) / 11);
      // 龍磐台地 (14, -9)
      if (x > 6 && z < 1) {
        h = Math.max(h, 5.4 * Math.min(1, (x - 6) / 3.5) * Math.min(1, (1 - z) / 3));
      }
      // 鵝鑾鼻燈塔緩丘 (10, 8)
      h += 3.2 * Math.exp(-((x - 9.5) ** 2 + (z - 7.5) ** 2) / 34);
      // 社頂台地
      h += 2.6 * Math.exp(-((x - 1) ** 2 + (z + 5) ** 2) / 28);
      if (z > 10.5 && Math.hypot(x - 10, z - 8) > 6.5) h = Math.min(h, -0.9);
      return Math.max(-1.6, h);
    }
    case 'yushan': {
      // 高山群峰：中央玉山主峰 (0,-2)=18.2，東北北峰 (9,-11)=16.2，西坡排雲 (-6,5)=9.8，西南塔塔加 (-14,12)=4.5，東谷八通關峽谷
      let h = 2.2 + Math.sin(x * 0.25) * 0.6 + Math.cos(z * 0.25) * 0.6;
      h += 16.2 * Math.exp(-(x ** 2 + (z + 2) ** 2) / 34);
      h += 13.8 * Math.exp(-((x - 9) ** 2 + (z + 11) ** 2) / 26);
      h += 7.2 * Math.exp(-((x + 6) ** 2 + (z - 5) ** 2) / 32);
      h += 3.2 * Math.exp(-((x + 14) ** 2 + (z - 12) ** 2) / 25);
      // 東南八通關深邃溪谷切割
      const canyon = Math.exp(-((x - 12) ** 2) / 9) * (z > 2 ? 1 : 0);
      h -= canyon * 3.5;
      return Math.max(0.8, h);
    }
    case 'yangmingshan': {
      // 中央錐狀七星山 (0,-3)=13.5，小油坑爆裂凹口 (-7,4)，東側擎天崗平坦熔岩階地 (11,6)=4.8，西北竹子湖堰塞盆地 (-13,-6)=3.2
      let h = 2.0;
      h += 11.8 * Math.exp(-(x ** 2 + (z + 3) ** 2) / 28);
      // 小油坑凹陷崩壁
      h -= 2.6 * Math.exp(-((x + 7) ** 2 + (z - 4) ** 2) / 6.5);
      // 擎天崗平坦熔岩台地
      h += 3.2 * Math.exp(-((x - 11) ** 2 + (z - 6) ** 2) / 45);
      // 大屯山群西峰
      h += 5.5 * Math.exp(-((x + 14) ** 2 + (z + 12) ** 2) / 22);
      return Math.max(1.2, h);
    }
    case 'taroko': {
      // U型大理岩深峽谷：中央立霧溪河道 (x ≈ z*0.3) 深切至 y=0，兩側峭壁陡升至 11~16，東側太平洋海面 (x>17)
      // 清水斷崖：灣澳與岬角交錯的海岸線，崖頂到海面約一格半落下
      const coast = 15.6 + Math.sin(z * 0.42 + 1) * 0.8 + (fbm(z * 0.35 + 7, 3.1, 3) - 0.5) * 2.4;
      if (x > coast + 1.7) return -1.4;
      const riverCenter = Math.sin(z * 0.16) * 2.2;
      const distRiver = Math.abs(x - riverCenter);
      // 峽谷陡壁曲線
      let wall = 11.5 * (1 - Math.exp(-(distRiver ** 2.4) / 26));
      // 西側攀升至合歡山武嶺 (-14,-10)
      if (x < -5) {
        wall += 5.2 * Math.exp(-((x + 14) ** 2 + (z + 10) ** 2) / 48);
      }
      // 東口牌樓處開闊河口
      if (z > 9 && x > 6) {
        wall *= Math.max(0.18, 1 - (z - 8) * 0.08);
      }
      if (x > coast) wall = wall * (1 - ((x - coast) / 1.7) ** 1.6) - 1.4 * ((x - coast) / 1.7) ** 4;
      return distRiver < 1.85 ? -0.65 : wall;
    }
    case 'sheipa': {
      // 雪山主峰與碗狀一號圈谷 (-6,-5)，北端酒桶狀大霸尖山 (11,-9)，東南武陵七家灣溪谷 (7,10)
      let h = 2.0;
      // 雪山主峰山體
      h += 15.8 * Math.exp(-((x + 6.5) ** 2 + (z + 5.5) ** 2) / 36);
      // 一號冰河圈谷碗狀凹槽 (-3.5, -3.0)
      h -= 3.6 * Math.exp(-((x + 3.5) ** 2 + (z + 3.0) ** 2) / 8.5);
      // 聖稜線脊脈
      h += 9.5 * Math.exp(-((x - 2.5) ** 2 + (z + 7.2) ** 2) / 24);
      // 大霸尖山霸基與酒桶絕壁
      const dabaDist = Math.hypot(x - 11, z + 9);
      h += 10.2 * Math.exp(-(dabaDist ** 2) / 22);
      if (dabaDist < 2.2) h += 4.6; // 酒桶垂直岩峰
      // 觀霧山嶺 (-13, 8)
      h += 5.6 * Math.exp(-((x + 13) ** 2 + (z - 8) ** 2) / 30);
      // 七家灣溪河道凹槽
      const streamDist = Math.abs((x - 7) + (z - 10) * 0.45);
      if (z > 3 && x > 0 && streamDist < 2.1) {
        h = -0.55;
      }
      return h;
    }
    case 'kinmen': {
      // 四周環海島嶼，中央北側花崗岩太武山 (0,-7)=9.5，東南翟山花崗岩岬角 (11,7)，西北古寧頭沙灘與慈湖 (-13,-9)
      if (r > 19.5) return -1.3;
      let h = 1.65 * Math.min(1, (19.5 - r) / 3.5);
      // 太武山花崗岩峰
      h += 8.2 * Math.exp(-(x ** 2 + (z + 7) ** 2) / 18);
      // 翟山坑道山丘
      h += 3.8 * Math.exp(-((x - 11.5) ** 2 + (z - 7) ** 2) / 14);
      // 慈湖內灣水域 (7~12, -8~-3)
      if (Math.hypot(x - 10, z + 6) < 2.8) h = -0.6;
      return h;
    }
    case 'dongsha': {
      // 99% 海域：直徑大圓環礁 (半徑 13~15.5 微露礁盤)，西側東沙島 (-11.5, 1.5) 螃蟹螯抱小潟湖 (-9.8, 1.5)
      const ringDist = Math.abs(r - 14.2);
      let h = -1.35;
      if (ringDist < 1.6) {
        h = -0.15 + (1.6 - ringDist) * 0.16; // 環礁淺坪礁台
      } else if (r < 12.6) {
        h = -0.75; // 內潟湖淺海
      }
      // 東沙島珊瑚貝殼砂島（月牙蟹螯形）
      const dx = x + 11.5;
      const dz = z - 1.2;
      const dIsle = Math.hypot(dx * 0.85, dz * 1.15);
      if (dIsle < 4.2) {
        h = 1.35 * (1 - (dIsle / 4.2) ** 2) + 0.35;
        // 挖出島內小潟湖開口
        if (Math.hypot(x + 9.8, z - 1.2) < 1.65) {
          h = -0.45;
        }
      }
      return h;
    }
    case 'taijiang': {
      // 濕地魚塭與潟湖水道地形：多數為淺水 (-0.45) 與沙洲堤岸 (+0.95)
      let h = -0.48;
      // 遊客中心魚塭岸地與棧道島
      if (Math.hypot(x + 8, z - 10.5) < 3.2) h = 0.85;
      // 四草綠色隧道兩岸紅樹林土堤 (x around 8, z from 1 to 13)
      if (z > 0 && z < 14) {
        const distCanal = Math.abs(x - 8);
        if (distCanal > 1.5 && distCanal < 4.6) h = 0.95;
      }
      // 曾文溪口泥灘沙洲 (-2, -7)
      if (Math.hypot(x + 2, z + 7.5) < 4.2) h = 0.22;
      // 頂頭額離岸沙洲與沙丘 (x > 14 or z < -13)
      if (Math.hypot(x - 14.5, z + 8.5) < 3.8) h = 1.45;
      if (Math.hypot(x + 14, z + 5) < 3.2) h = 0.8;
      return h;
    }
    case 'penghu': {
      // 南方四島：四座玄武岩方山島嶼散布海面
      let h = -1.4;
      // 1. 東吉嶼 (9.5, 6.5)
      const d1 = Math.hypot((x - 9.2) * 0.85, (z - 6.5) * 0.8);
      if (d1 < 5.2) h = Math.max(h, d1 < 4.1 ? 3.8 + (4.1 - d1) * 0.45 : (5.2 - d1) * 3.2);
      // 2. 西吉嶼與北岸玄武岩海崖 (-9.5, -5.5)
      const d2 = Math.hypot((x + 9.2) * 0.8, (z + 6.2) * 0.95);
      if (d2 < 4.8) h = Math.max(h, d2 < 3.8 ? 4.4 : (4.8 - d2) * 4.0);
      // 3. 東嶼坪嶼梯田島 (0.5, 11.5)
      const d3 = Math.hypot(x - 0.5, z - 12.2);
      if (d3 < 3.2) h = Math.max(h, 3.2 * (1 - (d3 / 3.2) ** 1.6));
      // 4. 頭巾嶼玄武岩尖礁 (-3.5, -8.5)
      const d4 = Math.hypot(x + 3.2, z + 8.8);
      if (d4 < 2.1) h = Math.max(h, 3.6 * (1 - d4 / 2.1));
      return h;
    }
    case 'shoushan': {
      // 西南西子灣與高雄港航道水域，中央隆起高位珊瑚礁壽山 (0,-2)=11.2，南岸旗後山 (-4,13.5)=4.2，東北半屏山單面山 (12,-9)=6.2
      if (z > 9.5 && x < 2) {
        // 旗後山島岬 (-4, 13.5)
        const dQihou = Math.hypot((x + 4) * 0.8, (z - 13.8) * 1.1);
        if (dQihou < 3.2) return 3.8 * (1 - (dQihou / 3.2) ** 2);
        // 哨船頭英國領事館山丘 (-9, 9)
        const dConsul = Math.hypot(x + 9, z - 8.8);
        if (dConsul < 3.4) return 3.6 * (1 - (dConsul / 3.4) ** 2);
        return -1.1; // 高雄港第一港口航道與西子灣海面
      }
      if (x < -12 && z > 2) return -1.1; // 臺灣海峽西子灣外海
      let h = 1.4;
      // 壽山高位珊瑚礁主山體
      h += 10.2 * Math.exp(-((x - 0.5) ** 2 + (z + 2) ** 2) / 36);
      // 壽山觀景台山腰平台 (8, 5)
      h += 4.5 * Math.exp(-((x - 8) ** 2 + (z - 5) ** 2) / 18);
      // 半屏山石灰岩單面山 (12, -9)
      const dBan = Math.hypot(x - 12, z + 9);
      if (dBan < 4.5) {
        // 東南緩坡、西北陡崖單面山特徵
        const cliffCut = (x - 12) + (z + 9) < -0.6 ? 0.35 : 1.0;
        h += 5.6 * Math.exp(-(dBan ** 2) / 12) * cliffCut;
      }
      // 半屏湖生態濕地水池 (9, -5)
      if (Math.hypot(x - 9, z + 4.8) < 2.1) return -0.35;
      return h;
    }
    default:
      return 0;
  }
}

// 建築與活動空地 [x, z, 半徑, 指定高度(可省略)]，周圍會平順過渡
const PADS = {
  kenting: [[10, 8, 3.2], [-4.5, 9.5, 1.6], [7.5, 11, 1], [2.5, -2.5, 1.2]],
  yushan: [[0, -2, 0.9], [9, -11, 1.8], [-6, 5, 2.6], [-14, 12, 2.2], [-4.5, 9.5, 1.6], [9.2, 9, 0.9], [15, 9, 1.1], [-3.4, 7, 0.8]],
  yangmingshan: [[6, -10, 2.2], [-13, -6, 2.8], [-4.5, 9.5, 1.7], [11, 6, 3.6], [-4.2, 5.6, 1], [0, -3, 0.8]],
  taroko: [[13, 12, 2.6], [6, 6, 1.7, 3.2], [-14, -10, 2.2], [10.5, 13.5, 1.5], [3.2, 2.8, 0.7, 2.4]],
  sheipa: [[4.7, 10.8, 1.7, 0.7], [11.5, 14, 2.6, 1.6], [-13, 8, 2.4], [-4.5, 9.5, 1.6], [-3.5, 0.5, 1]],
  kinmen: [[-9.5, 6.5, 4.4, 1.7], [8.5, -3.2, 1.3, 1.6], [-4.5, 9.5, 1.5, 1.6], [-13, -8.5, 2.2, 1.2], [3, 6, 2, 1.7]],
  dongsha: [[-13, 1, 1.8, 1.2]],
  taijiang: [[-14, -5, 2.6, 0.9]],
  penghu: [[9.8, 4.8, 1.2, 4.9], [8.9, 8, 1.9, 4.6], [7.4, 4.5, 1, 4.8]],
  shoushan: [[-9, 8.8, 2, 3.4], [-4, 13.8, 1.1, 3.7], [8, 5, 2.3, 7.2], [14, 13, 3.6, 1.4], [-4.5, 9.5, 0.4]]
};
const ROUGH = { yushan: 2.6, sheipa: 2.6, taroko: 2, yangmingshan: 1.5, kenting: 1.4, shoushan: 1.8, kinmen: 1.1, penghu: 0.3, dongsha: 0.12, taijiang: 0.14 };

function detailed(id, x, z) {
  const h = baseHeight(id, x, z);
  const k = ROUGH[id] ?? 1;
  const m = Math.max(0.06, Math.min(1, (h - 0.4) / 5));
  const ridge = 1 - Math.abs(fbm(x * 0.32 + 40, z * 0.32 + 11, 4) * 2 - 1);
  return h + ((fbm(x * 0.3, z * 0.3, 4) - 0.5) * 1.1 + (ridge - 0.72) * 1.5) * k * m;
}
export function terrainHeight(id, x, z) {
  let h = detailed(id, x, z);
  if (id === 'taroko' && z > -19 && z < 15.6) {
    // 中橫公路路廊：在東岸岩壁上切出平台，臨溪側降低形成崖邊
    const d = x - (Math.sin(z * 0.16) * 2.2 + 3.15);
    if (d > -1.3 && d < 0.55) h = Math.min(h, 2.3);
    else if (d >= 0.55 && d < 1) h = Math.min(h, 2.3 + (h - 2.3) * ((d - 0.55) / 0.45));
  }
  for (const [px, pz, r, y] of PADS[id] || []) {
    const d = Math.hypot(x - px, z - pz);
    if (d > r * 1.9) continue;
    const t = d < r ? 1 : 1 - (d - r) / (r * 0.9);
    h += ((y ?? baseHeight(id, px, pz)) - h) * t * t * (3 - 2 * t);
  }
  return h;
}

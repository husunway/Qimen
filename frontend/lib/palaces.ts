// 上南下北，左东右西
export const LAYOUT = [4, 9, 2, 3, 5, 7, 8, 1, 6];

/** 天干、五行对应的颜色类，见 globals.css */
export const ELEMENTS: Record<string, string> = {
  甲: "wood", 乙: "wood", 丙: "fire", 丁: "fire", 戊: "earth",
  己: "earth", 庚: "metal", 辛: "metal", 壬: "water", 癸: "water",
  木: "wood", 火: "fire", 土: "earth", 金: "metal", 水: "water",
};

export type HomePalace = {
  name: string;
  element: string;
  gods: string[];
  stems: string[];
  star: string;
  gate: string;
};

/** 九宫本位：神、干、星、门未转动时各自所在的宫，与起局时间无关 */
export const HOME_PALACES: Record<number, HomePalace> = {
  1: { name: "坎", element: "水", gods: ["玄武"], stems: ["壬", "癸"], star: "天蓬", gate: "休" },
  2: { name: "坤", element: "土", gods: ["九地"], stems: [], star: "天芮", gate: "死" },
  3: { name: "震", element: "木", gods: ["六合"], stems: ["甲"], star: "天冲", gate: "伤" },
  4: { name: "巽", element: "木", gods: [], stems: ["乙"], star: "天辅", gate: "杜" },
  5: { name: "中", element: "土", gods: ["值符"], stems: ["戊", "己"], star: "天禽", gate: "" },
  6: { name: "乾", element: "金", gods: ["白虎", "九天"], stems: ["庚"], star: "天心", gate: "开" },
  7: { name: "兑", element: "金", gods: ["太阴"], stems: ["辛"], star: "天柱", gate: "惊" },
  8: { name: "艮", element: "土", gods: ["勾陈"], stems: [], star: "天任", gate: "生" },
  9: { name: "离", element: "火", gods: ["腾蛇", "朱雀"], stems: ["丙", "丁"], star: "天英", gate: "景" },
};

export const LIFE_STAGES = [
  "长生", "沐浴", "冠带", "临官", "帝旺", "衰", "病", "死", "墓", "绝", "胎", "养",
];

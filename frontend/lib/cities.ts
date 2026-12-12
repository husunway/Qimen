import type { Lang } from "./i18n";
export type City = { name: string; longitude: number; tz: string };

const CN = "Asia/Shanghai";

const china: [string, number][] = [
  ["北京", 116.41], ["上海", 121.47], ["天津", 117.2], ["重庆", 106.55],
  ["广州", 113.26], ["深圳", 114.06], ["杭州", 120.16], ["南京", 118.8],
  ["苏州", 120.59], ["武汉", 114.31], ["成都", 104.07], ["西安", 108.94],
  ["郑州", 113.63], ["长沙", 112.94], ["南昌", 115.86], ["合肥", 117.23],
  ["福州", 119.3], ["厦门", 118.09], ["济南", 117.12], ["青岛", 120.38],
  ["石家庄", 114.51], ["太原", 112.55], ["呼和浩特", 111.75], ["沈阳", 123.43],
  ["大连", 121.61], ["长春", 125.32], ["哈尔滨", 126.53], ["南宁", 108.37],
  ["海口", 110.2], ["贵阳", 106.63], ["昆明", 102.83], ["拉萨", 91.14],
  ["兰州", 103.83], ["西宁", 101.78], ["银川", 106.23], ["乌鲁木齐", 87.62],
];

export const DEFAULT_CITY: City = {
  name: "Thornhill, ON",
  longitude: -79.42,
  tz: "America/Toronto",
};

export const CITY_GROUPS: { label: string; cities: City[] }[] = [
  { label: "中国大陆", cities: china.map(([name, longitude]) => ({ name, longitude, tz: CN })) },
  {
    label: "其他地区",
    cities: [
      { name: "香港", longitude: 114.17, tz: "Asia/Hong_Kong" },
      { name: "澳门", longitude: 113.54, tz: "Asia/Macau" },
      { name: "台北", longitude: 121.56, tz: "Asia/Taipei" },
      { name: "新加坡", longitude: 103.82, tz: "Asia/Singapore" },
      { name: "吉隆坡", longitude: 101.69, tz: "Asia/Kuala_Lumpur" },
      { name: "曼谷", longitude: 100.5, tz: "Asia/Bangkok" },
      { name: "东京", longitude: 139.69, tz: "Asia/Tokyo" },
      { name: "首尔", longitude: 126.98, tz: "Asia/Seoul" },
      { name: "悉尼", longitude: 151.21, tz: "Australia/Sydney" },
      { name: "墨尔本", longitude: 144.96, tz: "Australia/Melbourne" },
      { name: "奥克兰", longitude: 174.76, tz: "Pacific/Auckland" },
      { name: "伦敦", longitude: -0.13, tz: "Europe/London" },
      { name: "巴黎", longitude: 2.35, tz: "Europe/Paris" },
      { name: "纽约", longitude: -74.01, tz: "America/New_York" },
      DEFAULT_CITY,
      { name: "多伦多", longitude: -79.38, tz: "America/Toronto" },
      { name: "芝加哥", longitude: -87.63, tz: "America/Chicago" },
      { name: "休斯敦", longitude: -95.37, tz: "America/Chicago" },
      { name: "丹佛", longitude: -104.99, tz: "America/Denver" },
      { name: "洛杉矶", longitude: -118.24, tz: "America/Los_Angeles" },
      { name: "旧金山", longitude: -122.42, tz: "America/Los_Angeles" },
      { name: "西雅图", longitude: -122.33, tz: "America/Los_Angeles" },
      { name: "温哥华", longitude: -123.12, tz: "America/Vancouver" },
    ],
  },
];

export const CITIES = CITY_GROUPS.flatMap((g) => g.cities);

const CITY_EN: Record<string, string> = {
  北京: "Beijing", 上海: "Shanghai", 天津: "Tianjin", 重庆: "Chongqing", 广州: "Guangzhou", 深圳: "Shenzhen",
  杭州: "Hangzhou", 南京: "Nanjing", 苏州: "Suzhou", 武汉: "Wuhan", 成都: "Chengdu", 西安: "Xi'an",
  郑州: "Zhengzhou", 长沙: "Changsha", 南昌: "Nanchang", 合肥: "Hefei", 福州: "Fuzhou", 厦门: "Xiamen",
  济南: "Jinan", 青岛: "Qingdao", 石家庄: "Shijiazhuang", 太原: "Taiyuan", 呼和浩特: "Hohhot", 沈阳: "Shenyang",
  大连: "Dalian", 长春: "Changchun", 哈尔滨: "Harbin", 南宁: "Nanning", 海口: "Haikou", 贵阳: "Guiyang",
  昆明: "Kunming", 拉萨: "Lhasa", 兰州: "Lanzhou", 西宁: "Xining", 银川: "Yinchuan", 乌鲁木齐: "Urumqi",
  香港: "Hong Kong", 澳门: "Macau", 台北: "Taipei", 新加坡: "Singapore", 吉隆坡: "Kuala Lumpur", 曼谷: "Bangkok",
  东京: "Tokyo", 首尔: "Seoul", 悉尼: "Sydney", 墨尔本: "Melbourne", 奥克兰: "Auckland", 伦敦: "London",
  巴黎: "Paris", 纽约: "New York", 多伦多: "Toronto", 芝加哥: "Chicago", 休斯敦: "Houston", 丹佛: "Denver",
  洛杉矶: "Los Angeles", 旧金山: "San Francisco", 西雅图: "Seattle", 温哥华: "Vancouver",
  中国大陆: "Mainland China", 其他地区: "Elsewhere",
};

/** 城市名（也用于分组名）按语言显示；设置里存的仍是中文名 */
export const cityLabel = (name: string, lang: Lang) =>
  lang === "zh" || !CITY_EN[name] ? name : lang === "en" ? CITY_EN[name] : `${name} ${CITY_EN[name]}`;

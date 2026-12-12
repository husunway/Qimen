/**
 * 黄历的英文（英文版用；中英对照版在中文旁注英文）。
 * 名目全部来自 lunar-javascript 的输出（宜忌、神煞、节日、圣诞……）；新版历法库若添了新名目，
 * tests/english.test.ts 会扫出没有译名的。神煞多为意译，冷僻的按字面译。
 */

import { BRANCH_PINYIN, DIRECTION_EN, SOLAR_TERM_EN, STEM_PINYIN, ZODIAC_EN, ganzhiEn } from "./terms.ts";

/** 宜忌事项 */
export const YIJI_EN: Record<string, string> = {
  嫁娶: "wedding", 纳采: "betrothal gifts", 订盟: "engagement", 订婚: "engagement", 祭祀: "offerings", 祈福: "praying for blessings",
  求嗣: "praying for children", 开光: "consecration", 出行: "travel", 赴任: "taking up a post", 入学: "starting school",
  开市: "opening a business", 立券: "signing contracts", 交易: "trading", 纳财: "receiving money", 动土: "breaking ground",
  修造: "building and repairs", 上梁: "raising the ridge beam", 入宅: "moving in", 移徙: "moving house", 安床: "placing a bed",
  作灶: "building a stove", 栽种: "planting", 求医: "seeing a doctor", 沐浴: "bathing", 理发: "haircut",
  会亲友: "visiting family and friends", 安葬: "burial", 破土: "breaking ground for a grave", 诸事不宜: "nothing advisable",
  解除: "clearing away", 扫舍: "cleaning the house", 余事勿取: "nothing else", 馀事勿取: "nothing else", 出火: "moving the hearth", 拆卸: "demolition",
  竖柱: "raising pillars", 开仓: "opening the granary", 出货财: "shipping goods", 纳畜: "buying livestock", 牧养: "raising animals",
  捕捉: "trapping", 畋猎: "hunting", 结网: "net making", 取渔: "fishing", 伐木: "felling trees", 修坟: "repairing graves",
  启钻: "exhumation", 入殓: "encoffining", 除服: "ending mourning", 成服: "beginning mourning", 移柩: "moving a coffin",
  谢土: "thanking the earth", 开池: "digging a pond", 开渠: "digging a channel", 穿井: "digging a well", 造仓: "building a granary",
  造屋: "building a house", 盖屋: "roofing", 起基: "laying foundations", 定磉: "setting pillar bases", 安门: "hanging doors",
  修门: "repairing doors", 平治道涂: "road repair", 筑堤: "building dikes", 补垣: "mending walls", 塞穴: "blocking holes",
  斋醮: "Taoist rites", 塑绘: "making statues and paintings", 裁衣: "tailoring", 冠笄: "coming-of-age rite", 问名: "asking names (betrothal)",
  安机械: "installing machinery", 经络: "weaving", 酝酿: "brewing", 进人口: "taking on people", 分居: "separating households",
  词讼: "lawsuits", 置产: "buying property", 合帐: "hanging bed curtains", 开柱眼: "drilling post holes", 掘井: "digging a well",
  治病: "treating illness", 针灸: "acupuncture", 雕刻: "carving", 归宁: "visiting parents", 求财: "seeking wealth",
  酬神: "thanking the gods", 见贵: "meeting important people", 乘船: "boarding a boat", 造庙: "building a temple", 造船: "building a boat",
  立碑: "erecting a tombstone", 无: "none", 教牛马: "training oxen and horses", 造畜稠: "building animal pens", 行丧: "funeral procession",
  探病: "visiting the sick", 挂匾: "hanging a plaque", 作梁: "making beams", 安香: "setting up an altar", 整手足甲: "trimming nails",
  破屋: "demolishing a house", 坏垣: "knocking down walls", 断蚁: "getting rid of ants", 架马: "setting up trestles",
  开生坟: "preparing a tomb in advance", 合寿木: "making a coffin in advance", 习艺: "learning a craft", 安碓磑: "installing a mortar and millstone",
  放水: "draining water", 修饰垣墙: "decorating walls", 合脊: "closing the roof ridge", 造车器: "making carts", 纳婿: "taking in a son-in-law",
  开厕: "building a toilet", 归岫: "returning home", 割蜜: "harvesting honey", 普渡: "rite for wandering souls", 雇佣: "hiring help",
  造桥: "building a bridge",
};

/** 十二天神（黄道黑道） */
export const TIANSHEN_EN: Record<string, string> = {
  青龙: "Azure Dragon", 明堂: "Bright Hall", 天刑: "Heavenly Punishment", 朱雀: "Vermilion Bird", 金匮: "Golden Casket", 天德: "Heavenly Virtue",
  白虎: "White Tiger", 玉堂: "Jade Hall", 天牢: "Heavenly Prison", 玄武: "Black Tortoise", 司命: "Life Controller", 勾陈: "Hook Array",
};

/** 建除十二值星 */
export const ZHIXING_EN: Record<string, string> = {
  建: "Establish", 除: "Remove", 满: "Full", 平: "Balance", 定: "Settle", 执: "Hold",
  破: "Break", 危: "Danger", 成: "Success", 收: "Receive", 开: "Open", 闭: "Close",
};

/** 二十八宿，按宿名第一个字查 */
export const XIU_EN: Record<string, string> = {
  角: "Horn", 亢: "Neck", 氐: "Root", 房: "Room", 心: "Heart", 尾: "Tail", 箕: "Winnowing Basket",
  斗: "Dipper", 牛: "Ox", 女: "Girl", 虚: "Emptiness", 危: "Rooftop", 室: "Encampment", 壁: "Wall",
  奎: "Legs", 娄: "Bond", 胃: "Stomach", 昴: "Hairy Head", 毕: "Net", 觜: "Turtle Beak", 参: "Three Stars",
  井: "Well", 鬼: "Ghost", 柳: "Willow", 星: "Star", 张: "Extended Net", 翼: "Wings", 轸: "Chariot",
};

/** 二十八宿：虚日鼠 → Emptiness mansion */
export const xiuEn = (name: string) => (XIU_EN[name[0]] ? `${XIU_EN[name[0]]} mansion` : name);

export const XINGZUO_EN: Record<string, string> = {
  摩羯座: "Capricorn", 水瓶座: "Aquarius", 双鱼座: "Pisces", 白羊座: "Aries", 金牛座: "Taurus", 双子座: "Gemini",
  巨蟹座: "Cancer", 狮子座: "Leo", 处女座: "Virgo", 天秤座: "Libra", 天蝎座: "Scorpio", 射手座: "Sagittarius",
};

export const NAYIN_EN: Record<string, string> = {
  海中金: "Gold in the Sea", 炉中火: "Fire in the Furnace", 大林木: "Wood of the Great Forest", 路旁土: "Earth by the Roadside",
  剑锋金: "Gold of the Sword Blade", 山头火: "Fire on the Mountain Top", 涧下水: "Water in the Ravine", 城头土: "Earth on the City Wall",
  白蜡金: "White Wax Gold", 杨柳木: "Willow Wood", 泉中水: "Spring Water", 屋上土: "Earth on the Roof", 霹雳火: "Thunderbolt Fire",
  松柏木: "Pine and Cypress Wood", 长流水: "Long-Flowing Water", 沙中金: "Gold in the Sand", 山下火: "Fire below the Mountain",
  平地木: "Wood of the Plain", 壁上土: "Earth on the Wall", 金箔金: "Gold Leaf", 覆灯火: "Lamp Fire", 天河水: "Water of the Milky Way",
  大驿土: "Earth of the Great Road", 钗钏金: "Hairpin Gold", 桑柘木: "Mulberry Wood", 大溪水: "Water of the Great Stream",
  沙中土: "Earth in the Sand", 天上火: "Fire in the Sky", 石榴木: "Pomegranate Wood", 大海水: "Water of the Great Sea",
};

/** 彭祖百忌 */
export const PENGZU_EN: Record<string, string> = {
  甲不开仓财物耗散: "Jia: don't open granaries, or wealth drains away",
  乙不栽植千株不长: "Yi: don't plant, or a thousand seedlings won't grow",
  丙不修灶必见灾殃: "Bing: don't repair the stove, or disaster follows",
  丁不剃头头必生疮: "Ding: don't shave your head, or sores will grow",
  戊不受田田主不祥: "Wu: don't accept land, or its owner suffers",
  己不破券二比并亡: "Ji: don't break contracts, or both sides lose",
  庚不经络织机虚张: "Geng: don't weave, or the loom stands idle",
  辛不合酱主人不尝: "Xin: don't make sauce, or the master won't taste it",
  壬不泱水更难提防: "Ren: don't release water, or it will be hard to hold back",
  癸不词讼理弱敌强: "Gui: don't go to court, or your case is weak and your opponent strong",
  子不问卜自惹祸殃: "Zi: don't consult diviners, or you bring trouble on yourself",
  丑不冠带主不还乡: "Chou: don't hold a capping rite, or the master won't return home",
  寅不祭祀神鬼不尝: "Yin: don't make offerings, or the spirits won't accept them",
  卯不穿井水泉不香: "Mao: don't dig wells, or the water won't be sweet",
  辰不哭泣必主重丧: "Chen: don't weep, or another death will follow",
  巳不远行财物伏藏: "Si: don't travel far, or your wealth will be hidden away",
  午不苫盖屋主更张: "Wu: don't thatch roofs, or the owner will have to move",
  未不服药毒气入肠: "Wei: don't take medicine, or poison enters the gut",
  申不安床鬼祟入房: "Shen: don't set up a bed, or ghosts enter the room",
  酉不会客醉坐颠狂: "You: don't host guests, or they'll get drunk and rowdy",
  戌不吃犬作怪上床: "Xu: don't eat dog, or strange things come to bed",
  亥不嫁娶不利新郎: "Hai: don't marry, or it bodes ill for the groom",
};

/** 吉神凶煞 */
export const SPIRIT_EN: Record<string, string> = {
  无: "none",
  // 吉神
  月空: "Month Void", 母仓: "Mother Granary", 三合: "Three Harmonies", 天喜: "Heavenly Joy", 天医: "Heavenly Doctor", 玉宇: "Jade Palace",
  除神: "Clearing Spirit", 青龙: "Azure Dragon", 鸣吠: "Crowing and Barking", 月德合: "Month Virtue Union", 金堂: "Golden Hall", 明堂: "Bright Hall",
  时阳: "Seasonal Yang", 生气: "Vital Qi", 王日: "King Day", 官日: "Official Day", 敬安: "Respectful Peace", 金匮: "Golden Casket",
  鸣吠对: "Crowing and Barking Pair", 月恩: "Month Grace", 守日: "Guarding Day", 不将: "Bujiang", 要安: "Essential Peace", 时德: "Seasonal Virtue",
  相日: "Minister Day", 吉期: "Lucky Period", 五合: "Five Unions", 民日: "People Day", 天巫: "Heavenly Shaman", 福德: "Fortune and Virtue",
  天仓: "Heavenly Granary", 宝光: "Precious Light", 四相: "Four Ministers", 天马: "Heavenly Horse", 天德合: "Heavenly Virtue Union",
  时阴: "Seasonal Yin", 六仪: "Six Rites", 玉堂: "Jade Hall", 解神: "Releasing Spirit", 普护: "Universal Protection", 阳德: "Yang Virtue",
  五富: "Five Riches", 福生: "Fortune Born", 司命: "Life Controller", 天恩: "Heavenly Grace", 临日: "Arriving Day", 天德: "Heavenly Virtue",
  月德: "Month Virtue", 圣心: "Holy Heart", 阴德: "Yin Virtue", 驿马: "Post Horse", 天后: "Heavenly Empress", 益后: "Benefiting Heirs",
  六合: "Six Harmonies", 续世: "Continuing Generations", 天赦: "Heavenly Pardon", 天愿: "Heavenly Wish", 阴神: "Yin Spirit", 解除: "Release",
  天符: "Heavenly Talisman",
  // 凶煞
  九坎: "Nine Pits", 九焦: "Nine Scorches", 土符: "Earth Talisman", 大煞: "Great Sha", 五离: "Five Partings", 河魁: "River Chief",
  大时: "Great Time", 大败: "Great Defeat", 咸池: "Salty Pool", 五虚: "Five Voids", 九空: "Nine Voids", 往亡: "Going to Ruin",
  天刑: "Heavenly Punishment", 游祸: "Wandering Calamity", 血支: "Blood Branch", 重日: "Double Day", 朱雀: "Vermilion Bird",
  月建: "Month Establishment", 小时: "Lesser Time", 月厌: "Month Loathing", 地火: "Earth Fire", 土府: "Earth Mansion", 劫煞: "Robbery Sha",
  天贼: "Heavenly Thief", 灾煞: "Disaster Sha", 天火: "Heavenly Fire", 致死: "Deadly", 月煞: "Month Sha", 月虚: "Month Emptiness",
  白虎: "White Tiger", 厌对: "Loathing Opposite", 招摇: "Zhaoyao", 死气: "Dead Qi", 月害: "Month Harm", 小耗: "Lesser Loss",
  四废: "Four Wastes", 天牢: "Heavenly Prison", 月破: "Month Breaker", 大耗: "Great Loss", 四击: "Four Strikes", 八专: "Eight Exclusives",
  元武: "Black Tortoise", 玄武: "Black Tortoise", 阳破阴冲: "Yang Break, Yin Clash", 复日: "Repeat Day", 勾陈: "Hook Array",
  天罡: "Heavenly Gang", 月刑: "Month Punishment", 天吏: "Heavenly Official", 四忌: "Four Taboos", 六蛇: "Six Snakes", 归忌: "Return Taboo",
  血忌: "Blood Taboo", 逐阵: "Chasing Formation", 触水龙: "Touching the Water Dragon", 阳错: "Yang Error", 八风: "Eight Winds",
  地囊: "Earth Sack", 死神: "Death Spirit", 四耗: "Four Losses", 四穷: "Four Exhaustions", 大会: "Great Meeting", 阴错: "Yin Error",
  五墓: "Five Tombs", 八龙: "Eight Dragons", 阴道冲阳: "Yin Path Clashes Yang", 孤辰: "Lonely Star", 阴位: "Yin Position",
  行狠: "Fierce Conduct", 了戾: "Perverse End", 岁薄: "Thin Year", 阴阳交破: "Yin-Yang Cross Break", 绝阴: "Extreme Yin",
  小会: "Lesser Meeting", 纯阳: "Pure Yang", 七鸟: "Seven Birds", 阳错阴冲: "Yang Error, Yin Clash", 天狗: "Heavenly Dog",
  九虎: "Nine Tigers", 成日: "Completion Day", 孤阳: "Lonely Yang", 三丧: "Three Mournings", 鬼哭: "Ghost Crying", 大退: "Great Retreat",
  四离: "Four Partings", 阴阳俱错: "Yin and Yang Both Wrong", 阴阳击冲: "Yin-Yang Strike", 三阴: "Three Yin", 七符: "Seven Talismans",
  绝阳: "Extreme Yang", 纯阴: "Pure Yin", 单阴: "Single Yin",
};

/** 方位里的吉神 */
export const POSITION_EN: Record<string, string> = {
  喜神: "God of Joy", 福神: "God of Fortune", 财神: "God of Wealth", 阳贵人: "Daytime Noble", 阴贵人: "Night-time Noble",
};

const TAI_PLACE: [string, string][] = [
  ["占大门", "the main gate"], ["占门", "the door"], ["占房", "the room"], ["占碓", "the mortar"], ["占", ""],
  ["厨灶", "the kitchen stove"], ["仓库", "the storeroom"], ["房床", "the bed"], ["碓磨", "the mortar and millstone"],
  ["大门", "the main gate"], ["门", "the door"], ["床", "the bed"], ["炉", "the furnace"], ["栖", "the roost"], ["厕", "the toilet"],
  ["碓", "the mortar"], ["磨", "the millstone"],
];

/** 胎神：「厨灶炉 外东南」→「the kitchen stove and the furnace, outside to the southeast」 */
export function taiShenEn(s: string): string {
  const [where, area = ""] = s.split(" ");
  const parts: string[] = [];
  let rest = where;
  while (rest) {
    const hit = TAI_PLACE.find(([zh]) => rest.startsWith(zh));
    if (!hit) return s;
    if (hit[1]) parts.push(hit[1]);
    rest = rest.slice(hit[0].length);
  }
  const m = /^(房内|外)(.*)$/.exec(area);
  const dir = m ? (DIRECTION_EN[`${m[2]}方`] ?? DIRECTION_EN[m[2]] ?? (m[2] === "中" ? "center" : m[2])) : "";
  const place = m ? (m[1] === "房内" ? `inside the room, ${dir === "center" ? "in the center" : `to the ${dir}`}` : `outside, to the ${dir}`) : area;
  const things = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0];
  return `${things}; ${place}`;
}

/** 冲：「(甲子)鼠」→「Rat (Jia-Zi)」 */
export function chongEn(s: string): string {
  const m = /^\((..)\)(.)$/.exec(s);
  return m ? `${ZODIAC_EN[m[2]] ?? m[2]} (${ganzhiEn(m[1])})` : s;
}

/** 斋日 */
export const ZHAI_EN: Record<string, string> = {
  朔望斋: "New- and full-moon fast", 十斋日: "Ten fast days", 观音斋: "Guanyin fast", 杨公忌: "Yang Gong taboo day",
};

/** 公历、农历节日和法定假日 */
export const FESTIVAL_EN: Record<string, string> = {
  元旦节: "New Year's Day", 元旦: "New Year's Day", 腊八节: "Laba Festival", 情人节: "Valentine's Day", 除夕: "New Year's Eve", 春节: "Spring Festival",
  元宵节: "Lantern Festival", 妇女节: "Women's Day", 植树节: "Arbor Day", 消费者权益日: "Consumer Rights Day", 龙头节: "Dragon Head Festival",
  全国中小学生安全教育日: "School Safety Day", 愚人节: "April Fools' Day", 清明节: "Qingming Festival", 劳动节: "Labour Day",
  青年节: "Youth Day", 母亲节: "Mother's Day", 全国助残日: "Day for Helping the Disabled", 儿童节: "Children's Day", 父亲节: "Father's Day",
  端午节: "Dragon Boat Festival", 建党节: "Party Founding Day", 建军节: "Army Day", 七夕节: "Qixi Festival", 教师节: "Teachers' Day",
  全民国防教育日: "National Defence Education Day", 中秋节: "Mid-Autumn Festival", 国庆节: "National Day", 世界住房日: "World Habitat Day",
  重阳节: "Double Ninth Festival", 万圣节前夜: "Halloween", 万圣节: "All Saints' Day", 感恩节: "Thanksgiving", 平安夜: "Christmas Eve",
  圣诞节: "Christmas", 抗战胜利日: "Victory Day", 国庆中秋: "National Day and Mid-Autumn",
  // 民俗
  驱傩日: "Exorcism Day", 尾牙: "Year-End Feast", 祭灶日: "Stove God Day", 接神日: "Welcoming the Gods", 隔开日: "Gekai Day",
  人日: "Human Day", 谷日: "Grain Day", 顺星节: "Star Festival", 天日: "Heaven Day", 地日: "Earth Day", 天穿节: "Mending Heaven Day",
  填仓节: "Granary Filling Day", 中和节: "Zhonghe Festival", 社日节: "Earth God Day", 春社: "Spring Earth God Day", 寒食节: "Cold Food Festival",
  上巳节: "Shangsi Festival", 分龙节: "Dragon Parting Day", 会龙节: "Dragon Meeting Day", 天贶节: "Heavenly Gift Day", 观莲节: "Lotus Viewing Day",
  五谷母节: "Grain Mother Day", 中元节: "Ghost Festival", 财神节: "God of Wealth Day", 地藏节: "Ksitigarbha Day", 天灸日: "Heavenly Moxa Day",
  秋社: "Autumn Earth God Day", 寒衣节: "Winter Clothes Day", 十成节: "Shicheng Day", 下元节: "Xiayuan Festival", 正月晦: "Last Day of the 1st Month",
  ...SOLAR_TERM_EN,
};

/** 圣诞的神名（去掉「圣诞」「成道」等字尾之后） */
const DEITY_EN: Record<string, string> = {
  阿弥陀佛: "Amitabha Buddha", 太阳日宫: "the Sun Palace", 张仙: "Immortal Zhang", 掠刷大夫: "Official Lüeshua", 北方五道: "General Wudao of the North",
  南岳大帝: "the Emperor of the Southern Peak", 天猷上帝: "Lord Tianyou", 五岳: "the Five Sacred Peaks", 华严菩萨: "Huayan Bodhisattva",
  五殿阎罗天子: "King Yama of the Fifth Court", 玉皇上帝: "the Jade Emperor", 三元: "the Three Officials", 长春真人: "Perfected Changchun",
  一殿秦广王: "King Qinguang of the First Court", 福德土地正神: "the Earth God", 文昌帝君: "Wenchang, God of Literature", 东华帝君: "Lord Donghua",
  释迦牟尼佛: "Shakyamuni Buddha", 三殿宋帝王: "King Songdi of the Third Court", 张大帝: "Emperor Zhang", 太上老君: "Laozi",
  东方杜将军: "General Du of the East", 四殿五官王: "King Wuguan of the Fourth Court", 观音大士: "Guanyin", 普贤菩萨: "Samantabhadra Bodhisattva",
  二殿楚江王: "King Chujiang of the Second Court", 玄天上帝: "the Dark Emperor of Heaven", 六殿卞城王: "King Biancheng of the Sixth Court",
  中央五道: "General Wudao of the Center", 昊天上帝: "the Lord of Vast Heaven", 玄坛: "Marshal Xuantan", 准提菩萨: "Cundi Bodhisattva",
  中岳大帝: "the Emperor of the Central Peak", 后土娘娘: "Houtu, Goddess of the Earth", 三茅: "the Three Mao Brothers", 子孙娘娘: "the Goddess of Children",
  七殿泰山王: "King Taishan of the Seventh Court", 苍颉至圣先师: "Cangjie, Sage of Writing", 东岳大帝: "the Emperor of the Eastern Peak",
  八殿都市王: "King Dushi of the Eighth Court", 文殊菩萨: "Manjushri Bodhisattva", 善恶童子: "the Boys of Good and Evil",
  九殿平等王: "King Pingdeng of the Ninth Court", 纯阳祖师: "Patriarch Lü Dongbin", 钟离祖师: "Patriarch Zhongli", 十殿转轮王: "King Zhuanlun of the Tenth Court",
  紫徽大帝: "Emperor Ziwei", 眼光圣母: "the Holy Mother of Eyesight", 南极长生大帝: "the Emperor of Long Life of the South Pole",
  南方五道: "General Wudao of the South", 天下都城隍: "the City God of All Under Heaven", 炳灵公: "Duke Bingling", 关圣: "Lord Guan", 张天师: "Celestial Master Zhang",
  孝娥神: "Cao E, the Filial Maiden", 韦驮菩萨: "Skanda Bodhisattva", 金粟如来: "the Golden Grain Tathagata", 观世音菩萨: "Guanyin Bodhisattva",
  南方火神: "the Fire God of the South", 雷祖: "the Thunder Patriarch", 关帝: "Emperor Guan", 魁星: "Kuixing, God of Examinations",
  长真谭真人: "Perfected Tan Changzhen", 大势至菩萨: "Mahasthamaprapta Bodhisattva", 西王母: "the Queen Mother of the West", 太岁: "Taisui, God of the Year",
  增福财神: "the God of Wealth", 许真君: "Perfected Lord Xu", 北斗: "the Northern Dipper", 司命灶君: "the Stove God", 雷声大帝: "the Emperor of Thunder",
  北斗大帝: "the Emperor of the Northern Dipper", 西方五道: "General Wudao of the West", 天曹掠刷真君: "Perfected Lord Lüeshua",
  汉恒候张显王: "King Zhang Xian", 灶君夫人: "the Stove God's Wife", 至圣先师孔子: "Confucius", 南斗: "the Southern Dipper",
  北斗九星: "the Nine Stars of the Northern Dipper", 五瘟神: "the Five Plague Gods", 斗母: "Doumu, Mother of the Dipper", 酆都大帝: "the Emperor of Fengdu",
  孟婆尊神: "Meng Po", 金龙四大王: "the Golden Dragon King", 药师琉璃光佛: "the Medicine Buddha", 四天王: "the Four Heavenly Kings",
  达摩祖师: "Bodhidharma", 北极紫徽大帝: "Emperor Ziwei of the North Pole", 西岳大帝: "the Emperor of the Western Peak",
  太乙救苦天尊: "Taiyi, Saviour from Suffering", 地藏菩萨: "Ksitigarbha Bodhisattva", 日光菩萨: "Sunlight Bodhisattva",
  监斋菩萨: "the Kitchen Guardian Bodhisattva", 弥勒菩萨: "Maitreya Bodhisattva", 定光佛: "Dipankara Buddha", 药王菩萨: "the Medicine King Bodhisattva",
  伽蓝菩萨: "Sangharama Bodhisattva", 观音菩萨: "Guanyin Bodhisattva", 龙树菩萨: "Nagarjuna Bodhisattva", 月光菩萨: "Moonlight Bodhisattva",
  燃灯佛: "Dipankara Buddha", 摩利支天菩萨: "Marici Bodhisattva", 福德正神: "the Earth God",
  东北方度仙上圣天尊同梵炁始青天君: "the Heavenly Worthy of the Northeast", 鲁班先师: "Master Lu Ban", 重阳祖师: "Patriarch Wang Chongyang",
  天神: "the heavenly spirits", 郝真人: "Perfected Hao", 孙真人: "Perfected Sun", 孙祖清静元君: "Sun Bu'er", 关圣帝君: "Lord Guan",
  上元天官: "the Heavenly Official", 老祖天师: "the Ancestral Celestial Master", 勾陈天皇大帝: "Emperor Gouchen", 土地正神: "the Earth God",
  姜太公: "Jiang Taigong", 文昌梓潼帝君: "Wenchang, God of Literature", 东方玉宝星上天尊同青帝九炁天君: "the Heavenly Worthy of the East",
  度人无量葛真君: "Perfected Lord Ge", 慈航真人: "Perfected Cihang", 眼光娘娘: "the Goddess of Eyesight", 天师张大真人: "Celestial Master Zhang",
  财神赵公元帅: "Marshal Zhao, God of Wealth", 三茅真君: "the Three Perfected Lords Mao", 太阳星君: "the Sun Lord",
  东南方好生度命天尊同梵炁始丹天君: "the Heavenly Worthy of the Southeast", 天后妈祖: "Mazu, Empress of Heaven", 鬼谷先师: "Master Guiguzi",
  长生谭真君: "Perfected Lord Tan", 何仙姑: "He Xiangu", 吕祖纯阳祖师: "Patriarch Lü Dongbin", 北极紫微大帝: "Emperor Ziwei of the North Pole",
  泰山圣母碧霞元君: "Bixia Yuanjun of Mount Tai", 华佗神医先师: "Hua Tuo, the Divine Physician", 眼光圣母娘娘: "the Holy Mother of Eyesight",
  神农先帝: "Shennong, the Divine Farmer", 南方雷祖: "the Thunder Patriarch of the South", 地祗温元帅: "Marshal Wen", 雷霆邓天君: "Celestial Lord Deng",
  灵宝天尊: "the Heavenly Worthy of Numinous Treasure", 南方玄真万福天尊同赤帝三炁天君: "the Heavenly Worthy of the South", 城隍爷: "the City God",
  关平太子: "Prince Guan Ping", 马祖丹阳真人: "Perfected Ma Danyang", 紫青白祖师: "Patriarch Bai Ziqing", 南斗星君: "the Star Lord of the Southern Dipper",
  刘海蟾祖师: "Patriarch Liu Haichan", 灵官王天君: "Celestial Lord Wang Lingguan", 火神: "the Fire God",
  南极大帝中方雷祖: "the Emperor of the South Pole", 西南方太灵虚皇天尊同梵炁始素天君: "the Heavenly Worthy of the Southwest", 二郎真君: "Erlang Shen",
  西方雷祖: "the Thunder Patriarch of the West", 中元地官大帝: "the Earth Official", 王母娘娘: "the Queen Mother of the West",
  财帛星君文财神增福相公李诡祖: "Li Guizu, God of Wealth", 张三丰祖师: "Patriarch Zhang Sanfeng", 九天司命灶君: "the Stove God",
  北方雷祖: "the Thunder Patriarch of the North", 北岳大帝: "the Emperor of the Northern Peak", 西方太妙至极天尊同白帝七炁天君: "the Heavenly Worthy of the West",
  太阴星君: "the Moon Lady", 北斗九皇: "the Nine Sovereigns of the Northern Dipper", 斗姥元君: "Doumu, Mother of the Dipper", 重阳帝君: "Lord Chongyang",
  萨翁真君: "Perfected Lord Sa", 五显灵官马元帅: "Marshal Ma", 西北方无量太华天尊同梵炁始玄天君: "the Heavenly Worthy of the Northwest",
  东皇大帝: "Emperor Donghuang", 三茅应化真君: "the Three Perfected Lords Mao", 天曹诸司五岳五帝: "the Five Peaks and Five Emperors",
  下元水官大帝: "the Water Official", 地母娘娘: "the Earth Mother", 长春邱真君: "Perfected Lord Qiu Changchun", 湘子韩祖: "Han Xiangzi",
  元始天尊: "the Primordial Heavenly Worthy", 北方玄上玉宸天尊同黑帝五炁天君: "the Heavenly Worthy of the North",
  长春邱真人: "Qiu Chuji", 长春刘真人: "Liu Yuanran", 太清道德天尊: "Laozi", 谭祖长真真人: "Tan Chuduan", 王祖玉阳真人: "Wang Chuyi",
  刘祖长生真人: "Liu Chuxuan", 清静孙真君: "Sun Bu'er", 慈航: "Cihang (Guanyin)", 虚靖天师: "Celestial Master Xujing",
};

/** 字尾：先长后短 */
const SUFFIX: [string, (x: string) => string][] = [
  ["圣诞", (x) => `Birthday of ${x}`],
  ["诞辰", (x) => `Birthday of ${x}`],
  ["诞降", (x) => `Birth of ${x}`],
  ["诞", (x) => `Birthday of ${x}`],
  ["成道之辰", (x) => `Enlightenment of ${x}`],
  ["成道日", (x) => `Enlightenment of ${x}`],
  ["成道", (x) => `Enlightenment of ${x}`],
  ["出家", (x) => `Renunciation of ${x}`],
  ["涅槃", (x) => `Nirvana of ${x}`],
  ["飞升日", (x) => `Ascension of ${x}`],
  ["飞升", (x) => `Ascension of ${x}`],
  ["得道之辰", (x) => `${x} attain the Way`],
  ["降世之辰", (x) => `Descent of ${x}`],
  ["降世", (x) => `Descent of ${x}`],
  ["降神", (x) => `Descent of ${x}`],
  ["下降", (x) => `Descent of ${x}`],
  ["降", (x) => `Descent of ${x}`],
];

/** 整个名字直接译的（不是「神名＋字尾」的） */
const SAINT_WHOLE: Record<string, string> = {
  月望: "Full Moon Day", 四天王巡行: "Patrol of the Four Heavenly Kings", 杨公忌: "Yang Gong taboo day", 天地仓开日: "Granaries of Heaven and Earth Open",
  王侯腊: "Kings' La Festival", 王侯腊之辰: "Kings' La Festival", 释迦如来成佛之辰: "Shakyamuni Becomes a Buddha",
  "初旬内戊日，亦名王侯腊": "First Wu day of the month (Kings' La)", 太素三元君朝真: "Three Primordial Ladies Pay Court",
  天地交道: "Heaven and Earth Meet", 司今朝天奏人善恶: "The Recorder Reports Human Deeds to Heaven",
  "三清玉帝同降，考察善恶": "The Three Pure Ones and the Jade Emperor Descend to Judge Deeds", "诸神下降，察访善恶": "All Gods Descend to Inspect Deeds",
  "天腊，玉帝校世人神气禄命": "Heavenly La: the Jade Emperor Reviews Human Fates", 万神都会: "Gathering of All Gods", 五虚忌: "Five Voids taboo",
  六耗忌: "Six Losses taboo", 上会日: "Upper Assembly Day", 上元神会: "Upper Assembly of the Gods", 三尸神奏事: "The Three Corpse Spirits Report to Heaven",
  至圣先师孔子讳辰: "Confucius's Memorial Day", 牛鬼神出: "Ox Ghosts Come Out", 万神善会: "Benevolent Assembly of All Gods",
  "南斗、北斗、西斗同降": "The Southern, Northern and Western Dippers Descend", 地腊: "Earthly La Festival", 地腊之辰: "Earthly La Festival",
  五帝校定生人官爵: "The Five Emperors Assign Ranks to the Living", 九毒日: "Nine Poison Day", 夜子时为天地交泰: "Heaven and Earth Unite at Midnight",
  天地元气造化万物之辰: "Primal Qi Creates All Things", 南赡部洲转大轮: "The Great Wheel Turns in Jambudvipa", 中会日: "Middle Assembly Day",
  道德腊: "Daode La Festival", 道德腊之辰: "Daode La Festival", 五帝校生人善恶: "The Five Emperors Judge the Living", 阴毒日: "Yin Poison Day",
  地官校籍: "The Earth Official Reviews the Records", 太明朝元: "Taiming Court Assembly", 天人兴福之辰: "Heaven and People Bring Blessings",
  四天会事: "Assembly of the Four Heavens", 宜戒: "Day for Abstinence", 日宫月宫会合: "The Sun and Moon Palaces Meet", 民岁腊: "People's La Festival",
  民岁腊之辰: "People's La Festival", 下会日: "Lower Assembly Day", 天曹考察: "Celestial Bureau Inspection", 佛涅槃日: "The Buddha's Nirvana Day",
  下元水府校籍: "The Water Bureau Reviews the Records", 诸神考校: "All Gods Review", 佛吉祥日: "The Buddha's Auspicious Day", 佛欢喜日: "The Buddha's Joyful Day",
  五行会: "Five Elements Assembly", 天会: "Heaven Assembly", 人会: "Human Assembly", 月会: "Moon Assembly", 星辰会: "Stars Assembly", 日会: "Sun Assembly",
  四时会: "Four Seasons Assembly", 祭灶王: "Offerings to the Stove God", 玉帝巡天: "The Jade Emperor Tours Heaven", 地会: "Earth Assembly",
  天腊之辰: "Heavenly La Festival", 举迁赏会: "Assembly of Promotions and Rewards", 庆生中会: "Middle Assembly Celebrating Life",
  建生大会: "Great Assembly of Life", 太乙救苦: "Taiyi, Saviour from Suffering",
};

/** 三教节日的英文名；查不到为 undefined */
export function saintEn(name: string): string | undefined {
  if (SAINT_WHOLE[name]) return SAINT_WHOLE[name];
  const plain = name.replace(/\(.*?\)/g, "");
  for (const [suffix, f] of SUFFIX) {
    if (plain.endsWith(suffix) && plain.length > suffix.length) {
      const deity = DEITY_EN[plain.slice(0, -suffix.length)];
      if (deity) return f(deity);
    }
  }
  return undefined;
}

/** 格子里的短名：去掉「Birthday of」等，取神名 */
export function saintShortEn(name: string): string | undefined {
  const en = saintEn(name);
  return en?.replace(/^(Birthday|Birth|Enlightenment|Renunciation|Nirvana|Ascension|Descent) of (the )?/, "").replace(/,.*$/, "");
}

/** 节日（公历、农历、民俗、节气、三教）统一查英文 */
export const festivalEn = (name: string) => FESTIVAL_EN[name] ?? saintEn(name);

/** 农历月名：正 → 1st month；闰四 → leap 4th month */
const MONTH_NUM: Record<string, number> = { 正: 1, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, 冬: 11, 十一: 11, 腊: 12, 十二: 12 };
export const lunarMonthNumber = (m: string) => MONTH_NUM[m.replace(/^闰/, "").replace(/月$/, "")];

/** 中文数字（〇一二…）年份：二五七〇 → 2570 */
export const chineseDigits = (s: string) => s.replace(/[〇零一二三四五六七八九]/g, (c) => String("〇一二三四五六七八九".indexOf(c === "零" ? "〇" : c)));

/** 十二时辰：子时 → Zi hour */
export const hourEn = (name: string) => `${BRANCH_PINYIN[name[0]] ?? name[0]} hour`;

/** 方位：西南 → southwest；煞南 → south */
export const directionEn = (s: string) => DIRECTION_EN[`${s}方`] ?? DIRECTION_EN[s] ?? s;

export { STEM_PINYIN };

/** toEnglish 用的总表 */
export const ALMANAC_EN: Record<string, string> = {
  ...YIJI_EN,
  ...TIANSHEN_EN,
  ...ZHIXING_EN,
  ...SPIRIT_EN,
  ...XINGZUO_EN,
  ...NAYIN_EN,
  ...PENGZU_EN,
  ...POSITION_EN,
  ...ZHAI_EN,
  ...FESTIVAL_EN,
  ...SAINT_WHOLE,
  黄道: "auspicious",
  黑道: "inauspicious",
  建除: "day officers",
  值星: "day officer",
  二十八宿: "28 mansions",
  星宿: "mansion",
  节气: "solar term",
  宜: "good for",
  忌: "avoid",
  冲: "clash",
  煞: "sha",
  冲煞: "clash",
  胎神: "fetal spirit",
  彭祖百忌: "Peng Zu taboos",
  吉神: "lucky spirits",
  凶煞: "baleful spirits",
  纳音: "Na Yin",
  生肖: "zodiac animal",
  农历: "lunar calendar",
  佛历: "Buddhist era",
  道历: "Taoist era",
  斋日: "fast days",
  民俗: "folk",
  佛教: "Buddhist",
  道教: "Taoist",
  儒家: "Confucian",
  圣诞: "birthday",
  老黄历: "traditional almanac",
  黄历: "almanac",
  万年历: "calendar",
};

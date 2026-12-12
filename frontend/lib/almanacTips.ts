/**
 * 万年历提示：解释黄历上的概念、宜忌事项、神煞、建除、二十八宿、节日节气。中英文各一句。
 * 内容依传统黄历与《协纪辨方书》的一般说法，只作简明解释；不确定含义的冷僻神煞只说明其类别。
 */

import { SPIRIT_EN, XIU_EN } from "./almanacEn.ts";
import { toEnglish } from "./english.ts";
import type { Lang } from "./i18n.ts";

type Text = readonly [zh: string, en: string];

/** 概念（页面上的标题、标签） */
const CONCEPT: Record<string, Text> = {
  农历: ["农历：阴阳合历，以月相定月（初一为朔、十五前后为望），以二十四节气定季节，置闰月使两者相合。", "The Chinese lunisolar calendar: months follow the moon (day 1 is the new moon), seasons follow the 24 solar terms, and leap months keep the two in step."],
  干支: ["干支：十天干与十二地支依次相配，六十一轮，用来纪年、纪月、纪日、纪时。年柱以立春为界，月柱以节气为界。", "Stems and branches: the 10 heavenly stems paired with the 12 earthly branches form a 60-step cycle that names years, months, days and hours. The year changes at 立春 (Start of Spring) and the month at each solar term."],
  生肖: ["生肖：十二地支各配一种动物。黄历的生肖年以立春为界，不是以春节为界。", "Zodiac animal: each earthly branch has an animal. In the almanac the animal year starts at 立春 (Start of Spring), not at Chinese New Year."],
  纳音: ["纳音五行：六十甲子每两组配一种五行，如“海中金”“沙中土”，共三十种，常用来论人的命理与日子的五行属性。", "Na Yin element: each pair of the 60 stem-branch combinations is given an element with an image, such as 'Gold in the Sea' or 'Earth in the Sand' (30 in all)."],
  佛历: ["佛历：以释迦牟尼涅槃之年为元年的纪年。", "Buddhist era: years counted from the Buddha's parinirvana."],
  道历: ["道历：以黄帝纪元为元年的纪年，道教使用。", "Taoist era: years counted from the Yellow Emperor, used by Taoists."],
  黄道: ["黄道日：由青龙、明堂、金匮、天德、玉堂、司命六位吉神值日，传统上视为吉日，办事多宜。", "Huangdao (黄道) day: ruled by one of the six lucky day spirits (青龙, 明堂, 金匮, 天德, 玉堂, 司命); traditionally a good day."],
  黑道: ["黑道日：由天刑、朱雀、白虎、天牢、玄武、勾陈六位凶神值日，传统上视为不利，大事宜避开。", "Heidao (黑道) day: ruled by one of the six baleful day spirits (天刑, 朱雀, 白虎, 天牢, 玄武, 勾陈); traditionally better avoided for big events."],
  值星: ["建除十二值星：建、除、满、平、定、执、破、危、成、收、开、闭十二个字依次轮流值日，每个字代表一种日子的性质。", "The twelve day officers (建除): 建 除 满 平 定 执 破 危 成 收 开 闭 take turns ruling the days, each giving the day a character."],
  星宿: ["二十八宿：古人把周天恒星分为二十八个星宿，轮流值日，黄历据值日星宿论吉凶。", "The 28 lunar mansions: star groups along the sky that take turns ruling the days; the almanac reads each day's mansion as lucky or unlucky."],
  节气: ["二十四节气：按太阳在黄道上的位置把一年分成二十四段，指导农时，也是干支历换月的分界。", "The 24 solar terms: the year divided by the sun's position into 24 parts; they guide farming and mark the start of each stem-branch month."],
  宜: ["宜：这一天适合做的事。择日时选“宜”中有、“忌”中没有的日子。", "Good for: activities suited to this day. A good date has the activity under 宜 and not under 忌."],
  忌: ["忌：这一天应避免做的事。", "Avoid: activities this day is unsuited for."],
  冲煞: ["冲：当天日支与某生肖相冲，括号里是相冲的干支，属此生肖的人当天办大事宜谨慎。煞：当天煞气所在的方位，宜避免朝这个方向动土、出行等。", "Clash (冲): the day's branch clashes with this zodiac animal (stem-branch in brackets); people of that sign should be careful today. 煞: the direction of the day's baleful energy, to avoid for building work or travel."],
  彭祖百忌: ["彭祖百忌：相传出自彭祖的口诀，按日干、日支各列一件当天不宜做的事，例如“甲不开仓”“子不问卜”。", "Peng Zu taboos: rhymes attributed to Peng Zu, giving one thing not to do for the day's stem and one for its branch, e.g. 'on 甲 days don't open the granary'."],
  吉神: ["吉神宜趋：当天值日的吉神，宜顺着它们办事。每位吉神主管不同的吉事。", "Lucky spirits: auspicious spirits on duty today; each favours certain activities."],
  凶煞: ["凶煞宜忌：当天值日的凶神恶煞，各有所忌，黄历的“忌”多由此而来。", "Baleful spirits: harmful spirits on duty today; much of the day's 'avoid' list comes from them."],
  方位: ["方位：当天各吉神所在的方向。出行、迎亲、开张时朝向吉神方位被认为吉利。", "Directions: where today's lucky spirits are. Facing or setting out toward them is thought lucky for travel, weddings or openings."],
  喜神: ["喜神：主喜庆之神。婚嫁迎亲、出门时向喜神方位而行，取其喜气。", "God of Joy: setting out toward this direction brings happiness, e.g. for fetching a bride."],
  福神: ["福神：主福气之神，祈福、出行宜向其方位。", "God of Fortune: face this direction when praying for blessings or setting out."],
  财神: ["财神：主财运之神，开市、求财、赌运宜向其方位。", "God of Wealth: face this direction for opening a business or seeking money."],
  阳贵人: ["阳贵人：白天的贵人方位，白天求人办事宜向此方。", "Daytime Noble: the direction of helpful people during the day."],
  阴贵人: ["阴贵人：夜间的贵人方位，晚上求人办事宜向此方。", "Night-time Noble: the direction of helpful people at night."],
  胎神: ["胎神：民间认为保护胎儿的神，每天所在位置不同。家有孕妇时，这一天不宜在胎神所在处钉凿、搬动。", "Fetal spirit: a spirit that guards unborn babies and moves around the home daily; if someone is pregnant, avoid hammering or moving things where it stays today."],
  斋日: ["斋日：佛教、道教信众吃素持戒的日子。", "Fast days: days when Buddhist and Taoist devotees eat vegetarian and keep precepts."],
  时辰: ["时辰：一天分为十二个时辰，每个两小时，以地支命名，子时从前一天 23 点开始。每个时辰也有吉凶神和宜忌。", "Double hours: the day has 12 two-hour periods named by the earthly branches; 子 starts at 23:00 the previous day. Each has its own spirits and good-for/avoid lists."],
  休: ["休：国家法定节假日放假。", "Public holiday: a day off."],
  班: ["班：调休上班日，虽是周末也要上班。", "Make-up workday: a weekend day worked in exchange for holiday time."],
  佛教: ["佛教节日：佛菩萨圣诞、成道、涅槃等纪念日。", "Buddhist festivals: birthdays and memorial days of buddhas and bodhisattvas."],
  道教: ["道教节日：道教主要神仙的圣诞。", "Taoist festivals: birthdays of the main Taoist deities."],
  儒家: ["儒家：至圣先师孔子的诞辰与讳辰（忌日）。", "Confucian: Confucius's birthday and death day."],
  民俗: ["民俗节日：各地流传的传统节日和习俗日子。", "Folk days: traditional festivals and customary days."],
};

/** 斋日 */
const ZHAI: Record<string, Text> = {
  朔望斋: ["朔望斋：每月初一（朔）和十五（望）吃素。", "New- and full-moon fast: vegetarian on the 1st and 15th of each lunar month."],
  十斋日: ["十斋日：每月初一、初八、十四、十五、十八、廿三、廿四、廿八、廿九、三十吃素持戒。", "Ten fast days: lunar days 1, 8, 14, 15, 18, 23, 24, 28, 29 and 30 of each month."],
  观音斋: ["观音斋：纪念观音菩萨的吃素日，如二月十九、六月十九、九月十九等。", "Guanyin fast: vegetarian days honouring Guanyin, such as the 19th of the 2nd, 6th and 9th months."],
  杨公忌: ["杨公忌：相传风水宗师杨救贫所定的十三个忌日，诸事不宜，尤忌动土、嫁娶、出行。", "Yang Gong taboo days: 13 days a year said to be set by the geomancer Yang Jiupin, when nothing major should be started."],
};

/** 十二天神（黄道黑道） */
const TIANSHEN: Record<string, Text> = {
  青龙: ["青龙黄道：吉神值日，诸事顺遂，宜办大事。", "Azure Dragon (黄道): a lucky spirit; most things go smoothly."],
  明堂: ["明堂黄道：贵人相助之日，宜见贵、办事、上任。", "Bright Hall (黄道): helpful people appear; good for meetings and official business."],
  金匮: ["金匮黄道：福德之神，宜嫁娶、求财、纳财。", "Golden Casket (黄道): fortune and virtue; good for weddings and money."],
  天德: ["天德黄道（又称宝光）：吉神值日，诸事皆宜。", "Heavenly Virtue (黄道, also 宝光): a very lucky spirit; good for most things."],
  玉堂: ["玉堂黄道：吉神值日，宜求财、上任、入宅。", "Jade Hall (黄道): good for money, taking up posts and moving in."],
  司命: ["司命黄道：白天办事吉，夜间不利。", "Life Controller (黄道): lucky in daytime, less so at night."],
  天刑: ["天刑黑道：主刑罚，忌词讼、出行。", "Heavenly Punishment (黑道): punishment; avoid lawsuits and travel."],
  朱雀: ["朱雀黑道：主口舌是非，忌词讼、争执、签约。", "Vermilion Bird (黑道): quarrels and gossip; avoid lawsuits and disputes."],
  白虎: ["白虎黑道：主血光伤灾，诸事多忌。", "White Tiger (黑道): injury and bloodshed; most things are better avoided."],
  天牢: ["天牢黑道：主牢狱困阻，诸事不利。", "Heavenly Prison (黑道): confinement and obstruction."],
  玄武: ["玄武黑道：主盗贼欺诈，忌词讼、交易、出行。", "Black Tortoise (黑道): theft and deceit; avoid lawsuits and deals."],
  元武: ["元武即玄武（避讳改字）：主盗贼欺诈。", "Same as 玄武 (Black Tortoise): theft and deceit."],
  勾陈: ["勾陈黑道：主纠缠拖延，诸事多阻滞。", "Hooked Array (黑道): entanglement and delay."],
  宝光: ["宝光即天德黄道：吉神值日，诸事皆宜。", "Same as 天德 (Heavenly Virtue): a very lucky spirit."],
};

/** 建除十二值星 */
const ZHIXING: Record<string, Text> = {
  建: ["建日：一月之首、万物初生，宜出行、上任、求见，忌动土、开仓。", "建 Establish: a beginning; good for travel and new posts, not for breaking ground."],
  除: ["除日：除旧布新，宜扫除、沐浴、治病、解除。", "除 Remove: clearing away; good for cleaning, healing and removing bad luck."],
  满: ["满日：丰满圆满，宜祭祀、祈福、开市、纳财，忌动土、栽种。", "满 Full: abundance; good for offerings and trade, not for planting or digging."],
  平: ["平日：平常平稳，宜修路、平整、涂泥，大事平平。", "平 Balance: an ordinary day; good for levelling and road work."],
  定: ["定日：安定稳固，宜订婚、交易、入宅等求稳的事，忌词讼、出行。", "定 Stable: settling down; good for engagements and deals, not for lawsuits or travel."],
  执: ["执日：执守把持，宜捕捉、收执、立约，忌开市、搬家。", "执 Hold: holding on; good for catching and agreements, not for opening a shop or moving."],
  破: ["破日：月建相冲之日，大事不宜，只宜拆除、破屋、治病。", "破 Break: clashes with the month; avoid big events except demolition or healing."],
  危: ["危日：危险不安，诸事宜谨慎，忌登高、乘船、冒险。", "危 Danger: be careful; avoid heights, boats and risks."],
  成: ["成日：成就之日，诸事易成，宜嫁娶、开市、入学、上任。", "成 Success: things are completed; good for weddings, business and study."],
  收: ["收日：收成收敛，宜收账、纳财、入学，忌出行、安葬。", "收 Receive: harvest; good for collecting money, not for travel or burials."],
  开: ["开日：开通顺畅，宜开市、上任、出行、入学，忌安葬、动土。", "开 Open: things open up; good for opening a business and travel, not for burials."],
  闭: ["闭日：闭塞收藏，宜筑堤、补墙、安葬，忌开市、出行、求医。", "闭 Close: closing and storing; good for walls and burials, not for opening or travel."],
};

/** 宜忌事项 */
const ACTIVITY: Record<string, Text> = {
  嫁娶: ["嫁娶：结婚，迎娶新娘、举行婚礼。", "Wedding: fetching the bride and holding the wedding."],
  纳采: ["纳采：古代婚礼“六礼”第一步，男方托媒人向女方家提亲送礼。", "Betrothal gifts: first of the six wedding rites; the groom's family sends a matchmaker with gifts to propose."],
  问名: ["问名：六礼第二步，问女方姓名与生辰八字以合婚。", "Asking the name: second wedding rite; asking the bride's name and birth data to check the match."],
  订盟: ["订盟：订婚，两家交换婚书或信物，正式定亲；也指结盟订约。", "Engagement: the families exchange betrothal letters or tokens; also forming an alliance."],
  订婚: ["订婚：两家正式定亲。", "Engagement: the two families formally agree the marriage."],
  纳婿: ["纳婿：招女婿入赘。", "Taking in a son-in-law who marries into the bride's family."],
  冠笄: ["冠笄：古代成年礼，男子二十加冠、女子十五及笄。", "Coming-of-age rite: capping for young men, hairpinning for young women."],
  归宁: ["归宁：出嫁的女儿回娘家探望父母。", "A married daughter visiting her parents."],
  合帐: ["合帐：缝制或挂上床帐、婚帐。", "Making or hanging bed curtains, such as the wedding canopy."],
  安床: ["安床：安放床铺，多指婚床或搬家后放床。", "Placing a bed, e.g. the wedding bed or after moving house."],
  求嗣: ["求嗣：向神明祈求子嗣。", "Praying to the gods for children."],
  祭祀: ["祭祀：祭拜祖先、神明。", "Making offerings to ancestors and deities."],
  祈福: ["祈福：向神明祈求福气平安。", "Praying for blessings and safety."],
  酬神: ["酬神：还愿，答谢神明。", "Thanking the gods, fulfilling a vow."],
  开光: ["开光：为新塑的神像、佛像举行仪式使之灵验，也用于新的护身法物。", "Consecration: a ceremony that 'opens the eyes' of a new statue or charm."],
  安香: ["安香：设立或迁移神位、香炉。", "Setting up or moving a home altar or incense burner."],
  斋醮: ["斋醮：道教设坛做法事，祈福消灾或超度亡魂。", "Taoist altar rites to pray for blessings or for the dead."],
  塑绘: ["塑绘：塑造或绘画神像。", "Sculpting or painting images of deities."],
  普渡: ["普渡：多在农历七月，施食超度孤魂的法会。", "Rites of feeding and releasing wandering ghosts, mostly in the 7th lunar month."],
  出行: ["出行：外出旅行、远行。", "Travel: setting out on a journey."],
  赴任: ["赴任：上任就职，到新岗位报到。", "Taking up an official post or a new job."],
  入学: ["入学：入学读书、拜师。", "Starting school or study with a teacher."],
  习艺: ["习艺：学习技艺。", "Learning a craft or skill."],
  见贵: ["见贵：拜见上司、贵人。", "Meeting superiors or influential people."],
  求财: ["求财：求取钱财，如谈生意、讨债。", "Seeking money, e.g. business deals or collecting debts."],
  开市: ["开市：新店开张，或新年开工营业。", "Opening a business, or reopening for the new year."],
  立券: ["立券：订立契约、签合同。", "Signing contracts or deeds."],
  交易: ["交易：买卖成交。", "Buying and selling, closing deals."],
  纳财: ["纳财：收账、进货、收取财物。", "Receiving money or goods, collecting payments."],
  开仓: ["开仓：打开仓库取出粮食财物。", "Opening the granary or storehouse."],
  出货财: ["出货财：出货、放贷，把财物交出去。", "Shipping goods or lending money."],
  置产: ["置产：购置房屋田地等产业。", "Buying property such as houses or land."],
  雇佣: ["雇佣：雇用工人、帮工。", "Hiring workers."],
  进人口: ["进人口：收养子女、雇人等增加家中人口。", "Adding to the household, e.g. adoption or hiring helpers."],
  会亲友: ["会亲友：拜访亲友、宴请宾客。", "Visiting relatives and friends, hosting guests."],
  分居: ["分居：分家另过。", "Dividing a household."],
  词讼: ["词讼：打官司、诉讼。", "Lawsuits and litigation."],
  理发: ["理发：剃头理发，旧时也指婴儿初剃胎发。", "Haircut; traditionally also a baby's first head shave."],
  整手足甲: ["整手足甲：修剪手脚指甲，旧时也指婴儿初次剪甲。", "Trimming fingernails and toenails."],
  沐浴: ["沐浴：洗澡，也指斋戒前沐浴净身。", "Bathing, including ritual cleansing."],
  扫舍: ["扫舍：打扫房屋。", "Cleaning the house."],
  求医: ["求医：看医生。", "Seeing a doctor."],
  治病: ["治病：治疗疾病。", "Treating an illness."],
  针灸: ["针灸：针刺、艾灸治疗。", "Acupuncture and moxibustion."],
  探病: ["探病：探望病人。", "Visiting the sick."],
  解除: ["解除：清扫宅舍、驱邪除灾，解除灾厄。", "Clearing away: cleansing the home and removing misfortune."],
  修造: ["修造：修理、建造房屋。", "Building and repairing houses."],
  动土: ["动土：建房时开始挖土，开工奠基（阳宅）。", "Breaking ground for a building."],
  起基: ["起基：挖地基、打地基。", "Laying foundations."],
  定磉: ["定磉：安放柱子下的石墩（柱础）。", "Setting the stone bases for pillars."],
  竖柱: ["竖柱：竖立房屋的柱子。", "Raising the pillars of a house."],
  上梁: ["上梁：安装房屋主梁，是传统建房的重要仪式。", "Raising the ridge beam, an important ceremony in house building."],
  作梁: ["作梁：制作房梁。", "Making the roof beams."],
  合脊: ["合脊：盖屋顶时合拢屋脊。", "Closing the roof ridge."],
  盖屋: ["盖屋：盖屋顶。", "Roofing a house."],
  安门: ["安门：安装大门。", "Hanging doors."],
  修门: ["修门：修理门户。", "Repairing doors."],
  修饰垣墙: ["修饰垣墙：粉刷、装饰墙壁。", "Plastering and decorating walls."],
  补垣: ["补垣：修补墙垣。", "Mending walls."],
  坏垣: ["坏垣：拆墙。", "Pulling down walls."],
  破屋: ["破屋：拆除房屋。", "Demolishing a house."],
  拆卸: ["拆卸：拆除建筑或设备。", "Demolition and dismantling."],
  开柱眼: ["开柱眼：在柱子上凿孔。", "Drilling holes in posts."],
  入宅: ["入宅：搬进新居。", "Moving into a new home."],
  移徙: ["移徙：搬家迁移。", "Moving house."],
  出火: ["出火：搬家或修屋前，把神位、香炉移出暂放。", "Moving the altar and incense burner out before moving or renovating."],
  作灶: ["作灶：安装或修建炉灶。", "Building or installing a stove."],
  开池: ["开池：挖池塘。", "Digging a pond."],
  开渠: ["开渠：挖水渠。", "Digging a channel."],
  放水: ["放水：开闸放水、灌溉。", "Releasing water for irrigation."],
  掘井: ["掘井：挖井。", "Digging a well."],
  穿井: ["穿井：挖井。", "Digging a well."],
  造仓: ["造仓：建造仓库粮仓。", "Building a granary or storehouse."],
  造畜稠: ["造畜稠：建造牲畜棚圈。", "Building animal pens."],
  开厕: ["开厕：建造厕所。", "Building a toilet."],
  造桥: ["造桥：建桥。", "Building a bridge."],
  造船: ["造船：建造船只。", "Building a boat."],
  造庙: ["造庙：修建庙宇。", "Building a temple."],
  造车器: ["造车器：制造车辆、农具。", "Making carts and tools."],
  安碓磑: ["安碓磑：安装石臼、石磨。", "Installing a mortar or millstone."],
  安机械: ["安机械：安装机器、织机等。", "Installing machinery."],
  挂匾: ["挂匾：悬挂匾额、招牌。", "Hanging a signboard or plaque."],
  架马: ["架马：搭木工架，开始做木工。", "Setting up carpentry trestles; starting woodwork."],
  平治道涂: ["平治道涂：修路、平整道路。", "Repairing and levelling roads."],
  筑堤: ["筑堤：修筑堤坝。", "Building dikes."],
  塞穴: ["塞穴：堵塞洞穴、鼠洞蚁穴。", "Blocking holes, such as rat or ant holes."],
  断蚁: ["断蚁：除白蚁。", "Getting rid of termites."],
  栽种: ["栽种：播种、种植。", "Sowing and planting."],
  牧养: ["牧养：放牧、饲养牲畜。", "Herding and raising animals."],
  纳畜: ["纳畜：买进牲畜。", "Buying livestock."],
  教牛马: ["教牛马：训练牛马。", "Training oxen and horses."],
  捕捉: ["捕捉：捕捉害虫鸟兽。", "Catching pests and animals."],
  畋猎: ["畋猎：打猎。", "Hunting."],
  取渔: ["取渔：捕鱼。", "Fishing."],
  结网: ["结网：编织渔网。", "Making nets."],
  伐木: ["伐木：砍伐树木。", "Felling trees."],
  割蜜: ["割蜜：割取蜂蜜。", "Harvesting honey."],
  酝酿: ["酝酿：酿酒、酿造。", "Brewing."],
  经络: ["经络：纺织，安装纺车织机。", "Weaving and spinning."],
  裁衣: ["裁衣：裁制衣服，多指嫁衣、寿衣。", "Tailoring, especially wedding or burial clothes."],
  雕刻: ["雕刻：雕刻器物、神像。", "Carving."],
  乘船: ["乘船：坐船渡水。", "Travelling by boat."],
  归岫: ["归岫：返回山中旧居，黄历中指回乡、归隐一类的事。", "Returning to one's mountain home, i.e. going back home or into retreat."],
  安葬: ["安葬：下葬，埋葬逝者。", "Burial."],
  破土: ["破土：为坟墓挖土开穴（阴宅），与建房的“动土”相对。", "Breaking ground for a grave (as opposed to 动土 for houses)."],
  启钻: ["启钻：开坟启棺、捡骨迁葬。", "Exhumation for reburial."],
  修坟: ["修坟：修整坟墓。", "Repairing graves."],
  立碑: ["立碑：竖立墓碑。", "Erecting a gravestone."],
  移柩: ["移柩：移动灵柩。", "Moving a coffin."],
  入殓: ["入殓：把逝者放入棺木。", "Placing the deceased in the coffin."],
  成服: ["成服：亲属穿上孝服，开始守丧。", "Putting on mourning clothes."],
  除服: ["除服：守丧期满，脱去孝服。", "Taking off mourning clothes at the end of mourning."],
  行丧: ["行丧：出殡送葬。", "Holding a funeral procession."],
  开生坟: ["开生坟：生前预先修建坟墓。", "Building one's own tomb while still alive."],
  合寿木: ["合寿木：生前预制棺木（寿材）。", "Making a coffin in advance."],
  谢土: ["谢土：建房或修坟完工后祭谢土地神。", "Thanking the earth god after building or grave work."],
  无: ["无：没有列出事项。", "None listed."],
  诸事不宜: ["诸事不宜：凶煞重的日子，什么大事都不宜做。", "Nothing advisable: a day with strong baleful spirits; avoid all major undertakings."],
  馀事勿取: ["馀事勿取：除了已列出的“宜”事，其他事都不要做。", "Nothing else: do only what is listed as good; skip everything else."],
  余事勿取: ["余事勿取：除了已列出的“宜”事，其他事都不要做。", "Nothing else: do only what is listed as good; skip everything else."],
};

/** 吉神凶煞（与天神、值星同名的借用上面的解释） */
const SPIRIT: Record<string, Text> = {
  天德: ["天德：当月天之福德所在，百事吉利，能化解凶煞。", "Heavenly Virtue: the month's heavenly blessing; everything is favoured and baleful spirits are eased."],
  月德: ["月德：当月的德神，宜宴会、上任、修造等，能化凶。", "Monthly Virtue: the month's virtue spirit; good for banquets, new posts and building."],
  天德合: ["天德合：与天德相合，吉同天德而稍次。", "Heavenly Virtue Union: combines with 天德; nearly as lucky."],
  月德合: ["月德合：与月德相合，吉同月德而稍次。", "Monthly Virtue Union: combines with 月德; nearly as lucky."],
  天恩: ["天恩：上天施恩之日，宜施恩、赏赐、安抚。", "Heavenly Grace: good for kindness and rewards."],
  天赦: ["天赦：上天赦免罪过之日，一年少有的大吉日，宜祭祀、解除、求福。", "Heavenly Pardon: one of the luckiest days of the year; good for offerings and clearing misfortune."],
  天愿: ["天愿：心愿易成之日，宜嫁娶、求财、出行。", "Heavenly Wish: wishes come true; good for weddings and money."],
  月恩: ["月恩：当月恩德之日，宜营造、婚姻、迁徙。", "Monthly Grace: good for building, marriage and moving."],
  四相: ["四相：当季旺相之日，宜修造、栽种。", "Four Seasons' Vigour: good for building and planting."],
  时德: ["时德：四时的德神，宜庆赐、宴乐。", "Seasonal Virtue: good for celebrations and banquets."],
  天喜: ["天喜：喜庆之神，宜嫁娶、会亲友。", "Heavenly Joy: good for weddings and gatherings."],
  天医: ["天医：医药之神，宜求医治病。", "Heavenly Doctor: good for seeing a doctor."],
  天马: ["天马：宜出行、远行、赴任。", "Heavenly Horse: good for travel and new posts."],
  驿马: ["驿马：主奔走变动，宜出行、迁移、赴任。", "Post Horse: movement; good for travel, moving and new posts."],
  母仓: ["母仓：宜纳财、栽种、牧养。", "Mother Granary: good for receiving money, planting and raising animals."],
  天仓: ["天仓：宜进人口、纳财、开仓。", "Heavenly Granary: good for adding to the household and receiving money."],
  五富: ["五富：宜经营、置产、纳财。", "Five Riches: good for business and buying property."],
  不将: ["不将：婚嫁吉日（阴阳不将），宜嫁娶。", "Bu Jiang: a good wedding day (yin and yang in harmony)."],
  益后: ["益后：利于子孙后代，宜造宅、求嗣。", "Benefiting Descendants: good for building homes and praying for children."],
  续世: ["续世：延续家世，宜嫁娶、求嗣。", "Continuing Generations: good for marriage and praying for children."],
  要安: ["要安：宜安居、安抚之事。", "Essential Peace: good for settling in and calming matters."],
  玉宇: ["玉宇：宜修建宫室屋宇。", "Jade House: good for building."],
  金堂: ["金堂：宜营建、修造。", "Golden Hall: good for construction."],
  敬安: ["敬安：宜恭敬和睦、拜访尊长。", "Respectful Peace: good for harmony and visiting elders."],
  普护: ["普护：普遍护佑，宜祭祀、祈福、求医。", "Universal Protection: good for offerings, prayers and healing."],
  福生: ["福生：福气生发，宜祈福、祭祀。", "Blessings Arise: good for praying for blessings."],
  圣心: ["圣心：宜祭祀、祈福、上表。", "Sage's Heart: good for offerings and prayers."],
  福德: ["福德：福德之神，诸事较吉。", "Fortune and Virtue: generally lucky."],
  三合: ["三合：日支与月支三合之日，宜嫁娶、交易、合作。", "Three Harmonies: day and month branches harmonise; good for marriage, trade and partnership."],
  六合: ["六合：日支与月建六合之日，宜嫁娶、会友、交易。", "Six Harmonies: good for marriage, meeting friends and trade."],
  五合: ["五合：宜会友、交易、立约。", "Five Unions: good for meeting people and agreements."],
  鸣吠: ["鸣吠：宜安葬、破土等丧葬之事。", "Crying Dog: good for burials."],
  鸣吠对: ["鸣吠对：与鸣吠相对，宜安葬、破土。", "Crying Dog Opposite: good for burials."],
  解神: ["解神：宜解除、和解、消灾。", "Releasing Spirit: good for settling disputes and removing misfortune."],
  除神: ["除神：宜扫除、解除、沐浴。", "Removing Spirit: good for cleaning and clearing away."],
  月空: ["月空：宜上表献策、修造。", "Monthly Void: good for proposals and building."],
  阳德: ["阳德：宜行善施惠、办公事。", "Yang Virtue: good for kind deeds and public affairs."],
  阴德: ["阴德：宜恤孤济贫、平反冤屈。", "Yin Virtue: good for charity and righting wrongs."],
  天巫: ["天巫：宜祭祀、祈福。", "Heavenly Shaman: good for offerings and prayers."],
  天后: ["天后：宜求医、祈福。", "Heavenly Empress: good for healing and prayers."],
  相日: ["相日：宜上任、任用。", "Minister Day: good for appointments."],
  民日: ["民日：宜宴会、婚姻、交易等民间事务。", "People's Day: good for banquets, marriage and trade."],
  王日: ["王日：宜上任、颁令、临政。", "King's Day: good for taking office."],
  官日: ["官日：宜上任、见官。", "Official Day: good for taking office and meeting officials."],
  守日: ["守日：宜守成、安抚。", "Guarding Day: good for keeping what one has."],
  临日: ["临日：宜上任、临政。", "Presiding Day: good for taking office."],
  时阴: ["时阴：宜运筹谋划。", "Seasonal Yin: good for planning."],
  时阳: ["时阳：宜运筹谋划、会友。", "Seasonal Yang: good for planning and meeting people."],
  生气: ["生气：生发之气，宜修造、栽种、治病。", "Living Energy: good for building, planting and healing."],
  吉期: ["吉期：宜兴造、上任、婚姻。", "Lucky Period: good for building, new posts and marriage."],
  六仪: ["六仪：宜临政、会客。", "Six Ceremonies: good for official business and receiving guests."],
  月破: ["月破：与月建相冲之日，大事不宜。", "Month Breaker: clashes with the month; avoid big events."],
  大耗: ["大耗：耗散之日，忌交易、纳财、开仓。", "Great Loss: avoid trade and money matters."],
  小耗: ["小耗：小有耗损，忌交易、纳财。", "Minor Loss: avoid trade and money matters."],
  四耗: ["四耗：耗散之日，忌开仓、交易。", "Four Losses: avoid opening storehouses and trade."],
  劫煞: ["劫煞：主劫夺，忌出行、交易、嫁娶。", "Robbery: avoid travel, trade and weddings."],
  灾煞: ["灾煞：主灾祸，忌出行、求医、修造。", "Disaster: avoid travel, healing and building."],
  月煞: ["月煞：忌嫁娶、修造、出行。", "Monthly Sha: avoid weddings, building and travel."],
  月刑: ["月刑：主刑伤，忌词讼、修造。", "Monthly Punishment: avoid lawsuits and building."],
  月厌: ["月厌：忌嫁娶、出行、迁徙。", "Monthly Aversion: avoid weddings, travel and moving."],
  厌对: ["厌对：与月厌相对，忌嫁娶。", "Aversion Opposite: avoid weddings."],
  月害: ["月害：忌求医、交易、会亲友。", "Monthly Harm: avoid healing, trade and gatherings."],
  月建: ["月建：当月所建之日，忌动土、修造。", "Month Establisher: avoid breaking ground and building."],
  月虚: ["月虚：忌开仓、交易、嫁娶。", "Monthly Emptiness: avoid opening storehouses, trade and weddings."],
  天罡: ["天罡：凶神，忌一切兴造营作。", "Tian Gang: a baleful spirit; avoid all construction."],
  河魁: ["河魁：凶神，忌一切兴造营作。", "He Kui: a baleful spirit; avoid all construction."],
  大时: ["大时（咸池）：忌嫁娶、出行、搬家。", "Great Time (咸池): avoid weddings, travel and moving."],
  小时: ["小时：忌出行、搬家。", "Minor Time: avoid travel and moving."],
  咸池: ["咸池：桃花之煞，忌嫁娶。", "Salty Pool: the 'peach blossom' sha; avoid weddings."],
  天吏: ["天吏：忌出行、上任、词讼。", "Heavenly Official: avoid travel, new posts and lawsuits."],
  天贼: ["天贼：忌出行、交易、开仓。", "Heavenly Thief: avoid travel, trade and opening storehouses."],
  天火: ["天火：忌盖屋、上梁、作灶。", "Heavenly Fire: avoid roofing and building stoves."],
  地火: ["地火：忌栽种、动土。", "Earthly Fire: avoid planting and breaking ground."],
  天狗: ["天狗：忌祭祀。", "Heavenly Dog: avoid offerings."],
  四废: ["四废：当季五行休囚无气，百事不宜。", "Four Wastes: the day's elements are powerless this season; nothing goes well."],
  四忌: ["四忌：忌嫁娶、安葬。", "Four Taboos: avoid weddings and burials."],
  四穷: ["四穷：忌嫁娶、纳财、安葬。", "Four Exhaustions: avoid weddings, money matters and burials."],
  四击: ["四击：忌出行、远征。", "Four Strikes: avoid travel and expeditions."],
  四离: ["四离：春分、秋分、夏至、冬至的前一天，忌出行、嫁娶。", "Four Separations: the day before an equinox or solstice; avoid travel and weddings."],
  四绝: ["四绝：立春、立夏、立秋、立冬的前一天，忌出行、上任。", "Four Endings: the day before the start of a season; avoid travel and new posts."],
  五虚: ["五虚：忌开仓、置产、交易。", "Five Voids: avoid opening storehouses and buying property."],
  五墓: ["五墓：忌营建、嫁娶、出行。", "Five Tombs: avoid building, weddings and travel."],
  五离: ["五离：忌嫁娶、会友、立约。", "Five Separations: avoid weddings, gatherings and agreements."],
  九空: ["九空：忌求财、开仓、出行。", "Nine Voids: avoid seeking money and opening storehouses."],
  九坎: ["九坎：忌乘船、筑墙、补垣。", "Nine Pits: avoid boats and wall building."],
  九焦: ["九焦：忌栽种、修灶。", "Nine Scorches: avoid planting and stove work."],
  土符: ["土符：忌动土、破土、修造。", "Earth Talisman: avoid digging and building."],
  土府: ["土府：忌动土、破土、修造。", "Earth Mansion: avoid digging and building."],
  地囊: ["地囊：忌动土、修造。", "Earth Sack: avoid digging and building."],
  往亡: ["往亡：忌出行、上任、嫁娶、出兵。", "Going to Ruin: avoid travel, new posts and weddings."],
  归忌: ["归忌：忌远行归家、搬家、娶妇。", "Return Taboo: avoid coming home from far away, moving and taking a bride."],
  血支: ["血支：忌针灸、刺血。", "Blood Branch: avoid acupuncture and bloodletting."],
  血忌: ["血忌：忌针灸、刺血、宰杀。", "Blood Taboo: avoid acupuncture, bloodletting and slaughter."],
  游祸: ["游祸：忌求医、祈福、祭祀。", "Roaming Calamity: avoid healing and prayers."],
  重日: ["重日：凶事易重复之日，忌丧葬。", "Double Day: misfortune may repeat; avoid funerals."],
  复日: ["复日：凶事易重复之日，忌丧葬。", "Repeat Day: misfortune may repeat; avoid funerals."],
  死神: ["死神：忌治病、修造。", "Death Spirit: avoid healing and building."],
  死气: ["死气：忌治病、修造、栽种。", "Dead Energy: avoid healing, building and planting."],
  致死: ["致死：忌治病、修造。", "Fatal: avoid healing and building."],
  八风: ["八风：忌乘船。", "Eight Winds: avoid boats."],
  触水龙: ["触水龙：忌乘船、取渔。", "Touching the Water Dragon: avoid boats and fishing."],
  招摇: ["招摇：忌乘船。", "Zhao Yao: avoid boats."],
  孤辰: ["孤辰：主孤独，忌嫁娶。", "Lonely Star: avoid weddings."],
  八专: ["八专：忌嫁娶。", "Eight Exclusives: avoid weddings."],
  大败: ["大败：百事多败，诸事不宜。", "Great Defeat: things tend to fail."],
};

/** 婚嫁择日书中的“阴阳”类凶日：意义相近，合用一句 */
const MARRIAGE_SHA = new Set([
  "阴错", "阳错", "阴阳俱错", "阴阳交破", "阴阳击冲", "阳错阴冲", "阳破阴冲", "阴道冲阳", "阴位", "单阴", "纯阴", "纯阳",
  "孤阳", "绝阴", "绝阳", "三阴", "岁薄", "逐阵", "行狠", "了戾", "大会", "小会", "六蛇", "七鸟", "八龙", "九虎",
]);

/** 传统节日、民俗日 */
const FESTIVAL: Record<string, Text> = {
  春节: ["春节：农历正月初一，新年第一天，拜年团圆。", "Spring Festival: the 1st day of the 1st lunar month, Chinese New Year."],
  元宵节: ["元宵节：正月十五，新年第一个月圆夜，赏灯、吃元宵。", "Lantern Festival: 15th of the 1st month, the first full moon of the year."],
  龙头节: ["龙头节（二月二龙抬头）：传说龙抬头、春雨将至，习俗理发、吃春饼。", "Dragon Head-Raising: 2nd of the 2nd month; the dragon wakes and spring rain comes. Haircuts are customary."],
  上巳节: ["上巳节：三月初三，古时到水边洗濯祓除不祥、踏青。", "Shangsi: 3rd of the 3rd month; cleansing by the water and spring outings."],
  寒食节: ["寒食节：清明前一两天，禁火吃冷食，纪念介子推。", "Cold Food Festival: just before 清明; no fires, cold food, honouring Jie Zitui."],
  端午节: ["端午节：五月初五，赛龙舟、吃粽子，纪念屈原。", "Dragon Boat Festival: 5th of the 5th month; boat races and zongzi, honouring Qu Yuan."],
  七夕节: ["七夕节：七月初七，牛郎织女相会之夜，乞巧。", "Qixi: 7th of the 7th month; the Cowherd and the Weaver Girl meet."],
  中元节: ["中元节：七月十五，祭祖、超度亡魂，佛教称盂兰盆节。", "Ghost Festival: 15th of the 7th month; honouring ancestors and wandering spirits."],
  中秋节: ["中秋节：八月十五，赏月、吃月饼、团圆。", "Mid-Autumn Festival: 15th of the 8th month; moon viewing and mooncakes."],
  重阳节: ["重阳节：九月初九，登高、插茱萸、敬老。", "Double Ninth: 9th of the 9th month; climbing heights and honouring the elderly."],
  寒衣节: ["寒衣节：十月初一，为先人烧送寒衣。", "Winter Clothes Day: 1st of the 10th month; burning paper clothes for ancestors."],
  下元节: ["下元节：十月十五，水官解厄之日。", "Xiayuan: 15th of the 10th month; the Water Official forgives sins."],
  腊八节: ["腊八节：腊月初八，喝腊八粥，传为佛陀成道日。", "Laba: 8th of the 12th month; Laba porridge, the Buddha's enlightenment."],
  除夕: ["除夕：一年最后一天，守岁、吃年夜饭。", "New Year's Eve: the last day of the lunar year; family reunion dinner."],
  祭灶日: ["祭灶日（小年）：腊月廿三或廿四，送灶神上天言好事。", "Kitchen God Day (Little New Year): the 23rd or 24th of the 12th month; seeing the Kitchen God off to heaven."],
  尾牙: ["尾牙：腊月十六，商家一年最后一次“做牙”，宴请员工。", "Weiya: 16th of the 12th month; businesses' year-end feast for staff."],
  驱傩日: ["驱傩日：岁末举行傩仪、驱鬼逐疫的日子。", "Nuo exorcism day: year-end rites to drive out demons and disease."],
  接神日: ["接神日：迎接腊月上天的灶神等诸神回到人间。", "Welcoming the gods: receiving the Kitchen God and other gods back from heaven."],
  人日: ["人日：正月初七，传说女娲造人之日，是人的生日。", "Renri: 7th of the 1st month, the birthday of humankind."],
  谷日: ["谷日：正月初八，谷子的生日，祈求丰收。", "Grain Day: 8th of the 1st month; praying for a good harvest."],
  顺星节: ["顺星节：正月初八，祭祀星君，祈求本命星顺利。", "Star Festival: 8th of the 1st month; offerings to the star lords."],
  天穿节: ["天穿节：正月二十前后，纪念女娲补天。", "Sky-Mending Day: around the 20th of the 1st month, honouring Nüwa mending the sky."],
  填仓节: ["填仓节：正月廿五，祈求粮仓丰满。", "Filling the Granary: 25th of the 1st month; praying for full granaries."],
  中和节: ["中和节：二月初一，古时祭太阳、劝农的节日。", "Zhonghe: 1st of the 2nd month; old festival for the sun and farming."],
  社日节: ["社日：祭祀土地神（社神）的日子，春社祈谷，秋社报谢。", "She Day: offerings to the earth god; spring for a good harvest, autumn in thanks."],
  春社: ["春社：立春后第五个戊日，祭土地神祈求丰收。", "Spring She Day: fifth 戊 day after 立春; praying to the earth god for a good harvest."],
  秋社: ["秋社：立秋后第五个戊日，祭土地神答谢丰收。", "Autumn She Day: fifth 戊 day after 立秋; thanking the earth god for the harvest."],
  分龙节: ["分龙节：民间传说群龙分管各地降雨的日子。", "Dragon-Dividing Day: the dragons divide the land to bring rain."],
  天贶节: ["天贶节：六月初六，晒衣晒书。", "Tiankuang: 6th of the 6th month; airing clothes and books."],
  观莲节: ["观莲节：六月廿四，赏荷花，又称荷花生日。", "Lotus Festival: 24th of the 6th month, the lotus's birthday."],
  财神节: ["财神节：祭拜财神，祈求财运。", "God of Wealth Day: offerings for prosperity."],
  地藏节: ["地藏节：七月三十，地藏菩萨诞辰。", "Ksitigarbha's birthday: 30th of the 7th month."],
  天灸日: ["天灸日：八月初一，以朱砂点小儿额头，祈求祛病。", "Tianjiu Day: 1st of the 8th month; dotting children's foreheads with cinnabar to ward off illness."],
  正月晦: ["正月晦：正月最后一天，古人送穷、出游。", "Last day of the 1st month: 'sending away poverty' and outings."],
};

/** 二十四节气 */
const JIEQI: Record<string, Text> = {
  立春: ["立春：春季开始，也是干支历一年的开始。", "Start of Spring; also the start of the stem-branch year."],
  雨水: ["雨水：降雨开始，雨量渐增。", "Rain Water: rain begins to increase."],
  惊蛰: ["惊蛰：春雷始鸣，惊醒冬眠的虫类。", "Awakening of Insects: spring thunder wakes hibernating creatures."],
  春分: ["春分：昼夜平分，春季过半。", "Spring Equinox: day and night are equal."],
  清明: ["清明：天气清朗、草木繁茂，扫墓踏青。", "Clear and Bright: tomb sweeping and spring outings."],
  谷雨: ["谷雨：雨生百谷，播种的好时节。", "Grain Rain: rain nourishes the crops."],
  立夏: ["立夏：夏季开始。", "Start of Summer."],
  小满: ["小满：夏熟作物籽粒渐满。", "Grain Buds: summer grains begin to fill."],
  芒种: ["芒种：有芒的麦类成熟，忙于收种。", "Grain in Ear: wheat ripens; busy harvesting and sowing."],
  夏至: ["夏至：白昼最长。", "Summer Solstice: the longest day."],
  小暑: ["小暑：开始炎热。", "Minor Heat."],
  大暑: ["大暑：一年最热的时候。", "Major Heat: the hottest time of the year."],
  立秋: ["立秋：秋季开始。", "Start of Autumn."],
  处暑: ["处暑：暑热结束。", "End of Heat."],
  白露: ["白露：天气转凉，露水凝白。", "White Dew: cooler nights bring dew."],
  秋分: ["秋分：昼夜平分，秋季过半。", "Autumn Equinox: day and night are equal."],
  寒露: ["寒露：露水更凉，将要凝结。", "Cold Dew."],
  霜降: ["霜降：开始降霜。", "Frost's Descent: first frosts."],
  立冬: ["立冬：冬季开始。", "Start of Winter."],
  小雪: ["小雪：开始降雪。", "Minor Snow."],
  大雪: ["大雪：降雪增多。", "Major Snow."],
  冬至: ["冬至：白昼最短，此后阳气回升，民间有“冬至大如年”之说。", "Winter Solstice: the shortest day; yang begins to return. Traditionally an important festival."],
  小寒: ["小寒：开始进入最冷的时期。", "Minor Cold."],
  大寒: ["大寒：一年最冷的时候。", "Major Cold: the coldest time of the year."],
};

const XIU_ELEMENT: Record<string, string> = { 日: "Sun", 月: "Moon", 木: "Jupiter (Wood)", 火: "Mars (Fire)", 土: "Saturn (Earth)", 金: "Venus (Metal)", 水: "Mercury (Water)" };

export type TipKind = "concept" | "activity" | "tianShen" | "zhiXing" | "spirit" | "xiu" | "festival" | "zhai";

/** 中文版用中文；英文版用英文（残留的中文注释换成英文）；中英对照两句都给，各占一行 */
function pick(t: Text | undefined, lang: Lang): string | undefined {
  if (!t) return undefined;
  if (lang === "zh") return t[0];
  if (lang === "en") return toEnglish(t[1]);
  return `${t[0]}
${t[1]}`;
}

const XIU_ANIMAL_EN: Record<string, string> = {
  鼠: "rat", 燕: "swallow", 猪: "pig", 獝: "porcupine", 狼: "wolf", 狗: "dog", 彘: "pheasant", 鸡: "rooster", 乌: "crow", 猴: "monkey",
  猿: "ape", 犴: "wild dog", 羊: "goat", 獐: "river deer", 马: "horse", 鹿: "deer", 蛇: "snake", 蚓: "earthworm", 蛟: "flood dragon",
  龙: "dragon", 貉: "raccoon dog", 兔: "hare", 狐: "fox", 虎: "tiger", 豹: "leopard", 獬: "xiezhi", 牛: "ox", 蝠: "bat",
};

/**
 * 取某个词的解释；没有就返回 undefined（页面上就不显示提示）。
 * xiu 传“轸水蚓”这样的全名，luck 传“吉”或“凶”。
 */
export function tipFor(kind: TipKind, term: string, lang: Lang, luck?: string): string | undefined {
  switch (kind) {
    case "concept":
      return pick(CONCEPT[term], lang);
    case "activity":
      return pick(ACTIVITY[term], lang);
    case "tianShen":
      return pick(TIANSHEN[term], lang);
    case "zhiXing":
      return pick(ZHIXING[term.replace(/日$/, "")], lang);
    case "festival":
      return pick(FESTIVAL[term] ?? JIEQI[term], lang);
    case "zhai":
      return pick(ZHAI[term], lang);
    case "spirit": {
      const own = SPIRIT[term] ?? TIANSHEN[term] ?? ACTIVITY[term];
      if (own) return pick(own, lang);
      if (term.length === 2 && term.endsWith("日") && ZHIXING[term[0]]) return pick(ZHIXING[term[0]], lang);
      if (MARRIAGE_SHA.has(term))
        return pick(
          [
            `${term}：婚嫁择日书所列的阴阳失调凶日之一，主要忌嫁娶。`,
            `${SPIRIT_EN[term] ?? term}: one of the yin-yang imbalance days listed in traditional wedding almanacs; mainly avoided for weddings.`,
          ],
          lang,
        );
      return undefined;
    }
    case "xiu": {
      const [m, el, ...rest] = [...term];
      const animal = rest.join("");
      const good = luck === "吉";
      return pick(
        [
          `${m}宿：二十八宿之一，七曜属${el}，配兽为${animal}。二十八宿轮流值日，这一宿值日为${good ? "吉" : "凶"}。`,
          `${XIU_EN[m] ?? m} mansion: one of the 28 lunar mansions; planet ${XIU_ELEMENT[el] ?? el}, animal ${XIU_ANIMAL_EN[animal] ?? animal}. The mansions take turns ruling the days; this one counts as ${good ? "lucky" : "unlucky"}.`,
        ],
        lang,
      );
    }
  }
}

/** 吉神、凶煞两类各自的通用说明，具体神煞查不到时用 */
export const spiritFallback = (lucky: boolean, term: string, lang: Lang) =>
  pick(
    lucky
      ? [`${term}：当天值日的吉神，“宜”中所列的事多与它相合。`, `${SPIRIT_EN[term] ?? term}: a lucky spirit on duty today; it favours the activities listed under "good for".`]
      : [`${term}：当天值日的凶煞，“忌”中所列的事多因它而来。`, `${SPIRIT_EN[term] ?? term}: a baleful spirit on duty today; it is one reason for the activities listed under "avoid".`],
    lang,
  );

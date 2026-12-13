# 奇门遁甲

网页顶部菜单：**阴盘**（排盘、原始宫位、宫位卦象）、**阳盘**（拆补法或置闰法）、**化解**（阴盘四害逐条化解）、**AI 分析**（阴盘）、**历史**（Azure Blob Storage）、**用神**（用神分析科普和完整例题）。菜单记在网址里，如 `#yang`。

- `backend/`：Python 排盘引擎（阴盘 `qimen/yinpan.py`、阳盘 `qimen/yangpan.py`、化解 `qimen/remedies.py`）和 FastAPI 接口（`qimen/api.py`）
- `frontend/`：Next.js 网页，`/api/*` 转发到后端，地址由环境变量 `BACKEND_URL` 指定，默认 `http://127.0.0.1:8000`

## 运行

首次安装（需要 Python 3.11+ 和 Node.js LTS）：

```powershell
cd backend; python -m venv .venv; .venv\Scripts\python -m pip install -e ".[dev]"; cd ..
cd frontend; npm install; cd ..
```

启动后打开 http://localhost:3000 ，接口文档在 http://localhost:8000/docs ：

```powershell
powershell -ExecutionPolicy Bypass -File dev.ps1
```

测试：`cd backend; .venv\Scripts\python -m pytest`

离线排盘（`frontend/lib/engine.ts`）与后端逐字段核对：

```powershell
cd backend; .venv\Scripts\python scripts\engine_fixtures.py ..\frontend\tests\engine-fixtures.json; cd ..
cd frontend; npm run test:engine; cd ..
```

## 部署到 Vercel

前后端在同一个 Vercel 项目里部署，由根目录的 `vercel.json` 定义（[Vercel Services](https://vercel.com/docs/services)）：`/api/*` 交给 `backend`，其余交给 `frontend`。项目设置：

- Root Directory：留空（仓库根目录，不是 `frontend`）
- Framework Preset：Services
- 不需要设置 `BACKEND_URL`

## AI 分析

阴盘下输入所问之事，由 Claude（`claude-opus-5-5`）按 `backend/qimen/skills/yinpan/` 里的 skill 文件分析，流式输出第二至第七章；第一章盘面和四害底色由程序生成。四害清单、旺衰、日历等事实由 `qimen/facts.py` 算好交给 AI，AI 只做判断，不自己排盘。报告可以下载成单个 HTML，或用浏览器打印存为 PDF（Letter 纵向，页脚有页码、问题和时间）。

后端环境变量：

| 变量 | 说明 |
| --- | --- |
| `ANTHROPIC_FOUNDRY_API_KEY` | 用 Microsoft Foundry 时填 Foundry 的密钥。设了它就走 Foundry |
| `ANTHROPIC_FOUNDRY_BASE_URL` | Foundry 地址，形如 `https://<资源名>.services.ai.azure.com/anthropic/`；直接粘贴带 `/v1/messages` 的完整地址也可以 |
| `CLAUDE_MODEL` | 模型名，Foundry 上是部署名；不填默认 `claude-opus-5-5` |
| `ANTHROPIC_API_KEY` | 不用 Foundry 时，直接用 Claude API 的密钥。两种都没设，接口返回 503 |
| `GOOGLE_CLIENT_ID` | Google 登录的 OAuth Client ID |
| `APPLE_CLIENT_ID` | Apple 登录的 Services ID（如 `com.example.qimen.web`） |
| `MICROSOFT_CLIENT_ID` | Microsoft 登录的 Application (client) ID |
| `SESSION_SECRET` | 签登录会话 cookie 的随机串，至少 32 个字符（可用 `openssl rand -hex 32` 生成）。Vercel 上必填；改了它所有人要重新登录 |
| `ALLOWED_EMAILS` | 允许使用本站的邮箱，逗号分隔，不分大小写。三种登录方式都按邮箱比对。管理员 `husunwayinc@gmail.com` 总能登录；也可以在管理页面添加账号（见“订阅与管理”） |
| `ADMIN_EMAILS` | 其他管理员的邮箱，逗号分隔，不分大小写。和 `husunwayinc@gmail.com` 一样能进管理页、不受额度限制，也总能登录。放环境变量是为了不把别人的邮箱写进公开的代码 |

### 登录

整个网站只对登录的授权账号开放：没登录只看到登录页，排盘、化解、AI 分析、历史的接口也都要登录（只有 `/api/auth/*` 不用）。三个 `*_CLIENT_ID` 设了哪个，页面上就出现哪个登录按钮；部署在 Vercel 上时一个都不设就拒绝服务，本机开发一个都不设则不要求登录。

登录时浏览器用各家的弹窗拿到 ID token，后端核验签名、受众、签发方、邮箱已验证并在允许名单里，然后发一个 30 天的会话 cookie（HttpOnly，只发往 `/api`）。页面上不保存任何令牌。Microsoft 只认个人账号（outlook.com、hotmail.com 等）和已验证域名的工作账号的邮箱；Apple 用户若选“隐藏邮件地址”，拿到的是 `@privaterelay.appleid.com` 转发地址，要把它也加进 `ALLOWED_EMAILS` 或在管理页面添加。

- **Google**：Google Cloud Console → APIs & Services → Credentials → Create credentials → OAuth client ID，类型选 Web application，Authorized JavaScript origins 填 `https://qimen-ruby.vercel.app`、`http://localhost:3000` 和 `http://localhost`，不需要 redirect URI 和 client secret。
- **Microsoft**：Azure 门户 → Microsoft Entra ID → App registrations → New registration，Supported account types 选“任何组织目录中的帐户和个人 Microsoft 帐户”，Redirect URI 平台选 **Single-page application (SPA)**，填 `https://qimen-ruby.vercel.app/auth/microsoft`；建好后在 Authentication 里再加 `http://localhost:3000/auth/microsoft`。不需要 client secret。把 Overview 里的 Application (client) ID 填进 `MICROSOFT_CLIENT_ID`。
- **Apple**：需要 Apple Developer Program 会员（每年 99 美元）。Certificates, Identifiers & Profiles → Identifiers：先建（或用已有的）App ID 并勾选 Sign in with Apple；再建一个 **Services ID**，勾选 Sign in with Apple → Configure，Primary App ID 选刚才的 App ID，Domains 填 `qimen-ruby.vercel.app`，Return URLs 填 `https://qimen-ruby.vercel.app/`（末尾斜杠不能少）。Services ID 的 Identifier 填进 `APPLE_CLIENT_ID`。Apple 不接受 localhost，只能在线上测试。

### 历史记录

分析完成后点“存入历史”，存进 Azure Blob Storage；“历史”菜单列出自己存过的记录，点一条恢复当时的盘、问题和分析，也可以打开报告页或删除。存储的访问密钥只在服务器上，浏览器经 `/api/records` 读写，每个账号只看得到自己的记录。

| 变量 | 说明 |
| --- | --- |
| `AZURE_STORAGE_ACCOUNT` | 存储账户名 |
| `AZURE_STORAGE_KEY` | 存储账户的访问密钥（Access keys 页面的 key1 或 key2） |
| `AZURE_STORAGE_CONTAINER` | 容器名，不填默认 `qimen`；不存在时第一次保存会自动建（私有） |
| `AZURE_STORAGE_CONNECTION_STRING` | 也可以不填上面两项，直接粘贴 Access keys 页面的连接字符串 |

建存储账户：Azure 门户 → Storage accounts → Create，性能选 Standard、冗余选 LRS 即可。建好后在 Security + networking → Access keys 里点 Show 复制。不要打开匿名访问（Allow Blob anonymous access 保持关闭）。

每条记录在容器里存两个 blob，放在 `<登录邮箱>/` 下（本机不登录时在 `local/` 下）：`<id>.json` 供载入，`<id>.html` 是报告页。报告页由服务器以沙箱方式返回，页面里的脚本不会执行。没有配置存储时，“存入历史”按钮不出现，历史页提示未配置。

**同步到 Google Drive**：用 Google 账号登录时，历史页有“一键同步到 Google Drive”按钮，把还没同步过的报告页逐条上传到用户自己 Drive 的 `Qimen History` 文件夹（第一次点会弹出 Google 授权窗口）。浏览器直接调用 Drive API，权限只要 `drive.file`，只能碰本站建的文件；已同步的按记录 id 识别，不会重复上传。需要在登录用的那个 Google Cloud 项目里：APIs & Services → Library 启用 **Google Drive API**，OAuth consent screen 的 Scopes 里加上 `.../auth/drive.file`。

改分析规则只需改 skill 文件：`SKILL.md` 是规则和输出格式，`references/` 是用神类象和十干克应表。

## 订阅与管理

三种订阅，额度不同；能用哪些功能页由管理员设定（见下），默认全部能用：

| 订阅 | 每月 AI 分析 | 最多存的记录 |
| --- | --- | --- |
| 免费版 | 3 次 | 3 条 |
| 标准版 | 30 次 | 30 条 |
| 高级版 | 300 次 | 300 条 |

- 能登录的人：`ALLOWED_EMAILS` 里的邮箱、管理员在管理页面添加的账号、管理员本人。名单里的人第一次登录时自动是免费版。
- 页头下方显示当前订阅、本月 AI 用量和已存记录数。AI 次数按北京时间自然月计，每月 1 日清零；分析出错、超时或中途停止的不计。用完后再请求直接返回 429，不调用 AI。存满后不能再存，删掉旧的可以再存；降级后超出上限的旧记录保留。
- 管理页面 `/admin` 只有管理员能进：`husunwayinc@gmail.com` 和环境变量 `ADMIN_EMAILS` 里的邮箱（服务器同样只认这些）：可以添加账号（等于加进登录名单）、改订阅、写备注、删除账号。管理员不受额度限制，也不在账号列表里。
- **订阅的功能页**：管理页“订阅的功能页”一栏按订阅勾选能用的功能页（阴盘、阳盘、化解、出行、万年历、求测、AI 分析、历史、学习），勾选即保存，每种订阅至少留一个。没开的功能页不显示；打开的网址指向没开的页时换到第一个能用的。服务器同样拒绝（403）：阳盘 `/api/yangpan`、化解 `/api/yinpan/remedies`、出行 `/api/chuxing`、AI 分析 `/api/yinpan/analysis`、历史 `GET /api/records*`、求测 `/api/community/*`。阴盘接口不拦，因为化解、AI 分析也要用它；万年历和学习在手机上就能显示，只是隐藏。设定存在容器的 `_plan_tabs.json`（`GET`/`PUT /api/admin/plan-tabs`），服务器缓存一分钟，所以改动最多一分钟后对所有用户生效。前端的名单在 `frontend/lib/tabs.ts`，要和 `backend/qimen/accounts.py` 的 `TABS` 一致（有测试核对）。管理员本人和本机开发不受限制。
- **登录记录**：每次登录尝试（网页和 iPhone App，成功和被拒的）都记下时间、邮箱、登录方式、结果、IP 和浏览器，管理页“登录记录”一栏列出最近 14 天的，可按邮箱或 IP 筛选、只看被拒的。被拒原因有：不在名单里、邮箱没验证、凭证无效或过期、连不上登录服务、不支持的登录方式；凭证没通过核验时邮箱取自凭证本身，标“?”仅供参考。每条存成容器 `_logins/` 下的一个空 blob，内容在元数据里（`GET /api/admin/logins`），超过 14 天的在查看时删掉。记录失败不影响登录。
- 账户存在历史记录同一个 Azure 容器的 `_accounts/<邮箱>.json`，所以要先配置好存储；扣次数时用 ETag 防止并发请求互相覆盖。
- 目前没有接入在线支付：收费后由管理员在管理页面手动升级。

## 阳盘

时家转盘，布盘与阴盘相同（天禽寄坤二），不排隐干。按节气三元定局：节气对应的上、中、下元局数见 `yangpan.JU_TABLE`；元按日柱符头（甲、己日），符头地支为子午卯酉为上元、寅申巳亥为中元、辰戌丑未为下元。

- **拆补法**（默认）：节气按交接的实际时刻。
- **置闰法**：上元符头先于节气为超神，后于节气为接气。冬至、夏至前的上元符头相差不超过 9 天即超神用之；超过则在其前的大雪、芒种置闰，重复一个节气的三元。例如 2024 年闰大雪，冬至从 12-26 甲子日接气。

## 奇门出行诀

菜单“出行”：可选八门中的任一门出行（开、休、生、景，及凶门伤、杜、死、惊）。每个时辰都附一句提示：这个门宜做什么，落在这个宫（方位）又利什么。按阳盘取该门所落之宫，给出当前（或指定）时辰的吉方、吉格、评分，以及静态（不出门）和动态（出门）的开运做法，并列出之后三天每天可取的时辰；点一个时辰即以它起局。接口为 `GET /api/chuxing`（参数同阴盘，另有 `days` 1～7、`gate` 八门之一）。

规则由《开门出行诀》《休门出行诀》《生门出行诀》的 95 个实例反推，实例收在 `backend/tests/chuxing_cases.py`，由 `test_chuxing.py` 逐条核对。原文整天列出的 27 天里，程序选出的时辰与原文完全一致。景、伤、杜、死、惊五门原文没有实例，按同样的规则套用（景门取震巽坤艮，伤门坎离巽，杜门坎离震，死门离乾兑，惊门坤艮坎乾）；这五门祈请的神明、第 2 步动作，以及八门八宫的提示，都是按类象补写的：

- 门与宫：只取宫生门、门生宫或比和；门迫（门克宫）、宫克门、伏吟（落本宫）、反吟（落对宫）不取。开门取坎艮坤兑，休门取乾兑震巽，生门取离乾兑（生门落坤比和，但是反吟）。
- 该宫空亡、天盘干击刑、临白虎、五不遇时也不取。临九地可取，不加分。
- 评分：底分 40；天辅、天心、天任 +20；值符、太阴、六合、九天 +20；天盘乙丙丁戊 +10；地盘乙丙丁戊 +10。
- 吉格（按原文先后）：三奇八门（天盘三奇）、日/月/星奇得使、乙/丙/丁奇升殿（乙临震、丙临离、丁临兑）、真诈/休诈/重诈（三奇＋太阴/六合/九地）、日照门闾/月映当门/玉女守门（值使门加地盘乙/丙/丁）、龙遁（天盘乙临坎）、神遁（丙＋九天＋生门）、相佐（值符加地盘三奇）、欢怡（天盘三奇加地盘旬首）、三胜宫（值符、九天、生门所在）、五不击（值符、九天、九地、生门、值使所在）。丙奇升殿原文没有实例，按古法补上。
- 冥想的神明随八神，剑指所写的字随宫，静态祈请的神明（开门如意轮观音、休门准提佛母、生门大黑天财神）和第 2 步的动作随门；第 3 步的动作按天盘干、地盘干，原文出现过的组合照录，其余按两干类象拼出。

出行诀属阳盘置闰法，固定用置闰法排盘，不随“排盘设置”里的阳盘定局法；接口也不接受 `method` 参数。

“出行”页底部的“吉格科普”逐条解释每个吉格：本站怎么判定、古籍原文（《烟波钓叟歌》《遁甲演义》四库本、《奇门法窍》，附维基文库或 ctext 链接）、白话，并标明与古籍一致、出行诀用法不同，还是古籍中未找到（日照门闾、月映当门、三奇升殿这三类名称没有找到古籍出处，页面上如实写明）。

## 求测社区

“求测”页：登录用户可以把当前的盘（起局时间和地点设置，不含姓名、出生年）连同问题分享出去，其他用户在自己的浏览器里排出同一个盘，写下预测。

- 求测人给每条预测打 1～5 星；结帖时评分最高且不低于 3 星的预测得 10 个奖励点，并列的都得。不能预测自己的求测，每人每帖只能预测一次；每人最多同时 5 个未结帖的求测。
- 奖励点可兑换高级版折扣券：100 点换 10%，最多 50%。站点没有在线支付，券号列在管理页，管理员按折扣价升级后点“标记已用”。
- 其他用户只看到昵称（默认“道友”加四位编号，可在“奖励点与兑换”里改），看不到邮箱。管理员可以删除任何求测和预测。
- 数据存在历史记录所用的同一个 Azure 容器里（`_community/posts/`），奖励点和折扣券记在账户里；结帖先记点再标结帖，按“帖子/预测”去重，重试不会多发。没有配置存储时这一页不可用。

## 农历万年历

菜单“万年历”（`components/Calendar.tsx`、`lib/almanac.ts`）：1900–2100 年月历，每格显示农历日或节日、节气、三教圣诞，标出黄道日、佛道儒节日和法定假日的休/班。点一天看黄历：干支、生肖、纳音、佛历道历、黄道黑道（十二天神）、建除、二十八宿、宜忌、冲煞、彭祖百忌、吉神凶煞、喜神福神财神贵人方位、胎神、斋日、十二时辰吉凶，可一键以该日起局排盘。带虚线的词（农历、干支、纳音、黄道黑道、十二天神、建除、二十八宿、节气、宜忌事项、吉神凶煞、方位、胎神、斋日、节日等）可悬停或点按看中英文解释（`lib/almanacTips.ts`、`components/Tip.tsx`）。

管理页“三教节日”一栏按农历日期列出历法库收录的佛、道、儒节日（默认只列万年历显示的 52 个主要节日，可切换为全部 287 个，可按宗教、填写情况筛选和搜索），管理员可逐个填写简介和仪轨（中英文）；“其他宗教节日”一栏可加入历法库没有的节日，填名字、宗教、农历日期（`backend/qimen/festivals.py`，存在存储容器的 `_festivals.json`）。名字与历法库已有的节日相同时（输入时有下拉建议，选中会自动带出宗教和日期），资料附在那个节日上；填了农历月日的，即使历法库没有，也每年在那天显示（闰月不算）。简介和仪轨各有中文、英文两栏，另有英文名。编辑时可用 AI：“AI 起草”按节日名、宗教和日期写一份中英文草稿（已有内容时为“AI 重写”，会在原文基础上改写），“AI 校对”只改错别字、语法和标点，不改内容，“AI 翻译成英文”把中文译到空着的英文栏；改动可“撤销 AI 修改”，管理员点保存前不会存（`backend/qimen/festival_ai.py`，`POST /api/admin/festivals/ai`，用与解盘相同的 Anthropic/Foundry 配置，未配置时返回 503）。AI 草稿可能有误，保存前请核对。万年历当天显示“节日介绍”，节日标签的提示里也有简介。没配置存储时万年历照常显示，只是没有这些资料。“择日”按事项（嫁娶、开市、入宅、出行等）列出之后 30～365 天中宜做且不忌的日子，可只看黄道日。

数据全部来自开源历法库 lunar-javascript，本站不改动宜忌和节日日期，只挑选“主要节日”：佛教取其“佛教纪念日”表；道教取其道教节日表中的主要圣诞（玉皇、三官、三清、文昌、玄天上帝、张天师、妈祖、东岳、吕祖、关帝、王母、斗姥、太乙救苦天尊等），其余神诞、会日放在“其他”里；儒家取其所收至圣先师孔子诞辰（八月廿七、冬月初四两说）与讳辰（二月十八）。断网也能用。抽查测试在 `frontend/tests/almanac.test.ts`（`npm run test:engine` 一并运行）。

万年历同时是一个 Web API，供别的前端共用：

- **默认（不用配置）**：前端自带 `/api/almanac/v1/...`（`frontend/app/api/almanac/[...path]/route.ts`，用 `lib/almanac.ts` 计算），部署本站就有，不需要另外部署；万年历页仍在浏览器里计算，断网可用。
- **可选：独立服务**：`almanac-api/`（FastAPI + lunar_python，接口与字段和内置版完全相同）可单独部署成一个 Vercel 项目。在本站设置 `ALMANAC_REMOTE_URL`（及 `ALMANAC_REMOTE_KEY`）并重新部署后，`/api/almanac/...` 改为在服务器端转发到它（密钥不进浏览器），万年历页也经它取数据，取不到时退回本机计算。
- `ALMANAC_ALLOWED_ORIGINS` 决定哪些别的网站可在浏览器里直接调用（CORS），`ALMANAC_TIMEZONE` 决定“今天”（默认 Asia/Shanghai）。

详见 [almanac-api/README.md](almanac-api/README.md)。

## 语言：中文、中英对照、英文

页头右上角的“中文 / 中英 / EN”三个按钮切换语言；第一次打开时按浏览器语言选中文或英文，之后记住所选。

- **中文**：全部中文。
- **中英对照**：短标签写成“中文 English”，长句中文一行、英文一行；盘面格子仍用中文。学习页显示英文正文，术语带中文，可点“看中文原文”切换到中文版。
- **英文**：全部英文，不留汉字。盘上的天干地支（Jia-Zi）、九星、八门、八神、宫名，黄历的宜忌、十二天神、建除、二十八宿、纳音、彭祖百忌、吉神凶煞、胎神、方位、斋日，节气、节日和佛道儒三教圣诞都译成英文（`frontend/lib/terms.ts`、`frontend/lib/almanacEn.ts`）。英文句子里剩下的中文术语由 `frontend/lib/english.ts` 的 `toEnglish` 按词表换掉（后端对应 `backend/qimen/english.py`）。吉神凶煞等名字为直译。管理员写的节日简介、仪轨用英文栏（见下）。

实现：

- 界面文字在前端写成 `t("中文", "English")` 成对出现（`frontend/lib/i18n.ts`，三种语言由 `pick` 决定显示方式），学习页的长文另有英文版组件。
- 所选语言写入 cookie `qimen-lang`（`zh`、`bi`、`en`），后端（`backend/qimen/i18n.py`）据此回错误信息和化解说明：英文版只用英文，对照版中英都给；AI 分析在对照版和英文版都用英文写，英文版要求不出现汉字。
- 出行诀的结果由后端和离线引擎用中文算出，英文版在前端换成英文（`frontend/lib/chuxingEn.ts`），联网和断网显示一致。
- 节日资料有中文、英文两套栏位：`name_en`、`intro_en`、`ritual_en`。管理员保存时英文栏还空着，后端先用 AI 译好再存；AI 没配置或出错时照存，并提示英文缺失。管理页有“AI 翻译成英文”，也有“用 AI 补全英文”，一次补齐所有缺英文的旧资料。英文版万年历只显示英文栏，不显示中文；还没英文的旧资料，在英文或对照版万年历里打开那一天时，页面请服务器当场用 AI 翻译这一条（`POST /api/festivals/{id}/english`）并写回，只填英文栏，不改编辑人和时间；翻译期间显示“正在翻译”，失败时显示“暂时还没有”，同一条 1 分钟内不重复翻译。不用后台任务，因为 Vercel 的函数发出响应后可能被冻结，后台翻译做不完。
- 测试：`frontend/tests/english.test.ts` 逐日检查 2020–2031 年万年历出现的每个值都有英文，管理页列出的所有三教节日都有英文名；`backend/tests/test_i18n.py` 检查三种语言的后端文字。

## 手机使用

- **安装到主屏幕（PWA）**：手机浏览器打开网站，iPhone 用 Safari“分享 → 添加到主屏幕”，Android 用 Chrome“安装应用”。之后像 App 一样全屏打开（`app/manifest.ts`、`public/sw.js`）。
- **离线排盘**：登录过一次后，断网也能打开，阴盘、阳盘、出行诀改在手机上计算（`lib/engine.ts`，由 lunar-javascript 移植后端引擎，结果与后端相同，见上面的核对测试）。化解、AI 分析、历史记录、订阅用量仍需联网。Service Worker 只在正式部署（`next build`）时注册，`/api/*` 不缓存。
- **Android App**：`android/` 是用 Bubblewrap 生成的 TWA 项目，可构建 APK 直接安装或 AAB 上传 Google Play，构建和测试方法见 [android/README.md](android/README.md)。
- **iPhone App**：`ios/` 是 SwiftUI ＋ WKWebView 的原生外壳，登录改到 Safari 完成后用一次性 code 交回 App，“加入日历”直接写进 iPhone 日历。在 Mac 上用 Xcode 构建并用免费 Apple ID 装到自己的手机，步骤见 [ios/README.md](ios/README.md)。
- **定位**：地点旁的“📍 定位”用手机 GPS 取经度（真太阳时）和手机当前时区。
- **指南针**：出行诀每个吉时都有一个罗盘，红色箭头指向吉方；点“开启指南针”后随手机转动并提示向左或向右转多少度（iPhone 会请求方向传感器权限）。没有磁力计的设备只显示上北下南的静态罗盘。
- **吉时提醒**：每个吉时可“加入日历”（下载 .ics，带提前 0～60 分钟的提醒），或一次把之后几天的全部吉时加入日历；也可直接打开 Google 日历。提醒由手机日历准时发出，不需要开着本应用、不需要联网。没有做服务器推送：Vercel 免费版的定时任务一天只能跑一次，做不到按时辰推送，iPhone 也只有安装到主屏幕的网页才能收推送。

## 学习

菜单“学习”有两页：

- **阴盘排盘**：按本站的排法（转盘、天禽寄坤、局数＝年支＋农历月＋农历日＋时支）分 11 步讲排盘，每一步配同一个例题（2025-03-18 17:00 北京，真太阳时）。例题数字由 `backend/tests/test_paipan_guide.py` 与程序核对，改了排盘规则这个测试会失败，提醒同步更新页面。
- **用神分析**：取用神、看状态、应期，附完整例题。

## 阴盘化解

“化解”页对当前阴盘的四害（含地盘干、隐干、星门）按宫归并，逐项给出原则、择时择日、方位象法和行事建议，全部由程序推算：

| 四害 | 化解原则 | 择时 |
| --- | --- | --- |
| 空亡 | 填实或冲实 | 空亡地支或其对冲地支的日、时 |
| 入墓 | 冲墓（乾戌、艮丑、巽辰、坤未） | 与墓库相冲地支的日、时 |
| 击刑 | 以合解刑 | 与受刑地支六合的日、时 |
| 门迫 | 五行通关（门所生、又生宫者） | 之后该门不受迫的时辰（逐个时辰重新起局） |

时辰换算回当地钟表时间（含真太阳时修正），择日列 30 天内、择时列 36 小时内最先到的三次。

## 排盘规则

| 项目 | 规则 |
| --- | --- |
| 真太阳时 | 默认启用：钟表时间换算为 UTC，加经度 × 4 分钟，再加均时差。日柱、时柱、农历日和 23:00 换日都按真太阳时 |
| 默认地点 | Thornhill, Ontario（西经 79.42°，America/Toronto），在 `frontend/lib/cities.ts` 的 `DEFAULT_CITY` 修改 |
| 节气 | 年柱、月柱、阴阳遁按节气的绝对时刻判断，不受真太阳时影响 |
| 局数 | (年支序数 + 农历月 + 农历日 + 时支序数) ÷ 9 取余，余 0 作 9；闰月按本月月数 |
| 阴阳遁 | 冬至时刻起阳遁，夏至时刻起阴遁 |
| 地盘 | 戊己庚辛壬癸丁丙乙，从局数宫起，阳顺阴逆 |
| 值符、九星 | 旬首所在宫的星随时干，转盘；天禽寄坤二宫，随天芮 |
| 值使、八门 | 旬首所在宫的门按时辰数宫，阳顺阴逆；八门顺时针排 |
| 八神 | 值符、腾蛇、太阴、六合、白虎、玄武、九地、九天，阳顺阴逆 |
| 隐干 | 时干加值使落宫，随地盘干顺时针转；若与地盘重合，改为时干入中宫，阳顺阴逆飞布；时干在中宫时用坤宫地盘干入中 |
| 宫位卦象 | 星的本宫为上卦，门的本宫为下卦，如天心（乾）加死门（坤）为天地否；天禽随天芮取坤 |
| 击刑 | 戊3 己2 庚8 辛9 壬4 癸4 |
| 入墓 | 乙丙戊6 丁己庚8 辛壬4 癸2 |

各家有分歧、做成选项的：换日时刻（23:00 或 0:00）、定局年支的换年时刻（立春或正月初一）。

规则和测试实例的出处：

- [阴盘奇门排盘详解](https://qimen.yi958.com/qmfp/10551)：起局、隐干及其特例、2019-05-02 例
- [阴盘遁甲排盘方法](https://www.sohu.com/a/779851309_121894854)：局数公式、1980 年例
- [阴盘奇门系统概论](https://blog.sina.com.cn/s/blog_8cb21c720102z060.html)：阳遁二局乙巳的完整盘。测试只用它核对布盘：该盘标注的局数与上面的公式对不上，没有用来验证起局

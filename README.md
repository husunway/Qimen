# 奇门遁甲

目前完成阴盘排盘。

- `backend/`：Python 排盘引擎（`qimen/yinpan.py`）和 FastAPI 接口（`qimen/api.py`）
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
| `GOOGLE_CLIENT_ID` | Google 登录的 OAuth Client ID。AI 分析只对登录的授权账号开放；部署在 Vercel 上时不设就拒绝服务，本机开发不设则不要求登录 |
| `ALLOWED_EMAILS` | 允许使用 AI 分析的 Google 账号，逗号分隔；不填默认 `husunwayinc@gmail.com` |

创建 Client ID：Google Cloud Console → APIs & Services → Credentials → Create credentials → OAuth client ID，类型选 Web application，Authorized JavaScript origins 填 `https://qimen-ruby.vercel.app`、`http://localhost:3000` 和 `http://localhost`，不需要 redirect URI 和 client secret。

存入 Google Drive、载入历史用同一个 Client ID，在浏览器里直接调用 Drive API，权限只要 `drive.file`（只能读写本站建的文件）。需要在同一个 Google Cloud 项目里启用 **Google Drive API**，并在 OAuth consent screen 的 Data access 里加上 `.../auth/drive.file`。每条记录在 Drive 的“奇门阴盘”文件夹里存两个文件：`.json` 供载入历史，`.html` 可在 Drive 里直接打开阅读；同名时加 `_v2`、`_v3`，不覆盖。

改分析规则只需改 skill 文件：`SKILL.md` 是规则和输出格式，`references/` 是用神类象和十干克应表。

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

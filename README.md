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

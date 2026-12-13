import logging
import time
from datetime import datetime
from typing import Annotated, Literal
from zoneinfo import available_timezones

from fastapi import Cookie, Depends, FastAPI, HTTPException, Path, Query, Request, Response
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import HTMLResponse, RedirectResponse, StreamingResponse
from pydantic import BaseModel, Field, StringConstraints

from . import accounts, auth
from .analysis import build_prompt, make_backend, stream_analysis
from . import chuxing, community, festival_ai, festivals, logins, remedies, storage, yangpan
from .facts import describe
from .screen import reject_reason
from .yinpan import Chart, YearBy, compute, moment
from .i18n import LangMiddleware, tr

# 整站只对登录的授权账号开放：除 /api/auth/* 外，每个接口都要过 auth.require_user
app = FastAPI(title="奇门遁甲排盘 API")
app.add_middleware(LangMiddleware)


def need_tab(tab: accounts.TabId):
    """订阅里没开这个功能页时拒绝（403）。管理员在管理页设定每种订阅能用哪些。"""

    def check(user: Annotated[str | None, Depends(auth.require_user)]) -> None:
        accounts.check_tab(user, tab)

    return Depends(check)

TIMEZONES = available_timezones()


class ChartParams(BaseModel):
    time: datetime = Field(description="当地钟表时间，不带时区，如 2025-02-08T09:09")
    longitude: float | None = Field(
        None, ge=-180, le=180, allow_inf_nan=False, description="经度，东经为正；启用真太阳时必填"
    )
    tz: str = Field("Asia/Shanghai", description="time 所在的 IANA 时区")
    true_solar: bool = Field(True, description="按真太阳时排盘")
    day_start: Literal["23", "0"] = Field("23", description="换日时刻")
    year_by: YearBy = Field("lichun", description="定局用的年支以何时换年")

    def check(self) -> None:
        if self.time.tzinfo is not None:
            raise HTTPException(422, tr("time 请使用不带时区的当地时间", "time must be a local time without a time zone"))
        if not 1900 <= self.time.year <= 2100:
            raise HTTPException(422, tr("仅支持 1900 至 2100 年", "Only years 1900 to 2100 are supported"))
        if self.tz not in TIMEZONES:
            raise HTTPException(422, tr("未知时区", "Unknown time zone"))
        if self.true_solar and self.longitude is None:
            raise HTTPException(422, tr("启用真太阳时需要提供 longitude", "True solar time needs a longitude"))

    @property
    def place(self) -> dict:
        return {
            "longitude": self.longitude if self.true_solar else None,
            "tz": self.tz,
            "day_start": 23 if self.day_start == "23" else 0,
        }

    def chart(self, time: datetime | None = None) -> Chart:
        """time 不给则用 self.time；给出时按同样的地点和设置为另一时刻起局。"""
        self.check()
        return compute(time or self.time, year_by=self.year_by, **self.place)


class YangParams(ChartParams):
    method: yangpan.Method = Field("chaibu", description="定局法：chaibu 拆补法，zhirun 置闰法")


BirthYear = Annotated[int, Field(ge=1900, le=2100)]


class AnalysisRequest(BaseModel):
    chart: ChartParams
    question: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=1000)]
    gender: Literal["男", "女"] | None = None
    birth_year: BirthYear | None = None
    other_birth_year: BirthYear | None = None


@app.get("/api/yinpan", dependencies=[Depends(auth.require_user)])
def yinpan(params: Annotated[ChartParams, Query()]) -> Chart:
    return params.chart()


@app.get("/api/yinpan/remedies", dependencies=[need_tab("remedy")])
def yinpan_remedies(params: Annotated[ChartParams, Query()]) -> remedies.RemedyReport:
    chart = params.chart()
    day_date = moment(params.time, **params.place).day_date
    return remedies.build(chart, params.time, day_date, params.chart, zi_day=params.day_start == "23")


class ChuxingParams(ChartParams):
    days: int = Field(3, ge=1, le=7, description="从起局时间所在日起列出几天的十二时辰")
    gate: chuxing.GateName = Field("开", description="用哪个门出行：开、休、生、景、伤、杜、死、惊")


@app.get("/api/chuxing", dependencies=[need_tab("chuxing")])
def chuxing_plan(params: Annotated[ChuxingParams, Query()]) -> chuxing.Plan:
    """奇门出行诀：当前时辰该门的吉方、吉格、评分，以及之后几天每个时辰的结果。"""
    params.check()
    return chuxing.plan(params.time, params.place, params.days, params.gate)


@app.get("/api/yangpan", dependencies=[need_tab("yang")])
def yangpan_chart(params: Annotated[YangParams, Query()]) -> yangpan.YangChart:
    params.check()
    return yangpan.compute(params.time, method=params.method, **params.place)


log = logging.getLogger(__name__)


@app.get("/api/auth/config")
def auth_config() -> dict:
    """前端据此显示已配置的登录按钮、是否能存历史；Client ID 本来就是公开的。"""
    return {"providers": auth.client_ids(), "storage": storage.configured()}


class SignIn(BaseModel):
    provider: auth.Provider
    id_token: Annotated[str, StringConstraints(min_length=20, max_length=8192)]


@app.post("/api/auth/session")
def sign_in(body: SignIn, request: Request, response: Response) -> dict:
    """用第三方 ID token 换本站会话 cookie。同步函数，取公钥的网络请求在线程池里跑。每次尝试都记进登录记录。"""
    try:
        user = auth.verify_id_token(body.provider, body.id_token)
    except auth.Rejected as e:
        logins.record(request, email=e.email, provider=body.provider, via="web", ok=False,
                      reason=e.reason, email_checked=e.email_checked)
        log.info("sign-in refused (%s) for %s via %s", e.reason, e.email or "?", body.provider)
        raise
    accounts.ensure(user.email)
    auth.issue_session(response, user)
    logins.record(request, email=user.email, provider=user.provider, via="web", ok=True)
    log.info("signed in %s via %s", user.email, user.provider)
    return {"email": user.email, "provider": user.provider}


@app.get("/api/auth/me")
def me(session: Annotated[str | None, Cookie(alias=auth.COOKIE)] = None) -> dict:
    """未登录返回 user: null，不报错。"""
    user = auth.read_session(session) if auth.client_ids() else None
    return {"user": None if user is None else {"email": user.email, "provider": user.provider}}


class AppCodeRequest(BaseModel):
    challenge: Annotated[str, StringConstraints(min_length=43, max_length=43)]


@app.post("/api/auth/app-code")
def app_code(body: AppCodeRequest, session: Annotated[str | None, Cookie(alias=auth.COOKIE)] = None) -> dict:
    """iPhone App 登录第 2 步：已在 Safari 登录的用户换一个 2 分钟内有效、绑定 challenge 的一次性 code。"""
    user = auth.read_session(session) if auth.client_ids() else None
    if user is None:
        raise HTTPException(401, tr("请先登录", "Please sign in first"))
    return {"code": auth.issue_app_code(user, body.challenge)}


APP_LOGIN_FAILED = """<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>登录失败</title>
<body style="font:16px/1.6 system-ui;padding:24px"><h1 style="font-size:20px">登录没有完成</h1>
<p>{reason}</p><p><a href="/">返回首页重新登录</a></p></body></html>"""


@app.get("/api/auth/app-exchange", response_model=None)
def app_exchange(
    request: Request, code: Annotated[str, Query(max_length=4096)], verifier: Annotated[str, Query(max_length=128)]
) -> Response:
    """iPhone App 登录第 3 步：App 在自己的网页视图里打开此地址，核对后发会话 cookie 并回到首页。"""
    try:
        user = auth.redeem_app_code(code, verifier)
    except auth.Rejected as e:
        logins.record(request, email=e.email, provider="", via="app", ok=False,
                      reason=e.reason, email_checked=e.email_checked)
        return HTMLResponse(APP_LOGIN_FAILED.format(reason=e.detail), status_code=e.status_code)
    except HTTPException as e:
        return HTMLResponse(APP_LOGIN_FAILED.format(reason=e.detail), status_code=e.status_code)
    response = RedirectResponse("/", status_code=303)
    auth.issue_session(response, user)
    logins.record(request, email=user.email, provider=user.provider, via="app", ok=True)
    log.info("signed in %s via %s (iPhone app)", user.email, user.provider)
    return response


@app.post("/api/auth/logout")
def logout(response: Response) -> dict:
    auth.clear_session(response)
    return {"ok": True}


@app.post("/api/yinpan/analysis", dependencies=[need_tab("ai")])
async def analysis(
    request: AnalysisRequest,
    user: Annotated[str | None, Depends(auth.require_user)],
) -> StreamingResponse:
    # 不像话的问题直接拒绝，不调用 AI
    if reason := reject_reason(request.question):
        log.info("question rejected for %s: %s", user or "local", reason)
        raise HTTPException(400, reason)

    backend = make_backend()
    if backend is None:
        raise HTTPException(
            503, tr("AI 分析尚未启用：服务器没有设置 ANTHROPIC_FOUNDRY_API_KEY 或 ANTHROPIC_API_KEY", "AI analysis isn't enabled: the server has no ANTHROPIC_FOUNDRY_API_KEY or ANTHROPIC_API_KEY")
        )

    log.info("analysis requested by %s", user or "local")
    facts = describe(
        request.chart.chart(), request.chart.time, request.birth_year, request.other_birth_year
    )
    prompt = build_prompt(facts, request.question, request.gender, request.birth_year is not None)
    await run_in_threadpool(accounts.consume_ai, user)  # 本月次数用完时 429，不调用 AI

    async def counted():
        finished = False
        try:
            async for line in stream_analysis(backend, prompt):
                finished = finished or '"type": "done"' in line
                yield line
        finally:
            if not finished:  # 出错、超时或用户中途停止：这次不算
                await run_in_threadpool(accounts.refund_ai, user)

    return StreamingResponse(
        counted(),
        media_type="application/x-ndjson",
        # no-transform 防止中间代理压缩缓冲，保证逐字到达
        headers={"Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no"},
    )


# ---- 历史记录（Azure Blob Storage） ----

UserEmail = Annotated[str | None, Depends(auth.require_user)]
RecordId = Annotated[str, Path(pattern=storage.ID_PATTERN)]


class SaveRecord(BaseModel):
    time: Annotated[str, StringConstraints(max_length=40)]
    settings: dict
    asker: dict
    chart: dict
    text: Annotated[str, StringConstraints(max_length=200_000)]
    html: Annotated[str, StringConstraints(max_length=3_000_000)]
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]


@app.post("/api/records")
def save_record(body: SaveRecord, user: UserEmail) -> dict:
    accounts.check_records(user)
    record = body.model_dump(exclude={"html", "title"})
    return storage.save(user, record, body.html, body.title)


@app.get("/api/records", dependencies=[need_tab("history")])
def list_records(user: UserEmail) -> dict:
    return {"records": storage.list_records(user)}


@app.get("/api/records/{record_id}", dependencies=[need_tab("history")])
def load_record(record_id: RecordId, user: UserEmail) -> dict:
    return storage.load(user, record_id)


@app.get("/api/records/{record_id}/html", response_class=HTMLResponse, dependencies=[need_tab("history")])
def record_html(record_id: RecordId, user: UserEmail) -> HTMLResponse:
    # 报告里有 AI 写的内容：放进沙箱，不能跑脚本、拿不到本站 cookie
    return HTMLResponse(
        storage.load_html(user, record_id),
        headers={"Content-Security-Policy": "sandbox", "X-Content-Type-Options": "nosniff"},
    )


@app.delete("/api/records/{record_id}")
def delete_record(record_id: RecordId, user: UserEmail) -> dict:
    storage.delete(user, record_id)
    return {"ok": True}


# ---- 订阅与管理员 ----

@app.get("/api/account")
def account(user: UserEmail) -> accounts.Status:
    """当前账号的订阅、本月 AI 用量、已存记录数。"""
    return accounts.status(user)


def require_admin(user: UserEmail) -> str:
    if not accounts.is_admin(user):
        raise HTTPException(403, tr("只有管理员可以进入", "Admins only"))
    return user


Email = Annotated[str, Path(pattern=r"^[^@\s/]+@[^@\s/]+\.[^@\s/]+$", max_length=254)]


class AccountUpdate(BaseModel):
    plan: accounts.PlanId
    note: Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)] | None = None


@app.get("/api/admin/accounts", dependencies=[Depends(require_admin)])
def admin_accounts() -> dict:
    storage.container()  # 存储没配置时直接 503
    return {"accounts": accounts.list_accounts(), "plans": accounts.PLANS}


@app.get("/api/admin/logins", dependencies=[Depends(require_admin)])
def admin_logins() -> dict:
    """最近 14 天的登录尝试（成功和被拒的），最新在前。"""
    return {"attempts": logins.recent(), "days": logins.KEEP_DAYS}


@app.put("/api/admin/accounts/{email}", dependencies=[Depends(require_admin)])
def admin_set_plan(email: Email, body: AccountUpdate) -> dict:
    """设置订阅；账户不存在就新建，也就是把这个邮箱加进登录名单。"""
    accounts.set_plan(email.lower(), body.plan, body.note)
    return {"ok": True}


class PlanTabs(BaseModel):
    tabs: dict[accounts.PlanId, list[accounts.TabId]]


@app.get("/api/admin/plan-tabs", dependencies=[Depends(require_admin)])
def admin_plan_tabs() -> dict:
    """每种订阅能用的功能页。"""
    return {"tabs": accounts.plan_tabs(), "all": accounts.TABS}


@app.put("/api/admin/plan-tabs", dependencies=[Depends(require_admin)])
def admin_set_plan_tabs(body: PlanTabs) -> dict:
    storage.container()  # 存储没配置时直接 503
    return {"tabs": accounts.set_plan_tabs(body.tabs)}


@app.delete("/api/admin/accounts/{email}", dependencies=[Depends(require_admin)])
def admin_remove(email: Email) -> dict:
    """删除账户：不在 ALLOWED_EMAILS 里的就不能再登录；历史记录保留。"""
    accounts.remove(email.lower())
    return {"ok": True}


# ---- 宗教节日资料（管理员编辑，万年历显示） ----

FestivalId = Annotated[str, Path(pattern=festivals.ID_PATTERN)]


TRANSLATE_RETRY_SECONDS = 60  # 同一条资料翻译失败或正在翻译时，这么久之内不再试
_translating: dict[str, float] = {}


@app.get("/api/festivals")
def festival_list(user: UserEmail) -> dict:
    return {"festivals": [festivals.public(f) for f in festivals.list_all()]}


@app.post("/api/festivals/{festival_id}/english")
async def festival_english(festival_id: FestivalId, user: UserEmail) -> dict:
    """英文或对照版万年历打开一条还没英文的资料（多为加英文栏之前存的）时调用：当场用 AI 译好、只写英文栏并返回。
    不用后台任务，因为 Vercel 的函数在响应发出后可能被冻结，后台翻译做不完。"""
    item = next((f for f in await run_in_threadpool(festivals.list_all) if f["id"] == festival_id), None)
    if item is None:
        raise HTTPException(404, tr("没有这条节日资料", "No such festival entry"))
    body = festivals.FestivalIn.model_validate(item)
    if not body.missing_english():
        return {"festival": festivals.public(item)}
    backend = make_backend()
    if backend is None:
        raise HTTPException(503, tr("AI 没有启用，无法翻译", "AI isn't enabled, so this can't be translated"))
    now = time.monotonic()
    if now - _translating.get(festival_id, -TRANSLATE_RETRY_SECONDS) < TRANSLATE_RETRY_SECONDS:
        raise HTTPException(429, tr("正在翻译，请稍后再看", "Already being translated. Check back shortly"))
    _translating[festival_id] = now
    await festival_ai.fill_english(backend, body)  # 出错时抛出带说明的 HTTPException
    english = {k: getattr(body, k) for k in festivals.ENGLISH_FIELDS}
    await run_in_threadpool(festivals.set_english, festival_id, english, item["updated"])
    _translating.pop(festival_id, None)
    log.info("festival %s translated on demand", festival_id)
    return {"festival": festivals.public({**item, **{k: item.get(k) or v for k, v in english.items()}})}


@app.get("/api/admin/festivals", dependencies=[Depends(require_admin)])
def admin_festivals() -> dict:
    storage.container()
    return {"festivals": festivals.list_all()}


async def _with_english(body: festivals.FestivalIn) -> bool:
    """英文栏空着时先用 AI 译好再存（英文版万年历要用）。AI 没启用或出错时照存，返回 False 让前端提示。"""
    if not body.missing_english():
        return True
    backend = make_backend()
    if backend is None:
        return False
    try:
        await festival_ai.fill_english(backend, body)
    except HTTPException as e:
        log.warning("festival auto-translate failed: %s", e.detail)
        return False
    return True


@app.post("/api/admin/festivals")
async def admin_festival_add(body: festivals.FestivalIn, admin: Annotated[str, Depends(require_admin)]) -> dict:
    translated = await _with_english(body)
    item = await run_in_threadpool(festivals.create, body, admin)
    return {**item, "english_missing": not translated}


@app.post("/api/admin/festivals/ai", dependencies=[Depends(require_admin)])
async def admin_festival_ai(body: festival_ai.FestivalAIRequest) -> dict:
    """AI 起草（draft）、校对（polish）或翻译（translate）节日资料；只返回文字，不保存"""
    texts = (body.intro, body.ritual, body.intro_en, body.ritual_en)
    if body.mode == "polish" and not any(x.strip() for x in texts):
        raise HTTPException(422, tr("没有要校对的文字", "There's no text to proofread"))
    if body.mode == "translate" and not (body.intro.strip() or body.ritual.strip()):
        raise HTTPException(422, tr("没有要翻译的中文", "There's no Chinese text to translate"))
    backend = make_backend()
    if backend is None:
        raise HTTPException(
            503, tr("AI 尚未启用：服务器没有设置 ANTHROPIC_FOUNDRY_API_KEY 或 ANTHROPIC_API_KEY", "AI isn't enabled: the server has no ANTHROPIC_FOUNDRY_API_KEY or ANTHROPIC_API_KEY")
        )
    log.info("festival ai %s for %s", body.mode, body.name)
    return await festival_ai.run(backend, body)


@app.put("/api/admin/festivals/{festival_id}")
async def admin_festival_edit(festival_id: FestivalId, body: festivals.FestivalIn, admin: Annotated[str, Depends(require_admin)]) -> dict:
    translated = await _with_english(body)
    item = await run_in_threadpool(festivals.update, festival_id, body, admin)
    return {**item, "english_missing": not translated}


@app.delete("/api/admin/festivals/{festival_id}", dependencies=[Depends(require_admin)])
def admin_festival_remove(festival_id: FestivalId) -> dict:
    festivals.remove(festival_id)
    return {"ok": True}


# ---- 求测社区 ----

PostId = Annotated[str, Path(pattern=storage.ID_PATTERN)]
AnswerId = Annotated[str, Path(pattern=r"^[0-9a-f]{8}$")]


class SharedSettings(BaseModel):
    """分享出去的排盘设置：与前端 Settings 相同，只保留排盘需要的部分"""
    dayStart: Literal["23", "0"] = "23"
    yearBy: YearBy = "lichun"
    trueSolar: bool = True
    city: Annotated[str, StringConstraints(max_length=40)] = ""
    longitude: Annotated[str, StringConstraints(max_length=20)] = ""
    tz: Annotated[str, StringConstraints(max_length=64)] = "Asia/Shanghai"
    yangMethod: yangpan.Method = "chaibu"


class NewPost(BaseModel):
    question: Annotated[str, StringConstraints(strip_whitespace=True, min_length=4, max_length=1000)]
    time: Annotated[str, StringConstraints(pattern=r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$")]
    settings: SharedSettings


class NewAnswer(BaseModel):
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=10, max_length=2000)]


class Rating(BaseModel):
    stars: Annotated[int, Field(ge=1, le=5)]


class Nickname(BaseModel):
    nickname: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=16)]


class Redeem(BaseModel):
    percent: int


@app.get("/api/community/profile", dependencies=[need_tab("community")])
def community_profile(user: UserEmail) -> dict:
    """昵称、奖励点、折扣券和规则。"""
    return community.profile(user)


@app.put("/api/community/profile", dependencies=[need_tab("community")])
def community_nickname(body: Nickname, user: UserEmail) -> dict:
    return community.set_nickname(user, body.nickname)


@app.post("/api/community/redeem", dependencies=[need_tab("community")])
def community_redeem(body: Redeem, user: UserEmail) -> dict:
    """用奖励点兑换高级版折扣券。"""
    return community.redeem(user, body.percent)


@app.get("/api/community/posts", dependencies=[need_tab("community")])
def community_posts(
    user: UserEmail, which: Literal["open", "closed", "mine", "answered"] = "open"
) -> dict:
    return {"posts": community.list_posts(user, which)}


@app.post("/api/community/posts", dependencies=[need_tab("community")])
def community_create(body: NewPost, user: UserEmail) -> dict:
    """发起求测：分享起局时间、地点设置和问题。时间和地点按排盘接口同样检查。"""
    s = body.settings
    lon = None
    if s.trueSolar:
        try:
            lon = float(s.longitude)
        except ValueError:
            raise HTTPException(422, tr("启用真太阳时需要经度", "True solar time needs a longitude")) from None
    params = ChartParams(time=datetime.fromisoformat(body.time), longitude=lon, tz=s.tz,
                         true_solar=s.trueSolar, day_start=s.dayStart, year_by=s.yearBy)
    params.check()
    return community.create(user, body.question, body.time, s.model_dump())


@app.get("/api/community/posts/{post_id}", dependencies=[need_tab("community")])
def community_post(post_id: PostId, user: UserEmail) -> dict:
    return community.get(user, post_id)


@app.delete("/api/community/posts/{post_id}", dependencies=[need_tab("community")])
def community_delete(post_id: PostId, user: UserEmail) -> dict:
    community.delete_post(user, post_id)
    return {"ok": True}


@app.post("/api/community/posts/{post_id}/answers", dependencies=[need_tab("community")])
def community_answer(post_id: PostId, body: NewAnswer, user: UserEmail) -> dict:
    return community.answer(user, post_id, body.text)


@app.delete("/api/community/posts/{post_id}/answers/{answer_id}", dependencies=[need_tab("community")])
def community_delete_answer(post_id: PostId, answer_id: AnswerId, user: UserEmail) -> dict:
    return community.delete_answer(user, post_id, answer_id)


@app.put("/api/community/posts/{post_id}/answers/{answer_id}/stars", dependencies=[need_tab("community")])
def community_rate(post_id: PostId, answer_id: AnswerId, body: Rating, user: UserEmail) -> dict:
    return community.rate(user, post_id, answer_id, body.stars)


@app.post("/api/community/posts/{post_id}/close", dependencies=[need_tab("community")])
def community_close(post_id: PostId, user: UserEmail) -> dict:
    """结帖：评分最高的预测得奖励点。"""
    return community.close(user, post_id)


CouponId = Annotated[str, Path(pattern=r"^[0-9a-f]{8}$")]


@app.post("/api/admin/accounts/{email}/coupons/{coupon_id}/use", dependencies=[Depends(require_admin)])
def admin_use_coupon(email: Email, coupon_id: CouponId) -> dict:
    """给用户升级高级版时，把他的折扣券标为已用。"""
    community.use_coupon(email.lower(), coupon_id)
    return {"ok": True}

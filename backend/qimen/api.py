import logging
from datetime import datetime
from typing import Annotated, Literal
from zoneinfo import available_timezones

from fastapi import Cookie, Depends, FastAPI, HTTPException, Path, Query, Response
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import HTMLResponse, RedirectResponse, StreamingResponse
from pydantic import BaseModel, Field, StringConstraints

from . import accounts, auth
from .analysis import build_prompt, make_backend, stream_analysis
from . import chuxing, remedies, storage, yangpan
from .facts import describe
from .screen import reject_reason
from .yinpan import Chart, YearBy, compute, moment

# 整站只对登录的授权账号开放：除 /api/auth/* 外，每个接口都要过 auth.require_user
app = FastAPI(title="奇门遁甲排盘 API")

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
            raise HTTPException(422, "time 请使用不带时区的当地时间")
        if not 1900 <= self.time.year <= 2100:
            raise HTTPException(422, "仅支持 1900 至 2100 年")
        if self.tz not in TIMEZONES:
            raise HTTPException(422, "未知时区")
        if self.true_solar and self.longitude is None:
            raise HTTPException(422, "启用真太阳时需要提供 longitude")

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


@app.get("/api/yinpan/remedies", dependencies=[Depends(auth.require_user)])
def yinpan_remedies(params: Annotated[ChartParams, Query()]) -> remedies.RemedyReport:
    chart = params.chart()
    day_date = moment(params.time, **params.place).day_date
    return remedies.build(chart, params.time, day_date, params.chart, zi_day=params.day_start == "23")


class ChuxingParams(ChartParams):
    days: int = Field(3, ge=1, le=7, description="从起局时间所在日起列出几天的十二时辰")
    gate: chuxing.GateName = Field("开", description="用哪个门出行：开、休、生、景、伤、杜、死、惊")


@app.get("/api/chuxing", dependencies=[Depends(auth.require_user)])
def chuxing_plan(params: Annotated[ChuxingParams, Query()]) -> chuxing.Plan:
    """奇门出行诀：当前时辰该门的吉方、吉格、评分，以及之后几天每个时辰的结果。"""
    params.check()
    return chuxing.plan(params.time, params.place, params.days, params.gate)


@app.get("/api/yangpan", dependencies=[Depends(auth.require_user)])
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
def sign_in(body: SignIn, response: Response) -> dict:
    """用第三方 ID token 换本站会话 cookie。同步函数，取公钥的网络请求在线程池里跑。"""
    user = auth.verify_id_token(body.provider, body.id_token)
    accounts.ensure(user.email)
    auth.issue_session(response, user)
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
        raise HTTPException(401, "请先登录")
    return {"code": auth.issue_app_code(user, body.challenge)}


APP_LOGIN_FAILED = """<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>登录失败</title>
<body style="font:16px/1.6 system-ui;padding:24px"><h1 style="font-size:20px">登录没有完成</h1>
<p>{reason}</p><p><a href="/">返回首页重新登录</a></p></body></html>"""


@app.get("/api/auth/app-exchange", response_model=None)
def app_exchange(
    code: Annotated[str, Query(max_length=4096)], verifier: Annotated[str, Query(max_length=128)]
) -> Response:
    """iPhone App 登录第 3 步：App 在自己的网页视图里打开此地址，核对后发会话 cookie 并回到首页。"""
    try:
        user = auth.redeem_app_code(code, verifier)
    except HTTPException as e:
        return HTMLResponse(APP_LOGIN_FAILED.format(reason=e.detail), status_code=e.status_code)
    response = RedirectResponse("/", status_code=303)
    auth.issue_session(response, user)
    log.info("signed in %s via %s (iPhone app)", user.email, user.provider)
    return response


@app.post("/api/auth/logout")
def logout(response: Response) -> dict:
    auth.clear_session(response)
    return {"ok": True}


@app.post("/api/yinpan/analysis")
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
            503, "AI 分析尚未启用：服务器没有设置 ANTHROPIC_FOUNDRY_API_KEY 或 ANTHROPIC_API_KEY"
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


@app.get("/api/records")
def list_records(user: UserEmail) -> dict:
    return {"records": storage.list_records(user)}


@app.get("/api/records/{record_id}")
def load_record(record_id: RecordId, user: UserEmail) -> dict:
    return storage.load(user, record_id)


@app.get("/api/records/{record_id}/html", response_class=HTMLResponse)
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
        raise HTTPException(403, "只有管理员可以进入")
    return user


Email = Annotated[str, Path(pattern=r"^[^@\s/]+@[^@\s/]+\.[^@\s/]+$", max_length=254)]


class AccountUpdate(BaseModel):
    plan: accounts.PlanId
    note: Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)] | None = None


@app.get("/api/admin/accounts", dependencies=[Depends(require_admin)])
def admin_accounts() -> dict:
    storage.container()  # 存储没配置时直接 503
    return {"accounts": accounts.list_accounts(), "plans": accounts.PLANS}


@app.put("/api/admin/accounts/{email}", dependencies=[Depends(require_admin)])
def admin_set_plan(email: Email, body: AccountUpdate) -> dict:
    """设置订阅；账户不存在就新建，也就是把这个邮箱加进登录名单。"""
    accounts.set_plan(email.lower(), body.plan, body.note)
    return {"ok": True}


@app.delete("/api/admin/accounts/{email}", dependencies=[Depends(require_admin)])
def admin_remove(email: Email) -> dict:
    """删除账户：不在 ALLOWED_EMAILS 里的就不能再登录；历史记录保留。"""
    accounts.remove(email.lower())
    return {"ok": True}

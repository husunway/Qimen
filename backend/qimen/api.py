import logging
from datetime import datetime
from typing import Annotated, Literal
from zoneinfo import available_timezones

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field, StringConstraints

from . import auth
from .analysis import build_prompt, make_backend, stream_analysis
from .facts import describe
from .yinpan import Chart, YearBy, compute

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

    def chart(self) -> Chart:
        if self.time.tzinfo is not None:
            raise HTTPException(422, "time 请使用不带时区的当地时间")
        if not 1900 <= self.time.year <= 2100:
            raise HTTPException(422, "仅支持 1900 至 2100 年")
        if self.tz not in TIMEZONES:
            raise HTTPException(422, "未知时区")
        if self.true_solar and self.longitude is None:
            raise HTTPException(422, "启用真太阳时需要提供 longitude")
        return compute(
            self.time,
            longitude=self.longitude if self.true_solar else None,
            tz=self.tz,
            day_start=23 if self.day_start == "23" else 0,
            year_by=self.year_by,
        )


BirthYear = Annotated[int, Field(ge=1900, le=2100)]


class AnalysisRequest(BaseModel):
    chart: ChartParams
    question: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=1000)]
    gender: Literal["男", "女"] | None = None
    birth_year: BirthYear | None = None
    other_birth_year: BirthYear | None = None


@app.get("/api/yinpan")
def yinpan(params: Annotated[ChartParams, Query()]) -> Chart:
    return params.chart()


log = logging.getLogger(__name__)


@app.get("/api/auth/config")
def auth_config() -> dict:
    """前端据此显示 Google 登录按钮；Client ID 本来就是公开的。"""
    return {"google_client_id": auth.client_id() or None}


@app.post("/api/yinpan/analysis")
async def analysis(
    request: AnalysisRequest,
    user: Annotated[str | None, Depends(auth.require_user)],
) -> StreamingResponse:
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
    return StreamingResponse(
        stream_analysis(backend, prompt),
        media_type="application/x-ndjson",
        # no-transform 防止中间代理压缩缓冲，保证逐字到达
        headers={"Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no"},
    )

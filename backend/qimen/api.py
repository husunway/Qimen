from datetime import datetime
from typing import Annotated, Literal
from zoneinfo import available_timezones

from fastapi import FastAPI, HTTPException, Query

from .yinpan import Chart, YearBy, compute

app = FastAPI(title="奇门遁甲排盘 API")

TIMEZONES = available_timezones()


@app.get("/api/yinpan")
def yinpan(
    time: Annotated[datetime, Query(description="当地钟表时间，不带时区，如 2025-02-08T09:09")],
    longitude: Annotated[
        float | None,
        Query(ge=-180, le=180, allow_inf_nan=False, description="经度，东经为正；启用真太阳时必填"),
    ] = None,
    tz: Annotated[str, Query(description="time 所在的 IANA 时区")] = "Asia/Shanghai",
    true_solar: Annotated[bool, Query(description="按真太阳时排盘")] = True,
    day_start: Annotated[Literal["23", "0"], Query(description="换日时刻")] = "23",
    year_by: Annotated[YearBy, Query(description="定局用的年支以何时换年")] = "lichun",
) -> Chart:
    if time.tzinfo is not None:
        raise HTTPException(422, "time 请使用不带时区的当地时间")
    if not 1900 <= time.year <= 2100:
        raise HTTPException(422, "仅支持 1900 至 2100 年")
    if tz not in TIMEZONES:
        raise HTTPException(422, "未知时区")
    if true_solar and longitude is None:
        raise HTTPException(422, "启用真太阳时需要提供 longitude")
    return compute(
        time,
        longitude=longitude if true_solar else None,
        tz=tz,
        day_start=23 if day_start == "23" else 0,
        year_by=year_by,
    )

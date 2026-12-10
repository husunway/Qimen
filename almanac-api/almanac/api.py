"""
万年历 Web API：给多个前端（浏览器或服务器端）共用。

环境变量
  ALMANAC_API_KEYS         逗号分隔的密钥；设置后每个 /v1 请求都要带 X-API-Key（或 Authorization: Bearer）。
                           只给服务器端调用方用，密钥不能放进浏览器代码。不设置则公开。
  ALMANAC_ALLOWED_ORIGINS  逗号分隔的浏览器来源，例如 https://a.vercel.app,https://b.example.com；
                           "*" 允许任何来源。不设置则不发 CORS 头（只能服务器端调用）。
  ALMANAC_TIMEZONE         “今天”按哪个时区算，默认 Asia/Shanghai。
"""
from __future__ import annotations

import hmac
import os
from datetime import date, datetime
from zoneinfo import ZoneInfo

from fastapi import Depends, FastAPI, HTTPException, Query, Request, Response
from fastapi.middleware.cors import CORSMiddleware

from . import core

API_VERSION = "1.0.0"

# 同一天的数据永远不变：浏览器缓存一天，Vercel CDN 缓存一年
LONG_CACHE = "public, max-age=86400, s-maxage=31536000, immutable"
# 依赖“今天”的结果只缓存一小时
SHORT_CACHE = "public, max-age=600, s-maxage=3600"


def _csv(name: str) -> list[str]:
    return [x.strip() for x in os.environ.get(name, "").split(",") if x.strip()]


def _today() -> date:
    return datetime.now(ZoneInfo(os.environ.get("ALMANAC_TIMEZONE", "Asia/Shanghai"))).date()


def require_key(request: Request) -> None:
    keys = _csv("ALMANAC_API_KEYS")
    if not keys:
        return
    got = request.headers.get("x-api-key", "")
    auth = request.headers.get("authorization", "")
    if not got and auth.lower().startswith("bearer "):
        got = auth[7:].strip()
    if not any(hmac.compare_digest(got.encode(), k.encode()) for k in keys):
        raise HTTPException(401, "Missing or invalid API key")


def _check_year(d: date) -> None:
    if not core.MIN_YEAR <= d.year <= core.MAX_YEAR:
        raise HTTPException(400, f"Year must be between {core.MIN_YEAR} and {core.MAX_YEAR}")


app = FastAPI(
    title="Lunar Almanac API",
    version=API_VERSION,
    description="农历万年历：黄道黑道、建除、二十八宿、宜忌、冲煞、吉神凶煞、方位、十二时辰吉凶、"
    "传统节日、节气、三教圣诞、法定节假日。数据来自 lunar_python。",
)

_origins = _csv("ALMANAC_ALLOWED_ORIGINS")
if _origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=_origins,
        allow_methods=["GET", "OPTIONS"],
        allow_headers=["X-API-Key", "Authorization"],
        max_age=86400,
    )

v1 = Depends(require_key)


@app.get("/health", tags=["meta"])
def health() -> dict:
    return {"ok": True, "version": API_VERSION}


@app.get("/v1/today", tags=["almanac"], dependencies=[v1])
def today(response: Response) -> dict:
    """今天（按 ALMANAC_TIMEZONE）的黄历详情"""
    response.headers["Cache-Control"] = SHORT_CACHE
    return core.day_detail(_today())


@app.get("/v1/day/{day}", tags=["almanac"], dependencies=[v1])
def day(day: date, response: Response) -> dict:
    """某一天的黄历详情，日期格式 YYYY-MM-DD"""
    _check_year(day)
    response.headers["Cache-Control"] = LONG_CACHE
    return core.day_detail(day)


@app.get("/v1/month/{year}/{month}", tags=["almanac"], dependencies=[v1])
def month(
    response: Response,
    year: int,
    month: int,
    today: date | None = Query(None, description="标记哪一天是“今天”；不传则按服务器时区"),
) -> dict:
    """某月的日历格子（周一起排，含前后月份补齐的日子）"""
    if not 1 <= month <= 12:
        raise HTTPException(400, "Month must be 1-12")
    if not core.MIN_YEAR <= year <= core.MAX_YEAR:
        raise HTTPException(400, f"Year must be between {core.MIN_YEAR} and {core.MAX_YEAR}")
    response.headers["Cache-Control"] = LONG_CACHE if today else SHORT_CACHE
    return {"year": year, "month": month, "cells": core.month_cells(year, month, today or _today())}


@app.get("/v1/good-days", tags=["almanac"], dependencies=[v1])
def good_days(
    response: Response,
    activity: str = Query(..., description="宜忌事项，例如 嫁娶、开市、出行；见 /v1/activities"),
    start: date | None = Query(None, alias="from", description="起始日，默认今天"),
    days: int = Query(60, ge=1, le=366),
    huangdao: bool = Query(False, description="只要黄道日"),
) -> dict:
    """择日：从某天起若干天内宜某事且不忌它的日子"""
    begin = start or _today()
    _check_year(begin)
    response.headers["Cache-Control"] = LONG_CACHE if start else SHORT_CACHE
    return {
        "activity": activity,
        "from": begin.isoformat(),
        "days": days,
        "huangdao": huangdao,
        "results": core.find_days(activity, begin, days, huangdao),
    }


@app.get("/v1/activities", tags=["reference"], dependencies=[v1])
def activities(response: Response) -> dict:
    """择日常用事项，附英文意思"""
    response.headers["Cache-Control"] = LONG_CACHE
    return {"activities": [{"name": a, "en": core.YIJI_EN.get(a)} for a in core.ACTIVITIES]}


@app.get("/v1/glossary", tags=["reference"], dependencies=[v1])
def glossary(response: Response) -> dict:
    """宜忌用语的英文意思"""
    response.headers["Cache-Control"] = LONG_CACHE
    return {"yiji": core.YIJI_EN}

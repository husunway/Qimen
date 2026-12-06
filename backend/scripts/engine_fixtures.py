"""生成前端离线排盘（frontend/lib/engine.ts）的核对样本。

    .venv/Scripts/python scripts/engine_fixtures.py ../frontend/tests/engine-fixtures.json

随机抽取 1900–2100 年的时间、时区、经度和各项设置，外加夏令时切换、子时换日、节气交接前后等边界，
写出每个输入及后端排出的结果；前端用 node tests/engine.test.ts 逐字段比对。
"""

import json
import random
import sys
from datetime import datetime, timedelta

from pydantic import TypeAdapter

from qimen import chuxing, yangpan, yinpan

ZONES = [
    "Asia/Shanghai", "Asia/Hong_Kong", "Asia/Taipei", "Asia/Tokyo", "Asia/Singapore",
    "America/New_York", "America/Los_Angeles", "Europe/London", "Europe/Berlin", "Australia/Sydney",
]
LONGITUDE = {
    "Asia/Shanghai": 116.4, "Asia/Hong_Kong": 114.2, "Asia/Taipei": 121.5, "Asia/Tokyo": 139.7,
    "Asia/Singapore": 103.8, "America/New_York": -74.0, "America/Los_Angeles": -118.2,
    "Europe/London": -0.1, "Europe/Berlin": 13.4, "Australia/Sydney": 151.2,
}

# 夏令时切换、子时、跨年等边界
EDGES = [
    ("2024-03-10T02:30", "America/New_York"), ("2024-11-03T01:30", "America/New_York"),
    ("2024-03-31T01:30", "Europe/London"), ("2024-10-27T01:30", "Europe/London"),
    ("1988-04-10T02:30", "Asia/Shanghai"), ("1988-09-11T01:30", "Asia/Shanghai"),
    ("2025-01-28T23:30", "Asia/Shanghai"), ("2024-12-21T17:20", "Asia/Shanghai"),
    ("2025-02-03T22:10", "Asia/Shanghai"), ("2000-01-01T00:00", "Asia/Shanghai"),
    ("1900-01-31T12:00", "Asia/Shanghai"), ("2100-12-31T23:59", "Asia/Shanghai"),
]


def dump(value) -> object:
    return TypeAdapter(type(value)).dump_python(value, mode="json")


def case(rng: random.Random, time: datetime | None = None, tz: str | None = None) -> dict:
    tz = tz or rng.choice(ZONES)
    if time is None:
        time = datetime(1901, 1, 1) + timedelta(minutes=rng.randrange(199 * 366 * 24 * 60))
    use_solar = rng.random() < 0.7
    longitude = round(LONGITUDE[tz] + rng.uniform(-3, 3), 2) if use_solar else None
    return {
        "time": time.isoformat(timespec="minutes"),
        "place": {"longitude": longitude, "tz": tz, "day_start": rng.choice([23, 0])},
        "year_by": rng.choice(["lichun", "lunar"]),
        "method": rng.choice(["chaibu", "zhirun"]),
        "gate": rng.choice(list(chuxing.GATES)),
    }


def main(path: str, count: int = 400) -> None:
    rng = random.Random(20261205)
    cases = [case(rng, datetime.fromisoformat(t), tz) for t, tz in EDGES]
    cases += [case(rng) for _ in range(count)]
    out = []
    for i, c in enumerate(cases):
        t = datetime.fromisoformat(c["time"])
        p = c["place"]
        row = dict(c)
        row["yin"] = dump(yinpan.compute(t, year_by=c["year_by"], **p))
        row["yang"] = dump(yangpan.compute(t, method=c["method"], **p))
        if i % 20 == 0:  # 出行诀每个要排 13 盘，抽一部分
            row["chuxing"] = dump(chuxing.plan(t, p, 1, c["gate"]))
        out.append(row)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False)
    print(f"{len(out)} cases -> {path}")


if __name__ == "__main__":
    main(*sys.argv[1:2])

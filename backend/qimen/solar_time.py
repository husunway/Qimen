"""真太阳时：平太阳时（由经度决定）加均时差。"""

from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from math import cos, degrees, radians, sin, tan

J2000 = datetime(2000, 1, 1, 12, tzinfo=timezone.utc)


@dataclass(frozen=True)
class SolarTime:
    time: datetime  # 当地真太阳时，不带时区
    longitude_minutes: float  # 平太阳时减钟表时间（含夏令时）
    equation_minutes: float  # 均时差


def equation_of_time(instant: datetime) -> float:
    """均时差（分钟），真太阳时减平太阳时。Meeus《天文算法》低精度公式，误差在数秒内。"""
    t = (instant - J2000) / timedelta(days=36525)
    mean_longitude = radians((280.46646 + 36000.76983 * t) % 360)
    anomaly = radians(357.52911 + 35999.05029 * t)
    eccentricity = 0.016708634 - 0.000042037 * t
    y = tan(radians(23.4392911 - 0.0130042 * t) / 2) ** 2
    return 4 * degrees(
        y * sin(2 * mean_longitude)
        - 2 * eccentricity * sin(anomaly)
        + 4 * eccentricity * y * sin(anomaly) * cos(2 * mean_longitude)
        - y * y / 2 * sin(4 * mean_longitude)
        - 5 / 4 * eccentricity**2 * sin(2 * anomaly)
    )


def true_solar_time(instant: datetime, longitude: float) -> SolarTime:
    """instant 须带时区；longitude 东经为正。"""
    utc = instant.astimezone(timezone.utc)
    equation = equation_of_time(utc)
    solar = utc + timedelta(minutes=longitude * 4 + equation)
    return SolarTime(
        time=solar.replace(tzinfo=None, microsecond=0),
        longitude_minutes=longitude * 4 - instant.utcoffset() / timedelta(minutes=1),
        equation_minutes=equation,
    )

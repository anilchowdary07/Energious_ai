"""
fetch_training_data.py
======================
Downloads 2 years of hourly weather from Open-Meteo archive and derives
realistic grid-scale energy generation + demand values.

Usage:
    python backend/data/fetch_training_data.py

Output:
    backend/data/training_data.csv   (columns below)

Columns:
    timestamp, hour, weekday, month,
    solar_radiation, temperature, wind_speed, cloud_cover,
    solar_kwh, wind_kwh, total_gen_kwh,
    demand_kwh,
    prev_1h_gen, prev_24h_avg_gen, prev_7d_avg_gen
"""
import csv
import logging
import math
import os
import sys

import numpy as np

# Allow running from repo root
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from services.weather_service import WeatherService

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger(__name__)

OUTPUT_PATH = os.path.join(os.path.dirname(__file__), "training_data.csv")

# ── Physics constants ─────────────────────────────────────────────────────────
SOLAR_PEAK_KW = 9.0      # kWp solar array (9 kW at 1000 W/m² STC)
SOLAR_SYSTEM_LOSS = 0.85  # cables, inverter, soiling

TURBINE_RADIUS_M = 5.0   # 10 m diameter small wind turbine
TURBINE_CP = 0.40         # coefficient of performance (Betz ≈ 0.593 max)
AIR_DENSITY = 1.225       # kg/m³
TURBINE_CUT_IN = 3.0      # m/s
TURBINE_RATED_SPEED = 12.0  # m/s
TURBINE_RATED_KW = 10.0  # kW (rated power cap)
TURBINE_CUT_OUT = 25.0   # m/s

BLADE_AREA = math.pi * TURBINE_RADIUS_M ** 2  # ≈ 78.5 m²

# Community microgrid: ~50 households
DEMAND_BASE_KWH = 38.0    # night-time baseline (kWh/h)
DEMAND_MORNING_PEAK = 15.0
DEMAND_EVENING_PEAK = 22.0
DEMAND_TEMP_COOLING = 0.6   # extra kWh per °C above 22°C (cooling load)
DEMAND_TEMP_HEATING = 0.4   # extra kWh per °C below 8°C (heating load)


def derive_solar_kwh(radiation_wm2: float, cloud_cover_pct: float) -> float:
    """Convert irradiance → energy kWh (1-hour timestep = kWh)."""
    cloud_factor = 1.0 - 0.15 * (cloud_cover_pct / 100.0)
    return max(0.0, (radiation_wm2 / 1000.0) * SOLAR_PEAK_KW * SOLAR_SYSTEM_LOSS * cloud_factor)


def derive_wind_kwh(wind_speed_ms: float) -> float:
    """Convert wind speed → energy kWh using turbine power curve."""
    if wind_speed_ms < TURBINE_CUT_IN or wind_speed_ms >= TURBINE_CUT_OUT:
        return 0.0
    raw_kw = 0.5 * AIR_DENSITY * BLADE_AREA * TURBINE_CP * (wind_speed_ms ** 3) / 1000.0
    return min(raw_kw, TURBINE_RATED_KW)


def derive_demand_kwh(
    hour: int,
    weekday: int,
    temperature: float,
    rng: np.random.Generator,
) -> float:
    """
    Derive realistic demand from time-of-day, weekday, and temperature.
    Dual-peaked shape: morning ~09:00, evening ~19:00.
    """
    morning = math.exp(-((hour - 9) ** 2) / 8) * DEMAND_MORNING_PEAK
    evening = math.exp(-((hour - 19) ** 2) / 6) * DEMAND_EVENING_PEAK
    base = DEMAND_BASE_KWH + morning + evening

    # Weekday/weekend
    weekday_factor = 1.0 if weekday < 5 else 0.87

    # Temperature load
    temp_load = 0.0
    if temperature > 22:
        temp_load = DEMAND_TEMP_COOLING * (temperature - 22)
    elif temperature < 8:
        temp_load = DEMAND_TEMP_HEATING * (8 - temperature)

    noise = float(rng.normal(0, 1.5))
    return max(18.0, (base + temp_load) * weekday_factor + noise)


def fetch_and_build(start_date: str = "2024-01-01", end_date: str = "2025-12-31") -> str:
    logger.info(f"Fetching Open-Meteo archive: {start_date} → {end_date}")
    ws = WeatherService()
    raw = ws.get_historical_weather(start_date, end_date)
    logger.info(f"Received {len(raw)} hourly records from Open-Meteo.")

    rows = []
    gen_history: list[float] = []

    rng = np.random.default_rng(seed=42)

    for i, rec in enumerate(raw):
        ts = rec["timestamp"]
        # parse hour / weekday / month from timestamp
        try:
            from datetime import datetime
            dt = datetime.fromisoformat(ts.replace("Z", "+00:00"))
            hour = dt.hour
            weekday = dt.weekday()
            month = dt.month
        except Exception:
            hour = i % 24
            weekday = (i // 24) % 7
            month = 1

        solar_rad = rec["solar_radiation"]
        temperature = rec["temperature"]
        wind_speed = rec["wind_speed"]
        cloud_cover = rec["cloud_cover"]

        solar_kwh = derive_solar_kwh(solar_rad, cloud_cover)
        wind_kwh = derive_wind_kwh(wind_speed)
        total_gen = solar_kwh + wind_kwh

        demand_kwh = derive_demand_kwh(hour, weekday, temperature, rng)

        gen_history.append(total_gen)
        prev_1h = gen_history[-2] if len(gen_history) >= 2 else total_gen
        prev_24h_avg = float(np.mean(gen_history[-24:])) if len(gen_history) >= 24 else total_gen
        prev_7d_avg = float(np.mean(gen_history[-168:])) if len(gen_history) >= 168 else total_gen

        rows.append({
            "timestamp": ts,
            "hour": hour,
            "weekday": weekday,
            "month": month,
            "solar_radiation": round(solar_rad, 2),
            "temperature": round(temperature, 2),
            "wind_speed": round(wind_speed, 2),
            "cloud_cover": round(cloud_cover, 2),
            "solar_kwh": round(solar_kwh, 4),
            "wind_kwh": round(wind_kwh, 4),
            "total_gen_kwh": round(total_gen, 4),
            "demand_kwh": round(demand_kwh, 4),
            "prev_1h_gen": round(prev_1h, 4),
            "prev_24h_avg_gen": round(prev_24h_avg, 4),
            "prev_7d_avg_gen": round(prev_7d_avg, 4),
        })

    os.makedirs(os.path.dirname(OUTPUT_PATH), exist_ok=True)
    with open(OUTPUT_PATH, "w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        writer.writeheader()
        writer.writerows(rows)

    logger.info(f"Training data saved → {OUTPUT_PATH}  ({len(rows)} rows)")
    return OUTPUT_PATH


if __name__ == "__main__":
    fetch_and_build()

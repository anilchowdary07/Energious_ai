"""
Optimization API routes.
GET /api/optimize          — OR-Tools renewable energy allocation
GET /api/optimize/schedule — 24-hour multi-period battery dispatch schedule
                             with appliance-level recommendations
"""
import math
from datetime import datetime, timezone

import numpy as np
from fastapi import APIRouter

from services.optimizer_service import EnergyOptimizer
from models.lstm_model import LSTMForecastModel
from models.prophet_model import ProphetDemandModel
from services.weather_service import get_weather_service

router = APIRouter()

_optimizer = EnergyOptimizer()
_lstm_sched = LSTMForecastModel()
_prophet_sched = ProphetDemandModel()

# ── Appliance catalogue (name, icon, power_kw, min_surplus_kw needed) ─────────
APPLIANCES = [
    {"name": "EV Charging",       "icon": "car",       "power_kw": 7.4,  "min_surplus": 5.0,  "color": "#3b82f6"},
    {"name": "Air Conditioner",   "icon": "wind",      "power_kw": 2.5,  "min_surplus": 1.5,  "color": "#06b6d4"},
    {"name": "Washing Machine",   "icon": "shirt",     "power_kw": 2.0,  "min_surplus": 1.0,  "color": "#8b5cf6"},
    {"name": "Water Heater",      "icon": "flame",     "power_kw": 3.0,  "min_surplus": 2.0,  "color": "#f97316"},
    {"name": "Dishwasher",        "icon": "droplets",  "power_kw": 1.5,  "min_surplus": 0.8,  "color": "#10b981"},
    {"name": "Microwave",         "icon": "zap",       "power_kw": 1.2,  "min_surplus": 0.5,  "color": "#eab308"},
    {"name": "Pool Pump",         "icon": "waves",     "power_kw": 1.5,  "min_surplus": 1.0,  "color": "#0ea5e9"},
]

# Battery parameters
BATTERY_CAPACITY_KWH = 50.0
BATTERY_MIN_SOC_KWH  = 10.0   # 20 % minimum
BATTERY_MAX_SOC_KWH  = 47.5   # 95 % maximum
BATTERY_MAX_RATE_KW  = 10.0   # max charge / discharge per hour
BATTERY_EFFICIENCY   = 0.95   # round-trip charge efficiency


def _recommend_appliances(surplus_kw: float) -> list[dict]:
    """Return list of appliances that can run given the available surplus kW."""
    remaining = surplus_kw
    recs = []
    for app in APPLIANCES:
        if remaining >= app["min_surplus"]:
            recs.append({
                "name":     app["name"],
                "icon":     app["icon"],
                "power_kw": app["power_kw"],
                "color":    app["color"],
            })
            remaining -= app["power_kw"]
            if remaining <= 0:
                break
    return recs


@router.get("/optimize")
async def optimize_energy():
    """
    Run the OR-Tools optimization engine to determine the optimal
    allocation of renewable generation across:
      - Grid direct supply
      - Battery storage
      - Energy marketplace

    Objectives (in priority order):
      1. Maximize renewable energy utilization
      2. Minimize carbon emissions
      3. Balance supply and demand
      4. Minimize curtailment waste
    """
    return _optimizer.run()


@router.get("/optimize/schedule")
async def get_24h_schedule():
    """
    24-hour multi-period battery dispatch schedule.

    Algorithm:
      - Fetches live LSTM renewable forecast + Prophet demand forecast.
      - Simulates battery State-of-Charge (SOC) hour-by-hour using a
        greedy charge-first / discharge-when-needed policy.
      - For each hour with surplus generation, recommends smart-home
        appliances that can absorb the excess cleanly (EV charger,
        A/C, washing machine, microwave, water heater …).
      - Returns per-hour breakdown + summary KPIs.
    """
    # ── 1. Fetch 24-hour forecasts ─────────────────────────────────────────
    try:
        weather = get_weather_service().get_forecast_weather(hours=24)
    except Exception:
        weather = None

    renewable = _lstm_sched.generate_forecast(weather_records=weather)
    demand_raw = _prophet_sched.generate_forecast(weather_records=weather)

    hourly_ren = renewable.get("hourly_forecast", [])
    hourly_dem = demand_raw.get("hourly_demand", []) or demand_raw.get("hourly_forecast", [])

    # ── 2. Build parallel arrays (pad to 24 h if needed) ─────────────────
    now = datetime.now(timezone.utc)

    solar_kwh  = [h.get("solar_kwh",  0.0) for h in hourly_ren[:24]]
    wind_kwh   = [h.get("wind_kwh",   0.0) for h in hourly_ren[:24]]
    demand_kwh = [
        h.get("demand_kwh") or h.get("grid_load_kwh") or 0.0
        for h in hourly_dem[:24]
    ]

    # Physics fallbacks if models returned empty arrays
    if not solar_kwh:
        solar_kwh = [round(max(0.0, math.sin(math.pi * (h - 6) / 14)) * 9.2, 2) for h in range(24)]
    if not wind_kwh:
        rng = np.random.default_rng(seed=int(now.strftime("%Y%m%d%H")))
        wind_kwh = [round(4.5 + 1.2 * math.cos(math.pi * h / 12) + float(rng.normal(0, 0.4)), 2)
                    for h in range(24)]
        wind_kwh = [max(0.5, v) for v in wind_kwh]
    if not demand_kwh:
        demand_kwh = [round(
            38.0 + 15 * math.exp(-((h - 9) ** 2) / 8) + 22 * math.exp(-((h - 19) ** 2) / 6), 1
        ) for h in range(24)]

    # Extend to 24 entries
    for arr in (solar_kwh, wind_kwh, demand_kwh):
        while len(arr) < 24:
            arr.append(arr[-1] if arr else 0.0)

    # ── 3. Multi-period greedy dispatch ───────────────────────────────────
    soc = 25.0   # initial SOC kWh (50 %)
    schedule = []

    total_gen_24h  = 0.0
    total_dem_24h  = 0.0
    total_charged  = 0.0
    total_discharged = 0.0
    total_market   = 0.0
    flex_windows   = 0

    for h in range(24):
        gen = round(solar_kwh[h] + wind_kwh[h], 3)
        dem = round(float(demand_kwh[h]), 3)
        surplus = gen - dem

        battery_action = "idle"
        battery_delta  = 0.0
        market_kwh     = 0.0

        if surplus > 0:
            # Charge battery first (limited by rate and remaining capacity)
            charge = min(surplus, BATTERY_MAX_RATE_KW, BATTERY_MAX_SOC_KWH - soc)
            charge = max(0.0, charge)
            effective_charge = charge * BATTERY_EFFICIENCY
            soc = min(BATTERY_MAX_SOC_KWH, soc + effective_charge)
            if charge > 0.01:
                battery_action = "charging"
                battery_delta  = round(charge, 3)
            # Remaining surplus → marketplace
            market_kwh = round(max(0.0, surplus - charge), 3)
        elif surplus < 0:
            # Discharge battery to cover deficit
            deficit = -surplus
            discharge = min(deficit, BATTERY_MAX_RATE_KW, soc - BATTERY_MIN_SOC_KWH)
            discharge = max(0.0, discharge)
            soc = max(BATTERY_MIN_SOC_KWH, soc - discharge)
            if discharge > 0.01:
                battery_action = "discharging"
                battery_delta  = round(discharge, 3)

        soc = round(soc, 2)
        soc_pct = round(soc / BATTERY_CAPACITY_KWH * 100, 1)

        # Appliance recommendations when surplus available after battery
        flex_surplus = round(max(0.0, surplus - battery_delta if battery_action == "charging"
                                 else surplus), 3)
        is_flex = flex_surplus >= 0.5
        appliances = _recommend_appliances(flex_surplus) if is_flex else []
        if is_flex:
            flex_windows += 1

        # Accumulators
        total_gen_24h    += gen
        total_dem_24h    += dem
        if battery_action == "charging":
            total_charged += battery_delta
        elif battery_action == "discharging":
            total_discharged += battery_delta
        total_market += market_kwh

        schedule.append({
            "hour":            h,
            "label":           f"{str(h).zfill(2)}:00",
            "solar_kwh":       round(solar_kwh[h], 3),
            "wind_kwh":        round(wind_kwh[h], 3),
            "total_gen_kwh":   gen,
            "demand_kwh":      dem,
            "surplus_kwh":     round(surplus, 3),
            "battery_action":  battery_action,   # "charging" | "discharging" | "idle"
            "battery_kw":      battery_delta,
            "soc_kwh":         soc,
            "soc_pct":         soc_pct,
            "market_kwh":      market_kwh,
            "flex_surplus_kw": flex_surplus,
            "is_flex_window":  is_flex,
            "recommended_appliances": appliances,
        })

    # ── 4. Summary ────────────────────────────────────────────────────────
    peak_gen_hour = int(np.argmax([s["total_gen_kwh"] for s in schedule]))
    peak_dem_hour = int(np.argmax([s["demand_kwh"]    for s in schedule]))

    return {
        "generated_at":       now.isoformat() + "Z",
        "battery_capacity_kwh": BATTERY_CAPACITY_KWH,
        "initial_soc_kwh":    25.0,
        "initial_soc_pct":    50.0,
        "schedule":           schedule,
        "summary": {
            "total_generation_kwh":     round(total_gen_24h, 2),
            "total_demand_kwh":         round(total_dem_24h, 2),
            "total_charged_kwh":        round(total_charged, 2),
            "total_discharged_kwh":     round(total_discharged, 2),
            "total_marketplace_kwh":    round(total_market, 2),
            "flex_windows_count":       flex_windows,
            "peak_generation_hour":     peak_gen_hour,
            "peak_demand_hour":         peak_dem_hour,
            "self_sufficiency_pct":     round(min(100, (total_gen_24h / max(total_dem_24h, 1)) * 100), 1),
            "carbon_avoided_kg":        round(total_gen_24h * 0.233, 2),
            "revenue_usd":              round(total_market * 0.085, 2),
        },
        "appliance_catalogue": APPLIANCES,
    }

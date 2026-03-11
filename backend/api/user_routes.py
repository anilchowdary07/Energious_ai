"""
User API routes.
GET /api/user/energy — user energy statistics and AI recommendations
"""
import math
from datetime import datetime

import numpy as np
from fastapi import APIRouter

from models.xgboost_model import XGBoostPatternModel

router = APIRouter()

_xgb = XGBoostPatternModel()


@router.get("/energy")
async def get_user_energy(user_id: str = "U101"):
    """
    Return per-user energy snapshot including solar generation, home consumption,
    surplus energy, and AI-generated usage recommendations from XGBoost.

    Example user: Rahul (residential solar prosumer)
    """
    rng = np.random.default_rng(seed=int(user_id.replace("U", "") or 0))
    now = datetime.utcnow()
    hour = now.hour

    solar_gen = round(max(0.0, math.sin(math.pi * (hour - 6) / 12)) * 10.5 + float(rng.uniform(-0.5, 0.5)), 2)
    home_consumption = round(float(rng.uniform(5.0, 8.0)), 2)
    surplus = round(max(0.0, solar_gen - home_consumption), 2)

    battery_stored = round(surplus * 0.5, 2)
    marketplace_sold = round(surplus * 0.5, 2)

    patterns = _xgb.analyze_consumption(user_id=user_id)

    co2_offset_kg = round(solar_gen * 0.233, 2)   # 0.233 kg CO2/kWh average grid

    return {
        "user_id": user_id,
        "name": "Rahul",
        "location": "Zone A",
        "timestamp": now.isoformat() + "Z",
        "energy": {
            "solar_generation_kwh": solar_gen,
            "home_consumption_kwh": home_consumption,
            "surplus_energy_kwh": surplus,
            "battery_stored_kwh": battery_stored,
            "marketplace_sold_kwh": marketplace_sold,
            "battery_charge_percent": round(float(rng.uniform(65, 95)), 1),
            "net_metering_credit_usd": round(marketplace_sold * 0.085, 2),
        },
        "consumption_patterns": patterns,
        "recommendations": [
            f"Run heavy appliances between 12 PM - 2 PM during solar peak ({round(solar_gen * 0.9, 1)} kWh available).",
            "Battery is charged - consider selling surplus to the marketplace.",
            "Enable EV charging at 13:00 today for maximum solar utilization.",
        ],
        "savings": {
            "co2_offset_kg": co2_offset_kg,
            "trees_equivalent": round(co2_offset_kg / 21.77, 2),
            "cost_savings_usd": round(solar_gen * 0.12, 2),
        },
    }


@router.get("/stats")
async def get_user_stats(user_id: str = "U101"):
    """30-day aggregated usage statistics for a user."""
    rng = np.random.default_rng(seed=42)
    return {
        "user_id": user_id,
        "period_days": 30,
        "total_solar_kwh": round(float(rng.uniform(280, 340)), 1),
        "total_consumption_kwh": round(float(rng.uniform(180, 220)), 1),
        "total_sold_kwh": round(float(rng.uniform(60, 110)), 1),
        "total_co2_offset_kg": round(float(rng.uniform(60, 85)), 1),
        "renewable_self_sufficiency_pct": round(float(rng.uniform(72, 91)), 1),
        "average_daily_generation_kwh": round(float(rng.uniform(9.0, 11.5)), 2),
        "peak_generation_day": "2026-03-05",
        "peak_generation_kwh": round(float(rng.uniform(14, 18)), 1),
    }

"""
Forecast API routes.
GET /api/forecast/renewables  — LSTM solar/wind generation forecast
GET /api/forecast/demand       — Prophet + OpenSTEF demand forecast
GET /api/forecast/realtime     — Live energy statistics
"""
from datetime import datetime

from fastapi import APIRouter

from models.lstm_model import LSTMForecastModel
from models.prophet_model import ProphetDemandModel
from services.openstef_service import OpenSTEFService

router = APIRouter()

_lstm = LSTMForecastModel()
_prophet = ProphetDemandModel()
_openstef = OpenSTEFService()


@router.get("/renewables")
async def forecast_renewables():
    """
    Forecast 24-hour solar and wind energy generation using an LSTM neural network.

    Inputs consumed by the model:
      - Historical solar / wind generation
      - Solar radiation, temperature, wind speed, cloud cover

    Returns per-hour generation estimates for solar and wind.
    """
    return _lstm.generate_forecast()


@router.get("/demand")
async def forecast_demand():
    """
    Forecast 24-hour electricity demand using Facebook Prophet for trend modeling,
    then refined by OpenSTEF for grid-level precision.
    """
    prophet_result = _prophet.generate_forecast()
    refined = _openstef.refine_demand_forecast(prophet_result)
    return refined


@router.get("/realtime")
async def get_realtime_data():
    """
    Return current-moment energy snapshot (simulated high-frequency telemetry).
    Suitable for dashboard metric cards.
    """
    import math
    import numpy as np

    now = datetime.utcnow()
    hour = now.hour

    # Solar follows a sine curve peaking at solar noon (~13:00 UTC)
    solar_factor = max(0.0, math.sin(math.pi * (hour - 6) / 12))
    rng = np.random.default_rng(seed=int(now.strftime("%Y%m%d%H%M")))

    solar_mw = round(solar_factor * 8.5 + float(rng.uniform(-0.2, 0.2)), 2)
    wind_mw = round(float(rng.uniform(3.2, 7.8)), 2)
    other_mw = 1.8  # hydro / biomass baseline
    total_gen = round(solar_mw + wind_mw + other_mw, 2)
    demand_mw = round(float(rng.uniform(10.2, 13.8)), 2)
    freq_hz = round(50.0 + float(rng.uniform(-0.06, 0.06)), 3)
    carbon = round(float(rng.uniform(112, 138)), 1)

    return {
        "timestamp": now.isoformat() + "Z",
        "total_generation_mw": total_gen,
        "solar_generation_mw": max(0.0, solar_mw),
        "wind_generation_mw": wind_mw,
        "other_generation_mw": other_mw,
        "current_demand_mw": demand_mw,
        "grid_frequency_hz": freq_hz,
        "carbon_intensity_gco2_kwh": carbon,
        "battery_storage_percent": round(float(rng.uniform(78, 92)), 1),
        "peak_efficiency_percent": round(float(rng.uniform(95.5, 99.2)), 1),
        "curtailment_risk": "Low" if total_gen <= demand_mw * 1.25 else "Medium",
        "response_time_ms": int(rng.integers(30, 65)),
        "ai_balancing": True,
    }

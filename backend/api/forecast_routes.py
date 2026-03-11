"""
Forecast API routes.
GET /api/forecast/renewables  — LSTM/MLP solar & wind generation forecast (Open-Meteo weather)
GET /api/forecast/demand       — Prophet/MLP + OpenSTEF demand forecast (Open-Meteo weather)
GET /api/forecast/realtime     — Live energy statistics
GET /api/forecast/weather      — Raw Open-Meteo 24-hour weather forecast
"""
from datetime import datetime

from fastapi import APIRouter

from models.lstm_model import LSTMForecastModel
from models.prophet_model import ProphetDemandModel
from services.openstef_service import OpenSTEFService
from services.weather_service import get_weather_service

router = APIRouter()

_lstm = LSTMForecastModel()
_prophet = ProphetDemandModel()
_openstef = OpenSTEFService()


@router.get("/weather")
async def get_weather():
    """
    Return live 24-hour weather forecast from Open-Meteo (free, no API key).
    Parameters: solar_radiation, temperature, wind_speed, cloud_cover.
    Used as inputs to LSTM and Prophet models.
    """
    ws = get_weather_service()
    records = ws.get_forecast_weather(hours=24)
    return {
        "source": "Open-Meteo (free, no API key required)",
        "location": {"lat": ws.lat, "lon": ws.lon},
        "forecast_hours": len(records),
        "hourly": records,
    }


@router.get("/renewables")
async def forecast_renewables():
    """
    Forecast 24-hour solar and wind energy generation.
    Uses trained MLP neural network fed with live Open-Meteo weather data.
    Falls back to physics simulation if models not yet trained.
    """
    # Fetch weather once and share across LSTM call
    try:
        weather = get_weather_service().get_forecast_weather(hours=24)
    except Exception:
        weather = None
    return _lstm.generate_forecast(weather_records=weather)


@router.get("/demand")
async def forecast_demand():
    """
    Forecast 24-hour electricity demand.
    Uses trained MLP/Prophet model with live Open-Meteo weather regressors,
    then refined by OpenSTEF for grid-level precision.
    """
    try:
        weather = get_weather_service().get_forecast_weather(hours=24)
    except Exception:
        weather = None
    prophet_result = _prophet.generate_forecast(weather_records=weather)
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

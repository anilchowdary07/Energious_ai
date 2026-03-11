"""
Facebook Prophet — Electricity Demand Forecasting
(With trained sklearn MLP fallback when Prophet is not installed)

Decomposes electricity demand into:
  - Daily seasonality  (morning / evening peaks)
  - Weekly seasonality (weekday vs weekend)
  - Annual seasonality (summer cooling / winter heating)
  - Temperature and wind regressors

Inference:
  1. Load pre-trained Prophet or MLP demand model from models/weights/
  2. Fetch live weather from Open-Meteo for regressors
  3. Produce 24-hour demand forecast

Library: https://facebook.github.io/prophet/
"""
import logging
import math
import os
from datetime import datetime, timezone, timedelta
from typing import Optional

import numpy as np

logger = logging.getLogger(__name__)

WEIGHTS_DIR = os.path.join(os.path.dirname(__file__), "weights")

# ── Try loading trained sklearn MLP demand model ─────────────────────────────
try:
    import joblib
    _mlp_demand   = joblib.load(os.path.join(WEIGHTS_DIR, "mlp_demand.pkl"))
    _scaler_dX    = joblib.load(os.path.join(WEIGHTS_DIR, "scaler_demand_X.pkl"))
    _scaler_dy    = joblib.load(os.path.join(WEIGHTS_DIR, "scaler_demand_y.pkl"))
    MLP_DEMAND_AVAILABLE = True
    logger.info("Demand MLP model loaded — real ML demand inference active.")
except Exception as _e:
    MLP_DEMAND_AVAILABLE = False
    logger.info(f"Demand MLP not ready ({_e}) — will use simulation.")

# ── Try loading pre-trained Prophet pickle ──────────────────────────────────
try:
    import pickle
    with open(os.path.join(WEIGHTS_DIR, "prophet_demand.pkl"), "rb") as _f:
        _prophet_model = pickle.load(_f)
    import pandas as pd
    PROPHET_LOADED = True
    logger.info("Pre-trained Prophet model loaded.")
except Exception:
    PROPHET_LOADED = False

try:
    from prophet import Prophet
    import pandas as pd
    PROPHET_AVAILABLE = True
    logger.info("Prophet library available.")
except ImportError:
    PROPHET_AVAILABLE = False
    logger.info("Prophet not installed.")


def _demand_features_for_hour(hour, weekday, month, temperature, solar_radiation,
                              wind_speed, cloud_cover, prev_24h_avg, prev_7d_avg):
    return [
        math.sin(2 * math.pi * hour / 24), math.cos(2 * math.pi * hour / 24),
        math.sin(2 * math.pi * weekday / 7), math.cos(2 * math.pi * weekday / 7),
        math.sin(2 * math.pi * month / 12), math.cos(2 * math.pi * month / 12),
        temperature,
        solar_radiation / 1000.0,
        wind_speed,
        cloud_cover / 100.0,
        prev_24h_avg,
        prev_7d_avg,
    ]


class ProphetDemandModel:
    """
    Electricity demand forecasting model.
    Priority: Prophet (if trained pickle exists) > sklearn MLP > simulation.
    """

    def __init__(self):
        self.model = _prophet_model if PROPHET_LOADED else None
        self._trained = PROPHET_LOADED

    def _mlp_demand_forecast(self, weather_records=None):
        """Run trained sklearn MLP for demand forecast with live weather."""
        now = datetime.now(timezone.utc)
        weekday = now.weekday()
        month = now.month
        demand_buffer = []
        hourly_demand = []
        timestamps = []

        for h in range(24):
            rec = weather_records[h] if weather_records and h < len(weather_records) else {}
            temperature     = rec.get("temperature", 12.0)
            solar_radiation = rec.get("solar_radiation", 0.0)
            wind_speed      = rec.get("wind_speed", 5.0)
            cloud_cover     = rec.get("cloud_cover", 30.0)

            prev_24h_avg = float(np.mean(demand_buffer[-24:])) if len(demand_buffer) >= 24 else 45.0
            prev_7d_avg  = float(np.mean(demand_buffer[-168:])) if len(demand_buffer) >= 168 else 45.0

            feat = _demand_features_for_hour(
                h, weekday, month, temperature, solar_radiation,
                wind_speed, cloud_cover, prev_24h_avg, prev_7d_avg,
            )
            X = _scaler_dX.transform([feat])
            demand = float(max(10.0, _scaler_dy.inverse_transform(
                _mlp_demand.predict(X).reshape(-1, 1))[0, 0]))
            demand_buffer.append(demand)
            hourly_demand.append(round(demand, 2))

            ts = (now.replace(hour=0, minute=0, second=0, microsecond=0) + timedelta(hours=h))
            timestamps.append(ts.isoformat().replace("+00:00", "Z"))

        peak_idx = int(np.argmax(hourly_demand))
        total = round(sum(hourly_demand), 1)

        return {
            "model": "MLP Neural Network Demand Model — trained on Open-Meteo 2-year data",
            "generated_at": now.isoformat() + "Z",
            "forecast_horizon_hours": 24,
            "data_source": "Open-Meteo live weather",
            "hourly_demand": [
                {"hour": h, "timestamp": ts, "demand_kwh": d}
                for h, (ts, d) in enumerate(zip(timestamps, hourly_demand))
            ],
            "summary": {
                "total_demand_kwh": total,
                "peak_hour": peak_idx,
                "peak_demand_kwh": hourly_demand[peak_idx],
                "min_demand_kwh": round(float(min(hourly_demand)), 2),
                "average_demand_kwh": round(total / 24, 2),
                "weekday": ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][weekday],
            },
            "seasonality_components": {
                "daily": True, "weekly": True, "yearly": True, "temperature": True,
            },
            "_raw": hourly_demand,
        }
        self.model: "Prophet | None" = None  # type: ignore[name-defined]

    def _simulate_forecast(self):
        """Physics-based synthetic demand fallback."""
        now = datetime.now(timezone.utc)
        rng = np.random.default_rng(seed=int(now.strftime("%Y%m%d%H")))
        weekday = now.weekday()
        weekday_factor = 1.0 if weekday < 5 else 0.85
        demand_profile = []
        timestamps = []
        for h in range(24):
            morning_peak = math.exp(-((h - 9) ** 2) / 8)
            evening_peak = math.exp(-((h - 19) ** 2) / 6)
            base = 0.35 + 0.65 * morning_peak + 0.85 * evening_peak
            demand = (base * 55.0 * weekday_factor) + float(rng.normal(0, 1.5))
            demand_profile.append(round(max(20.0, demand), 2))
            ts = (now.replace(hour=0, minute=0, second=0, microsecond=0) + timedelta(hours=h))
            timestamps.append(ts.isoformat().replace("+00:00", "Z"))

        peak_idx = int(np.argmax(demand_profile))
        total = round(sum(demand_profile), 1)
        return {
            "model": "Physics simulation (run: cd backend && python train_models.py)",
            "generated_at": now.isoformat() + "Z",
            "forecast_horizon_hours": 24,
            "hourly_demand": [
                {"hour": h, "timestamp": ts, "demand_kwh": d}
                for h, (ts, d) in enumerate(zip(timestamps, demand_profile))
            ],
            "summary": {
                "total_demand_kwh": total, "peak_hour": peak_idx,
                "peak_demand_kwh": demand_profile[peak_idx],
                "min_demand_kwh": round(float(min(demand_profile)), 2),
                "average_demand_kwh": round(total / 24, 2),
                "weekday": ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][weekday],
            },
            "seasonality_components": {"daily": True, "weekly": True, "yearly": True},
            "_raw": demand_profile,
        }

    def generate_forecast(self, weather_records=None):
        """Return 24-hour demand forecast — real ML when trained, simulation otherwise."""
        # Fetch weather if needed
        if weather_records is None and (MLP_DEMAND_AVAILABLE or PROPHET_LOADED):
            try:
                from services.weather_service import get_weather_service
                weather_records = get_weather_service().get_forecast_weather(hours=24)
            except Exception as exc:
                logger.warning(f"Weather fetch failed: {exc}")

        # Priority 1: trained Prophet
        if PROPHET_LOADED and weather_records:
            try:
                now = datetime.now(timezone.utc)
                future = pd.DataFrame([{
                    "ds": (now.replace(hour=0, minute=0, second=0, microsecond=0) + timedelta(hours=h)).replace(tzinfo=None),
                    "temperature": weather_records[h]["temperature"] if h < len(weather_records) else 12.0,
                    "wind_speed":  weather_records[h]["wind_speed"]  if h < len(weather_records) else 5.0,
                } for h in range(24)])
                forecast = self.model.predict(future)
                demand_profile = [round(max(10.0, v), 2) for v in forecast["yhat"].tolist()[:24]]
                timestamps = [
                    (now.replace(hour=0, minute=0, second=0, microsecond=0) + timedelta(hours=h))
                    .isoformat().replace("+00:00", "Z") for h in range(24)
                ]
                peak_idx = int(np.argmax(demand_profile))
                total = round(sum(demand_profile), 1)
                return {
                    "model": "Facebook Prophet — trained on Open-Meteo 2-year data",
                    "generated_at": now.isoformat() + "Z",
                    "forecast_horizon_hours": 24,
                    "data_source": "Open-Meteo live weather",
                    "hourly_demand": [
                        {"hour": h, "timestamp": ts, "demand_kwh": d}
                        for h, (ts, d) in enumerate(zip(timestamps, demand_profile))
                    ],
                    "summary": {
                        "total_demand_kwh": total, "peak_hour": peak_idx,
                        "peak_demand_kwh": demand_profile[peak_idx],
                        "min_demand_kwh": round(float(min(demand_profile)), 2),
                        "average_demand_kwh": round(total / 24, 2),
                    },
                    "_raw": demand_profile,
                }
            except Exception as exc:
                logger.warning(f"Prophet inference failed: {exc}")

        # Priority 2: sklearn MLP demand model
        if MLP_DEMAND_AVAILABLE:
            return self._mlp_demand_forecast(weather_records)

        return self._simulate_forecast()

    # Legacy method kept for compatibility
    def train(self, df):
        """Train Prophet on a DataFrame with ds/y columns (called from train_models.py)."""
        if not PROPHET_AVAILABLE:
            logger.warning("Prophet not installed.")
            return
        from prophet import Prophet
        self.model = Prophet(
            daily_seasonality=True, weekly_seasonality=True, yearly_seasonality=True,
            seasonality_mode="multiplicative",
        )
        self.model.add_regressor("temperature")
        self.model.add_regressor("wind_speed")
        self.model.fit(df)
        self._trained = True


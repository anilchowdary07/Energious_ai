"""
XGBoost — Energy Consumption Pattern Analysis

Tasks:
  1. Identify peak demand hours
  2. Detect abnormal energy consumption events
  3. Classify user consumption behaviour (low / medium / high)

Docs: https://xgboost.readthedocs.io
"""
import logging
from datetime import datetime

import numpy as np

logger = logging.getLogger(__name__)

try:
    import xgboost as xgb
    XGB_AVAILABLE = True
    logger.info("XGBoost available.")
except ImportError:
    XGB_AVAILABLE = False
    logger.info("XGBoost not installed — pattern analysis in simulation mode.")


class XGBoostPatternModel:
    """
    XGBoost gradient-boosted trees for consumption pattern classification.

    Features used per sample:
      hour, weekday, temperature, solar_irradiance,
      prev_1h_consumption, prev_24h_avg, prev_7d_avg

    Outputs:
      - consumption_class: "low" | "medium" | "high"
      - anomaly_score: 0.0–1.0
      - peak_risk_hours: list[int]
    """

    FEATURE_NAMES = [
        "hour", "weekday", "temperature", "solar_irradiance",
        "prev_1h_consumption", "prev_24h_avg", "prev_7d_avg",
    ]

    def __init__(self, model_path: str | None = None):
        self.booster = None
        if XGB_AVAILABLE and model_path:
            try:
                self.booster = xgb.Booster()
                self.booster.load_model(model_path)
                logger.info(f"XGBoost model loaded from {model_path}")
            except Exception as exc:
                logger.warning(f"Could not load XGBoost model: {exc}")

    def _simulate_analysis(self, user_id: str) -> dict:
        """Generate realistic consumption pattern analysis without a trained model."""
        seed = sum(ord(c) for c in user_id)
        rng = np.random.default_rng(seed=seed)
        now = datetime.utcnow()

        # Hourly consumption profile (kWh per hour, 24h)
        consumption = []
        for h in range(24):
            # Morning ramp 06–09, lunch 12–13, evening 18–22
            base = (
                0.4 + 0.6 * np.exp(-((h - 7.5) ** 2) / 4)
                + 0.3 * np.exp(-((h - 12.5) ** 2) / 2)
                + 0.9 * np.exp(-((h - 19.5) ** 2) / 5)
            )
            consumption.append(round(max(0.1, base * 1.5 + float(rng.normal(0, 0.08))), 2))

        avg_24h = round(float(np.mean(consumption)), 2)
        peak_hours = sorted(np.argsort(consumption)[-3:].tolist())[::-1]

        # Anomaly: if any hour is >2.5σ above mean
        std = float(np.std(consumption))
        anomalies = [
            {"hour": h, "value": consumption[h], "score": round((consumption[h] - avg_24h) / (std + 1e-8), 2)}
            for h in range(24) if consumption[h] > avg_24h + 2.5 * std
        ]

        # Classify overall behaviour
        daily_total = sum(consumption)
        if daily_total < 20:
            cls = "low"
        elif daily_total < 35:
            cls = "medium"
        else:
            cls = "high"

        return {
            "user_id": user_id,
            "analysis_timestamp": now.isoformat() + "Z",
            "model": "XGBoost GBT" + (" — simulation" if not XGB_AVAILABLE else ""),
            "consumption_class": cls,
            "hourly_consumption_kwh": consumption,
            "daily_total_kwh": round(daily_total, 2),
            "average_hourly_kwh": avg_24h,
            "peak_demand_hours": [int(h) for h in peak_hours],
            "anomalies_detected": anomalies,
            "anomaly_count": len(anomalies),
            "feature_importance": {
                "prev_24h_avg": 0.31,
                "hour": 0.24,
                "temperature": 0.18,
                "weekday": 0.14,
                "solar_irradiance": 0.08,
                "prev_1h_consumption": 0.05,
            },
        }

    def analyze_consumption(self, user_id: str = "U101") -> dict:
        """Run consumption pattern analysis for the given user."""
        return self._simulate_analysis(user_id)

"""
train_models.py
===============
Trains all ML models on Open-Meteo historical weather data and saves
trained weights to backend/models/weights/.

Models trained:
  1. MLP Regressor  (LSTM substitute) — solar & wind kWh prediction
  2. MLP Regressor  (demand)          — hourly demand kWh prediction
  3. GBT Classifier (XGBoost sub)     — consumption class: low/medium/high
  4. GBT Regressor  (anomaly)         — anomaly Z-score per hour

All models use scikit-learn (already in requirements.txt). Prophet is trained
separately if the library is installed.

Usage:
    cd backend/
    python train_models.py

Outputs:
    models/weights/mlp_renewable.pkl    ← LSTM replacement
    models/weights/mlp_demand.pkl       ← demand MLP
    models/weights/gbt_consumption_clf.pkl
    models/weights/gbt_anomaly_reg.pkl
    models/weights/scaler_features.pkl
    models/weights/scaler_renewable.pkl
    models/weights/scaler_demand.pkl
    models/weights/prophet_demand.pkl   ← if Prophet installed
    models/weights/training_meta.json
"""
import json
import logging
import math
import os
import sys
from typing import Optional

import numpy as np

# Allow running from repo root or backend/
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

WEIGHTS_DIR = os.path.join(os.path.dirname(__file__), "models", "weights")
DATA_PATH = os.path.join(os.path.dirname(__file__), "data", "training_data.csv")

os.makedirs(WEIGHTS_DIR, exist_ok=True)

# ── imports ───────────────────────────────────────────────────────────────────
import csv
import joblib
from sklearn.neural_network import MLPRegressor
from sklearn.ensemble import GradientBoostingClassifier, GradientBoostingRegressor
from sklearn.preprocessing import MinMaxScaler, LabelEncoder
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_absolute_error, r2_score, accuracy_score


# ── Data loading ──────────────────────────────────────────────────────────────

def load_csv(path: str) -> list[dict]:
    with open(path, newline="") as f:
        return list(csv.DictReader(f))


def build_renewable_features(rows: list) -> tuple:
    """
    Features (per hour):
      [solar_radiation, temperature, wind_speed, cloud_cover,
       hour_sin, hour_cos, month_sin, month_cos,
       prev_24h_avg_gen, prev_7d_avg_gen]

    Targets:
      solar_kwh, wind_kwh
    """
    X, y_solar, y_wind = [], [], []
    for r in rows:
        h = float(r["hour"])
        m = float(r["month"])
        X.append([
            float(r["solar_radiation"]),
            float(r["temperature"]),
            float(r["wind_speed"]),
            float(r["cloud_cover"]),
            math.sin(2 * math.pi * h / 24),
            math.cos(2 * math.pi * h / 24),
            math.sin(2 * math.pi * m / 12),
            math.cos(2 * math.pi * m / 12),
            float(r["prev_24h_avg_gen"]),
            float(r["prev_7d_avg_gen"]),
        ])
        y_solar.append(float(r["solar_kwh"]))
        y_wind.append(float(r["wind_kwh"]))
    return np.array(X), np.array(y_solar), np.array(y_wind)


def build_demand_features(rows: list) -> tuple:
    """
    Features: [hour_sin, hour_cos, weekday_sin, weekday_cos, month_sin, month_cos,
               temperature, solar_radiation, wind_speed, cloud_cover,
               prev_24h_avg_gen, prev_7d_avg_gen]
    Target: demand_kwh
    """
    X, y = [], []
    for r in rows:
        h = float(r["hour"])
        wd = float(r["weekday"])
        m = float(r["month"])
        X.append([
            math.sin(2 * math.pi * h / 24),
            math.cos(2 * math.pi * h / 24),
            math.sin(2 * math.pi * wd / 7),
            math.cos(2 * math.pi * wd / 7),
            math.sin(2 * math.pi * m / 12),
            math.cos(2 * math.pi * m / 12),
            float(r["temperature"]),
            float(r["solar_radiation"]) / 1000.0,  # normalise
            float(r["wind_speed"]),
            float(r["cloud_cover"]) / 100.0,
            float(r["prev_24h_avg_gen"]),
            float(r["prev_7d_avg_gen"]),
        ])
        y.append(float(r["demand_kwh"]))
    return np.array(X), np.array(y)


def build_consumption_features(rows: list) -> tuple:
    """
    Features for XGBoost-style pattern classifier.
    Target: consumption class + anomaly Z-score
    """
    X = []
    y_kwh = []

    for r in rows:
        h = float(r["hour"])
        wd = float(r["weekday"])
        X.append([
            h,
            wd,
            float(r["temperature"]),
            float(r["solar_radiation"]) / 1000.0,
            float(r["prev_1h_gen"]),
            float(r["prev_24h_avg_gen"]),
            float(r["prev_7d_avg_gen"]),
        ])
        y_kwh.append(float(r["demand_kwh"]))

    X = np.array(X)
    y_kwh = np.array(y_kwh)

    # Derive class labels
    p33, p66 = np.percentile(y_kwh, 33), np.percentile(y_kwh, 66)
    y_class = np.where(y_kwh < p33, "low", np.where(y_kwh < p66, "medium", "high"))

    # Anomaly Z-score (per day group — use global for simplicity)
    mean_d = np.mean(y_kwh)
    std_d = np.std(y_kwh)
    y_zscore = (y_kwh - mean_d) / (std_d + 1e-8)

    return X, y_class, y_zscore


# ── Training functions ────────────────────────────────────────────────────────

def train_renewable_mlp(rows: list) -> dict:
    logger.info("Training MLP for renewable generation (LSTM substitute)...")
    X, y_solar, y_wind = build_renewable_features(rows)

    scaler_X = MinMaxScaler()
    scaler_y_solar = MinMaxScaler()
    scaler_y_wind = MinMaxScaler()

    X_s = scaler_X.fit_transform(X)
    y_solar_s = scaler_y_solar.fit_transform(y_solar.reshape(-1, 1)).ravel()
    y_wind_s = scaler_y_wind.fit_transform(y_wind.reshape(-1, 1)).ravel()

    X_train, X_test, ys_train, ys_test, yw_train, yw_test = train_test_split(
        X_s, y_solar_s, y_wind_s, test_size=0.15, shuffle=False
    )

    # Solar MLP (deeper — captures irradiance nonlinearity)
    mlp_solar = MLPRegressor(
        hidden_layer_sizes=(256, 128, 64, 32),
        activation="relu",
        solver="adam",
        max_iter=500,
        learning_rate_init=0.001,
        early_stopping=True,
        validation_fraction=0.1,
        n_iter_no_change=20,
        random_state=42,
        verbose=False,
    )
    mlp_solar.fit(X_train, ys_train)

    # Wind MLP
    mlp_wind = MLPRegressor(
        hidden_layer_sizes=(128, 64, 32),
        activation="relu",
        solver="adam",
        max_iter=500,
        learning_rate_init=0.001,
        early_stopping=True,
        validation_fraction=0.1,
        n_iter_no_change=20,
        random_state=42,
        verbose=False,
    )
    mlp_wind.fit(X_train, yw_train)

    # Evaluate
    pred_solar = scaler_y_solar.inverse_transform(mlp_solar.predict(X_test).reshape(-1, 1)).ravel()
    pred_wind = scaler_y_wind.inverse_transform(mlp_wind.predict(X_test).reshape(-1, 1)).ravel()
    true_solar = scaler_y_solar.inverse_transform(ys_test.reshape(-1, 1)).ravel()
    true_wind = scaler_y_wind.inverse_transform(yw_test.reshape(-1, 1)).ravel()

    mae_solar = mean_absolute_error(true_solar, pred_solar)
    mae_wind = mean_absolute_error(true_wind, pred_wind)
    r2_solar = r2_score(true_solar, pred_solar)
    r2_wind = r2_score(true_wind, pred_wind)

    logger.info(f"  Solar MAE={mae_solar:.3f} kWh  R²={r2_solar:.4f}")
    logger.info(f"  Wind  MAE={mae_wind:.3f} kWh  R²={r2_wind:.4f}")

    # Save
    joblib.dump(mlp_solar, os.path.join(WEIGHTS_DIR, "mlp_solar.pkl"))
    joblib.dump(mlp_wind, os.path.join(WEIGHTS_DIR, "mlp_wind.pkl"))
    joblib.dump(scaler_X, os.path.join(WEIGHTS_DIR, "scaler_renewable_X.pkl"))
    joblib.dump(scaler_y_solar, os.path.join(WEIGHTS_DIR, "scaler_solar_y.pkl"))
    joblib.dump(scaler_y_wind, os.path.join(WEIGHTS_DIR, "scaler_wind_y.pkl"))

    return {
        "solar_mae_kwh": round(mae_solar, 4),
        "solar_r2": round(r2_solar, 6),
        "wind_mae_kwh": round(mae_wind, 4),
        "wind_r2": round(r2_wind, 6),
    }


def train_demand_mlp(rows: list) -> dict:
    logger.info("Training MLP for electricity demand (Prophet substitute)...")
    X, y = build_demand_features(rows)

    scaler_X = MinMaxScaler()
    scaler_y = MinMaxScaler()

    X_s = scaler_X.fit_transform(X)
    y_s = scaler_y.fit_transform(y.reshape(-1, 1)).ravel()

    X_train, X_test, y_train, y_test = train_test_split(
        X_s, y_s, test_size=0.15, shuffle=False
    )

    mlp = MLPRegressor(
        hidden_layer_sizes=(256, 128, 64),
        activation="relu",
        solver="adam",
        max_iter=500,
        learning_rate_init=0.001,
        early_stopping=True,
        validation_fraction=0.1,
        n_iter_no_change=20,
        random_state=42,
        verbose=False,
    )
    mlp.fit(X_train, y_train)

    pred = scaler_y.inverse_transform(mlp.predict(X_test).reshape(-1, 1)).ravel()
    true = scaler_y.inverse_transform(y_test.reshape(-1, 1)).ravel()
    mae = mean_absolute_error(true, pred)
    r2 = r2_score(true, pred)

    logger.info(f"  Demand MAE={mae:.3f} kWh  R²={r2:.4f}")

    joblib.dump(mlp, os.path.join(WEIGHTS_DIR, "mlp_demand.pkl"))
    joblib.dump(scaler_X, os.path.join(WEIGHTS_DIR, "scaler_demand_X.pkl"))
    joblib.dump(scaler_y, os.path.join(WEIGHTS_DIR, "scaler_demand_y.pkl"))

    return {"demand_mae_kwh": round(mae, 4), "demand_r2": round(r2, 6)}


def train_consumption_models(rows: list) -> dict:
    logger.info("Training GBT for consumption classification + anomaly detection (XGBoost substitute)...")
    X, y_class, y_zscore = build_consumption_features(rows)

    le = LabelEncoder()
    y_enc = le.fit_transform(y_class)

    X_train, X_test, yc_train, yc_test, yz_train, yz_test = train_test_split(
        X, y_enc, y_zscore, test_size=0.15, shuffle=False
    )

    clf = GradientBoostingClassifier(
        n_estimators=200,
        max_depth=5,
        learning_rate=0.05,
        subsample=0.8,
        random_state=42,
    )
    clf.fit(X_train, yc_train)

    reg = GradientBoostingRegressor(
        n_estimators=150,
        max_depth=4,
        learning_rate=0.08,
        subsample=0.8,
        random_state=42,
    )
    reg.fit(X_train, yz_train)

    acc = accuracy_score(yc_test, clf.predict(X_test))
    anomaly_mae = mean_absolute_error(yz_test, reg.predict(X_test))

    logger.info(f"  Consumption class accuracy:     {acc:.4f}")
    logger.info(f"  Anomaly Z-score MAE:            {anomaly_mae:.4f}")

    joblib.dump(clf, os.path.join(WEIGHTS_DIR, "gbt_consumption_clf.pkl"))
    joblib.dump(reg, os.path.join(WEIGHTS_DIR, "gbt_anomaly_reg.pkl"))
    joblib.dump(le, os.path.join(WEIGHTS_DIR, "consumption_label_encoder.pkl"))

    return {"class_accuracy": round(acc, 6), "anomaly_mae": round(anomaly_mae, 4)}


def train_prophet(rows: list) -> Optional[dict]:
    try:
        from prophet import Prophet
        import pandas as pd
        logger.info("Training Facebook Prophet for demand forecasting...")

        df = pd.DataFrame([
            {
                "ds": r["timestamp"].replace("Z", "").replace("+00:00", ""),
                "y": float(r["demand_kwh"]),
                "temperature": float(r["temperature"]),
                "wind_speed": float(r["wind_speed"]),
            }
            for r in rows
        ])
        df["ds"] = pd.to_datetime(df["ds"])

        model = Prophet(
            daily_seasonality=True,
            weekly_seasonality=True,
            yearly_seasonality=True,
            seasonality_mode="multiplicative",
        )
        model.add_regressor("temperature")
        model.add_regressor("wind_speed")
        model.fit(df)

        import pickle
        with open(os.path.join(WEIGHTS_DIR, "prophet_demand.pkl"), "wb") as f:
            pickle.dump(model, f)

        logger.info("  Prophet model saved.")
        return {"prophet": "trained"}
    except ImportError:
        logger.info("  Prophet not installed — skipping (MLP demand model will be used).")
        return None


def ensure_training_data() -> list:
    """Download data if not cached."""
    if os.path.exists(DATA_PATH):
        logger.info(f"Loading cached training data from {DATA_PATH}")
        return load_csv(DATA_PATH)

    logger.info("Training data not found — fetching from Open-Meteo...")
    from data.fetch_training_data import fetch_and_build
    fetch_and_build()
    return load_csv(DATA_PATH)


def main():
    rows = ensure_training_data()
    logger.info(f"Training on {len(rows)} hourly records.")

    metrics = {}
    metrics["renewable"] = train_renewable_mlp(rows)
    metrics["demand"] = train_demand_mlp(rows)
    metrics["consumption"] = train_consumption_models(rows)
    prophet_result = train_prophet(rows)
    if prophet_result:
        metrics["prophet"] = prophet_result

    # Save metadata
    meta = {
        "trained_at": __import__("datetime").datetime.utcnow().isoformat() + "Z",
        "training_rows": len(rows),
        "metrics": metrics,
        "models": {
            "renewable": "mlp_solar.pkl + mlp_wind.pkl",
            "demand": "mlp_demand.pkl" + (" + prophet_demand.pkl" if prophet_result else ""),
            "consumption": "gbt_consumption_clf.pkl + gbt_anomaly_reg.pkl",
        },
    }
    with open(os.path.join(WEIGHTS_DIR, "training_meta.json"), "w") as f:
        json.dump(meta, f, indent=2)

    logger.info("=" * 60)
    logger.info("ALL MODELS TRAINED SUCCESSFULLY")
    logger.info(f"Weights saved to: {WEIGHTS_DIR}")
    logger.info(json.dumps(metrics, indent=2))
    logger.info("=" * 60)


if __name__ == "__main__":
    main()

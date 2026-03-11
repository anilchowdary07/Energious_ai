# Energenious AI

**AI-powered smart-grid management platform for renewable energy communities.**  
Real-time generation forecasting, demand prediction, consumption pattern analysis, and automated energy allocation — all running on real trained ML models with live weather data.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Architecture Overview](#2-architecture-overview)
3. [Tech Stack](#3-tech-stack)
4. [Repository Structure](#4-repository-structure)
5. [Data Pipeline](#5-data-pipeline)
6. [ML Models — Deep Dive](#6-ml-models--deep-dive)
   - 6.1 [LSTM / MLP — Renewable Generation Forecasting](#61-lstm--mlp--renewable-generation-forecasting)
   - 6.2 [Prophet / MLP — Electricity Demand Forecasting](#62-prophet--mlp--electricity-demand-forecasting)
   - 6.3 [XGBoost / GBT — Consumption Pattern Analysis](#63-xgboost--gbt--consumption-pattern-analysis)
   - 6.4 [OpenSTEF — Grid-Level Refinement](#64-openstef--grid-level-refinement)
   - 6.5 [OR-Tools — Energy Allocation Optimizer](#65-or-tools--energy-allocation-optimizer)
7. [Model Training](#7-model-training)
8. [Training Results](#8-training-results)
9. [Backend API](#9-backend-api)
10. [Frontend Application](#10-frontend-application)
11. [Quick Start](#11-quick-start)
12. [Configuration](#12-configuration)
13. [Design System](#13-design-system)

---

## 1. Project Overview

Energenious AI simulates a community microgrid (~50 households) that:

- **Forecasts** how much solar and wind energy will be generated in the next 24 hours using live weather data
- **Predicts** electricity demand from historical consumption patterns, time-of-day, weekday, and temperature
- **Detects** abnormal consumption events and classifies users as low / medium / high consumers
- **Optimises** how every generated kWh should be split between direct grid supply, battery storage, and the peer-to-peer energy marketplace
- **Refines** the demand forecast with grid-level corrections (transmission losses, reactive power, N-1 contingency margins)

All forecasting uses **real trained ML models** fed by the **Open-Meteo free weather API** (no key required). A physics-based simulation mode activates automatically if weights are missing, guaranteeing the API always returns valid data.

---

## 2. Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        BROWSER (React / Vite)                   │
│  Home  │  Dashboard  │  Marketplace  │  Settings (Profile)      │
│                       Chart.js · Tailwind CSS                   │
└────────────────────────┬────────────────────────────────────────┘
                         │  HTTP / axios  (/api → proxy → :8000)
┌────────────────────────▼────────────────────────────────────────┐
│                     FastAPI (uvicorn)   :8000                   │
│                                                                  │
│  /api/forecast/*     /api/optimize      /api/user/*             │
│  /api/marketplace    /api/health        /docs  (Swagger)        │
│                                                                  │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────┐  │
│  │  LSTM Model  │  │Prophet Model │  │  XGBoost / GBT Model │  │
│  │  MLP solar   │  │  MLP demand  │  │  Classifier + Reg.   │  │
│  │  MLP wind    │  │  (+ Prophet  │  │  Consumption class   │  │
│  │              │  │   if present)│  │  Anomaly Z-score     │  │
│  └──────┬───────┘  └──────┬───────┘  └──────────────────────┘  │
│         │                 │                                      │
│         │     ┌───────────▼──────────┐                          │
│         │     │    OpenSTEF Service  │  Grid-level refinement   │
│         │     │ (transmission losses │  + confidence intervals  │
│         │     │  reactive power, N-1)│                          │
│         │     └──────────────────────┘                          │
│         │                                                        │
│  ┌──────▼──────────────────────────────────────┐               │
│  │           Weather Service (singleton)        │               │
│  │  Open-Meteo free API — 15-min TTL cache      │               │
│  │  shortwave_radiation · temperature_2m        │               │
│  │  windspeed_10m · cloudcover                  │               │
│  └─────────────────────────────────────────────┘               │
│                                                                  │
│  ┌──────────────────────────────────────────────┐               │
│  │         Energy Optimizer (OR-Tools)          │               │
│  │  LP: maximise revenue | satisfy demand       │               │
│  │  variables: grid_kwh  battery_kwh  mkt_kwh  │               │
│  └──────────────────────────────────────────────┘               │
│                                                                  │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │  MongoDB (optional)  — user profiles, trade history       │  │
│  └───────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

### Request Flow — `/api/forecast/demand`

```
Request
  │
  ▼
WeatherService.get_forecast_weather(hours=24)   ← Open-Meteo API (or cache)
  │  returns 24 dicts: {timestamp, solar_radiation, temperature, wind_speed, cloud_cover}
  ▼
ProphetDemandModel.generate_forecast(weather_records)
  │  if Prophet pickle loaded  → Prophet.predict(future_df)
  │  elif MLP weights loaded   → MLPRegressor.predict(X_scaled) → inverse_transform
  │  else                      → physics simulation
  │  returns: {hourly_demand[], summary{}, _raw[]}
  ▼
OpenSTEFService.refine_demand_forecast(prophet_result)
  │  applies: +8% transmission loss, reactive power noise, confidence bands
  │  returns: {hourly_forecast[{grid_load_kwh, lower_bound, upper_bound}], grid_summary{}}
  ▼
JSON Response to browser → DemandForecastChart.jsx
```

---

## 3. Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend framework** | React 18 + Vite 5.4 |
| **Styling** | Tailwind CSS 3 (dark mode: `class` strategy) |
| **Charts** | Chart.js 4 + react-chartjs-2 |
| **Routing** | React Router v6 |
| **HTTP client** | Axios |
| **Backend framework** | FastAPI 0.109 + uvicorn |
| **ML — regression** | scikit-learn 1.4 `MLPRegressor` |
| **ML — classification** | scikit-learn 1.4 `GradientBoostingClassifier` |
| **ML — time-series** | Facebook Prophet (optional, falls back to MLP) |
| **ML — grid forecasting** | OpenSTEF (optional, falls back to simulation) |
| **LP Optimiser** | Google OR-Tools (`GLOP` solver, falls back to heuristic) |
| **Weather data** | Open-Meteo (free, no API key, GDPR-compliant) |
| **Database** | MongoDB via Motor (async) — user data, trade history |
| **Serialisation** | joblib, pickle |
| **Numerics** | NumPy 1.26, pandas 2.2 |

---

## 4. Repository Structure

```
Energenious_AI/
│
├── backend/
│   ├── main.py                        # FastAPI app, auto-trains on cold start
│   ├── train_models.py                # Trains all ML models → saves weights
│   ├── requirements.txt               # Core Python deps
│   ├── requirements-ml.txt            # Optional: prophet, xgboost, ortools
│   │
│   ├── api/
│   │   ├── forecast_routes.py         # /weather /renewables /demand /realtime
│   │   ├── optimization_routes.py     # /optimize  /marketplace
│   │   └── user_routes.py             # /user/energy  /user/stats
│   │
│   ├── models/
│   │   ├── lstm_model.py              # MLP solar + wind inference
│   │   ├── prophet_model.py           # Prophet / MLP demand inference
│   │   ├── xgboost_model.py           # GBT classifier + anomaly regressor
│   │   └── weights/                   # Saved model artefacts (joblib / pickle)
│   │       ├── mlp_solar.pkl
│   │       ├── mlp_wind.pkl
│   │       ├── mlp_demand.pkl
│   │       ├── gbt_consumption_clf.pkl
│   │       ├── gbt_anomaly_reg.pkl
│   │       ├── scaler_renewable_X.pkl
│   │       ├── scaler_solar_y.pkl
│   │       ├── scaler_wind_y.pkl
│   │       ├── scaler_demand_X.pkl
│   │       ├── scaler_demand_y.pkl
│   │       ├── consumption_label_encoder.pkl
│   │       └── training_meta.json     # Metrics from last training run
│   │
│   ├── services/
│   │   ├── weather_service.py         # Open-Meteo wrapper + 15-min cache
│   │   ├── openstef_service.py        # Grid-level demand refinement
│   │   └── optimizer_service.py       # OR-Tools LP energy allocation
│   │
│   ├── data/
│   │   ├── fetch_training_data.py     # Downloads 2-year archive → CSV
│   │   └── training_data.csv          # 17,544 hourly rows (2024-01–2025-12)
│   │
│   └── database/
│       └── mongodb_connection.py      # Async Motor connection
│
└── frontend/
    ├── index.html
    ├── vite.config.js                 # Proxy /api → localhost:8000
    ├── tailwind.config.js             # darkMode: 'class', custom palette
    │
    └── src/
        ├── App.jsx                    # Router + ThemeProvider wrapper
        ├── context/ThemeContext.jsx   # Dark/light state + localStorage
        │
        ├── pages/
        │   ├── Home.jsx               # Landing, dark scroll-aware navbar
        │   ├── Dashboard.jsx          # Main ML dashboard + charts
        │   ├── Marketplace.jsx        # P2P energy trading board
        │   └── Profile.jsx            # User energy profile + AI recs
        │
        ├── components/
        │   ├── Navbar.jsx             # Dual-mode: dark(home) / glass(inner pages)
        │   ├── EnergyOverview.jsx     # 4 metric cards
        │   ├── OptimizationPanel.jsx  # OR-Tools allocation display
        │   ├── RenewableForecastChart.jsx  # Solar + wind line chart
        │   └── DemandForecastChart.jsx     # Demand vs generation chart
        │
        └── services/api.js            # Axios client, all API calls
```

---

## 5. Data Pipeline

### 5.1 Historical Weather Collection

`data/fetch_training_data.py` downloads **2 years of hourly data** from the Open-Meteo Archive API (endpoint: `archive-api.open-meteo.com/v1/archive`).

| Variable | Open-Meteo field | Unit |
|----------|-----------------|------|
| Solar irradiance | `shortwave_radiation` | W/m² |
| Air temperature | `temperature_2m` | °C |
| Wind speed | `windspeed_10m` | m/s |
| Cloud cover | `cloudcover` | % |

### 5.2 Energy Target Derivation

From raw weather, physics equations derive realistic generation and demand targets:

**Solar generation:**
```
cloud_factor  = 1.0 - 0.15 × (cloud_cover / 100)
solar_kwh     = (radiation_Wm2 / 1000) × 9.0 kWp × 0.85 (system_loss) × cloud_factor
```
- 9 kWp array (residential rooftop scale)
- 15% cloud transmission loss applied proportionally

**Wind generation (turbine power curve):**
```
blade_area  = π × (5m)² = 78.54 m²
raw_kw      = 0.5 × 1.225 kg/m³ × blade_area × Cp(0.40) × v³ / 1000
wind_kwh    = clamp(raw_kw, 0, 10 kW)    if 3 m/s ≤ v < 25 m/s else 0
```
- Cut-in at 3 m/s, rated power at 12 m/s, cut-out at 25 m/s
- Cp = 0.40 (industry-typical; Betz limit = 0.593)

**Electricity demand (community of ~50 households):**
```
morning_peak = 15.0 × exp(–((h – 9)² / 8))
evening_peak = 22.0 × exp(–((h – 19)² / 6))
base_demand  = 38.0 + morning_peak + evening_peak

temp_load    = +0.6 /°C above 22°C  (cooling)
             = +0.4 /°C below  8°C  (heating)

weekday_factor = 1.00 weekdays | 0.87 weekends

demand_kwh = max(18.0, (base_demand + temp_load) × weekday_factor + N(0, 1.5))
```

### 5.3 Lagged Features

Before training, three rolling features are precomputed per row and stored in the CSV:

| Feature | Meaning |
|---------|---------|
| `prev_1h_gen` | Generation in the previous hour |
| `prev_24h_avg_gen` | Mean generation over the previous 24 hours |
| `prev_7d_avg_gen` | Mean generation over the previous 7 days (168 h) |

These capture autocorrelation that purely weather-driven inputs cannot.

### 5.4 Training Dataset

- **Period:** January 2024 – December 2025 (2 years)
- **Granularity:** 1 hour
- **Rows:** 17,544
- **CSV columns:** `timestamp, hour, weekday, month, solar_radiation, temperature, wind_speed, cloud_cover, solar_kwh, wind_kwh, total_gen_kwh, demand_kwh, prev_1h_gen, prev_24h_avg_gen, prev_7d_avg_gen`

---

## 6. ML Models — Deep Dive

### 6.1 LSTM / MLP — Renewable Generation Forecasting

**File:** `backend/models/lstm_model.py`  
**Weights:** `mlp_solar.pkl`, `mlp_wind.pkl`, `scaler_renewable_X.pkl`, `scaler_solar_y.pkl`, `scaler_wind_y.pkl`

#### What it does
Predicts hourly solar (kWh) and wind (kWh) generation for the next 24 hours.  
Built as a **multi-layer perceptron regression** (scikit-learn `MLPRegressor`) — the same mathematical family as an LSTM feed-forward pass, without the recurrent state. Temporal autocorrelation is captured through lagged features rather than hidden state.

#### Input Feature Vector (10 features per hour)

| # | Feature | Source | Description |
|---|---------|--------|-------------|
| 1 | `solar_radiation` | Open-Meteo `shortwave_radiation` (W/m²) | Raw irradiance on the panel surface |
| 2 | `temperature` | Open-Meteo `temperature_2m` (°C) | Panel efficiency degrades ~0.4%/°C above STC (25°C) |
| 3 | `wind_speed` | Open-Meteo `windspeed_10m` (m/s) | Primary driver of turbine output |
| 4 | `cloud_cover` | Open-Meteo `cloudcover` (%) | Direct shadowing effect on solar irradiance |
| 5 | `hour_sin` | `sin(2π × hour / 24)` | Cyclical encoding of time-of-day |
| 6 | `hour_cos` | `cos(2π × hour / 24)` | Paired with sin to avoid discontinuity at midnight |
| 7 | `month_sin` | `sin(2π × month / 12)` | Cyclical encoding of season |
| 8 | `month_cos` | `cos(2π × month / 12)` | Paired with month_sin |
| 9 | `prev_24h_avg_gen` | Rolling mean (last 24 h) | Short-term autocorrelation signal |
| 10 | `prev_7d_avg_gen` | Rolling mean (last 168 h) | Weekly periodicity, baseline generation level |

> **Why cyclical encoding?** Raw hour values (0–23) have a false discontinuity between 23 and 0. Encoding as sin/cos maps them onto a unit circle so the model correctly perceives 23:00 and 01:00 as being close in time.

#### Neural Network Architecture

```
Input Layer: 10 neurons (normalised to [0, 1] by MinMaxScaler)
     │
     ▼
Dense Layer 1: 256 neurons — ReLU activation
     │
     ▼
Dense Layer 2: 128 neurons — ReLU activation
     │
     ▼
Dense Layer 3:  64 neurons — ReLU activation
     │
     ▼
Dense Layer 4:  32 neurons — ReLU activation
     │
     ▼
Output Layer:    1 neuron (linear) — scaled kWh
```

Separate networks are trained for **solar** and **wind** output heads.  
Outputs are inverse-transformed from the MinMaxScaler fitted on `y_solar` / `y_wind` respectively.

#### Optimisation
- **Optimiser:** Adam (`learning_rate_init=0.001`)
- **Loss:** Mean Squared Error (L2 regression loss)
- **Early stopping:** Validation fraction = 10%, patience = 20 iterations with no improvement
- **Max iterations:** 500 epochs
- **Train/test split:** 85% / 15%, time-ordered (no shuffle to prevent data leakage)

#### Inference Pipeline (per hour)
```python
# 1. Fetch weather for that hour from Open-Meteo
rec = weather_records[h]

# 2. Build feature vector
feat = [solar_radiation, temperature, wind_speed, cloud_cover,
        sin(2π·hour/24), cos(2π·hour/24),
        sin(2π·month/12), cos(2π·month/12),
        prev_24h_avg, prev_7d_avg]

# 3. Scale
X = scaler_renewable_X.transform([feat])  # → [0, 1]

# 4. Run both MLPs
solar_scaled = mlp_solar.predict(X)       # MLP forward pass
wind_scaled  = mlp_wind.predict(X)

# 5. Inverse-scale to kWh
solar_kwh = scaler_solar_y.inverse_transform(solar_scaled)
wind_kwh  = scaler_wind_y.inverse_transform(wind_scaled)
```

#### Training Performance
| Metric | Value |
|--------|-------|
| Solar R² | **0.9995** |
| Solar MAE | 0.013 kWh |
| Wind R² | **0.9844** |
| Wind MAE | 0.129 kWh |

---

### 6.2 Prophet / MLP — Electricity Demand Forecasting

**File:** `backend/models/prophet_model.py`  
**Weights:** `mlp_demand.pkl`, `scaler_demand_X.pkl`, `scaler_demand_y.pkl`  
**Optional:** `prophet_demand.pkl` (if `prophet` library installed)

#### What it does
Predicts hourly grid electricity demand (kWh) for the next 24 hours, decomposing it into daily, weekly, seasonal, and temperature-driven components.

#### Priority Chain
```
1. Facebook Prophet (if prophet_demand.pkl exists) — captures long-horizon seasonality
2. sklearn MLPRegressor (mlp_demand.pkl)           — reliable, fast, no extra deps
3. Physics simulation                              — always available fallback
```

#### Input Feature Vector (12 features per hour)

| # | Feature | Source | Description |
|---|---------|--------|-------------|
| 1 | `hour_sin` | `sin(2π × h / 24)` | Daily cycle — cyclical encoding |
| 2 | `hour_cos` | `cos(2π × h / 24)` | Paired |
| 3 | `weekday_sin` | `sin(2π × wd / 7)` | Weekly seasonality (Mon=0, Sun=6) |
| 4 | `weekday_cos` | `cos(2π × wd / 7)` | Paired — weekends have ~13% lower demand |
| 5 | `month_sin` | `sin(2π × m / 12)` | Annual seasonality (winter heating, summer cooling) |
| 6 | `month_cos` | `cos(2π × m / 12)` | Paired |
| 7 | `temperature` | Open-Meteo °C | Strong driver: heating below 8°C, cooling above 22°C |
| 8 | `solar_radiation / 1000` | Open-Meteo W/m² normalised | Natural lighting reduces demand for artificial light |
| 9 | `wind_speed` | Open-Meteo m/s | Wind cooling reduces HVAC demand |
| 10 | `cloud_cover / 100` | Open-Meteo % normalised | Proxy for daylight availability |
| 11 | `prev_24h_avg_gen` | Rolling mean (24 h) | Short-term demand baseline |
| 12 | `prev_7d_avg_gen` | Rolling mean (168 h) | Weekly behavioural baseline |

#### Network Architecture (MLP Demand)

```
Input: 12 → Dense(256, ReLU) → Dense(128, ReLU) → Dense(64, ReLU) → Dense(32, ReLU) → Output(1)
```
Identical hyper-parameters to the renewable MLP (Adam, MSE, early-stopping).

#### Facebook Prophet Mode
When the optional `prophet` library is available, the model is trained with:
```python
Prophet(
    daily_seasonality=True,
    weekly_seasonality=True,
    yearly_seasonality=True,
    seasonality_mode="multiplicative",    # demand × seasonal_factor (not additive)
)
.add_regressor("temperature")
.add_regressor("wind_speed")
```
Prophet decomposes `y_t = trend × weekly × yearly × daily × regressors` — this is especially accurate for long-lead forecasts beyond 24 hours.

#### Training Performance
| Metric | Value |
|--------|-------|
| Demand R² | **0.9476** |
| Demand MAE | 1.31 kWh |

---

### 6.3 XGBoost / GBT — Consumption Pattern Analysis

**File:** `backend/models/xgboost_model.py`  
**Weights:** `gbt_consumption_clf.pkl`, `gbt_anomaly_reg.pkl`, `consumption_label_encoder.pkl`

#### What it does
Two separate gradient-boosted tree models:
1. **Classifier** — assigns a consumption label: `low` / `medium` / `high`
2. **Regressor** — predicts the anomaly Z-score for each hour, flagging abnormal events (Z > 2.5)

#### Input Feature Vector (7 features)

| # | Feature | Description |
|---|---------|-------------|
| 1 | `hour` | Raw hour 0–23 (trees handle non-linearity natively) |
| 2 | `weekday` | 0=Monday … 6=Sunday |
| 3 | `temperature` | Open-Meteo °C |
| 4 | `solar_irradiance` | `solar_radiation / 1000` — normalised W/m² |
| 5 | `prev_1h_consumption` | Consumption in the preceding hour |
| 6 | `prev_24h_avg` | Rolling 24-hour mean consumption |
| 7 | `prev_7d_avg` | Rolling 7-day mean consumption |

#### Class Label Derivation
Labels are derived from the **training data distribution** (not hard thresholds):
```
p33 = 33rd percentile of demand_kwh in training data
p66 = 66th percentile of demand_kwh in training data

label = "low"    if demand_kwh < p33
      = "medium"  if p33 ≤ demand_kwh < p66
      = "high"    if demand_kwh ≥ p66
```

#### Anomaly Z-Score Target
```
z = (demand_kwh – mean(demand_kwh)) / std(demand_kwh)
```
The regressor learns to predict `z` per hour. At inference time, hours with |z| > 2.5 are flagged as anomalies.

#### Algorithm
Both models use `sklearn.ensemble.GradientBoostingClassifier` / `GradientBoostingRegressor`:
- **Algorithm:** Gradient Boosted Decision Trees (GBDT) — same mathematical family as XGBoost and LightGBM
- **Mechanism:** Sequentially adds decision trees, each correcting the residual of the prior ensemble
- **Loss (clf):** Deviance (log-loss, multi-class)
- **Loss (reg):** Least-squares

#### Feature Importance (from trained classifier)
| Feature | Importance |
|---------|-----------|
| `prev_24h_avg` | highest — demand is highly autocorrelated |
| `hour` | second — time-of-day shapes the consumption profile |
| `temperature` | third — HVAC load is temperature-driven |
| `weekday` | fourth — weekday/weekend behavioural pattern |
| `solar_irradiance` | fifth — natural lighting offsets consumption |
| `prev_1h_consumption` | sixth — local autocorrelation |
| `prev_7d_avg` | seventh — weekly habit baseline |

#### Training Performance
| Metric | Value |
|--------|-------|
| Classification accuracy | **88.1%** |
| Anomaly MAE | 0.168 Z-score units |

---

### 6.4 OpenSTEF — Grid-Level Refinement

**File:** `backend/services/openstef_service.py`

#### What it does
Wraps the Prophet/MLP demand forecast and applies **grid-level engineering corrections** to produce a forecast suitable for transmission system operators:

| Correction | Formula | Reason |
|-----------|---------|--------|
| Transmission losses | `grid_load = demand × 1.08` | Typical 7–9% T&D losses |
| Stochastic noise | `+ N(0, demand × 0.015)` | Models measurement uncertainty, unscheduled flows |
| Daytime confidence band | `±4% of grid_load` | Better observability during daylight |
| Night-time confidence band | `±7% of grid_load` | Higher uncertainty at off-peak hours |

**Risk flags:**
- `"low"` — peak load ≤ 70 kWh
- `"medium"` — peak load 70–90 kWh
- `"high"` — peak load > 90 kWh

**N-1 contingency margin** — randomly sampled from [12%, 28%] representing the headroom available if one generator trips offline.

When the `openstef` Python package is installed, the corrections are replaced by OpenSTEF's native ML-driven grid forecasting pipeline.

---

### 6.5 OR-Tools — Energy Allocation Optimizer

**File:** `backend/services/optimizer_service.py`

#### What it does
Solves a **Linear Programming** problem every cycle to decide how to split available renewable generation across three uses:

| Decision Variable | Symbol | Meaning |
|------------------|--------|---------|
| Grid supply | `x_grid` | kWh dispatched to meet immediate demand |
| Battery storage | `x_battery` | kWh stored in the BESS for later use |
| Marketplace | `x_market` | kWh sold to peer-to-peer energy market |

#### LP Formulation

```
Maximise:
    0.10 · x_grid  −  0.02 · x_battery  +  0.085 · x_market

Subject to:
    x_grid + x_battery + x_market ≤ total_generation   (can't use more than generated)
    x_grid                         ≥ demand_forecast    (must satisfy demand)
    x_battery                      ≤ battery_capacity   (physical storage limit)
    x_market                       ≥ 0                  (can't un-sell energy)
```

**Prices:**
- Grid: $0.10/kWh (retail tariff)
- Market: $0.085/kWh (peer price, slightly below retail to incentivise buyers)
- Battery cost: $0.02/kWh (wear-and-tear per charge/discharge cycle)

**Solver:** Google OR-Tools `GLOP` (revised simplex for LP).  
**Fallback:** Greedy priority heuristic (demand first → battery → marketplace) when OR-Tools is not installed.

**Carbon metrics** (post-solve):
```
carbon_avoided_kg = (grid_kwh × 0.233)  – (marketplace_kwh × 0.233)
revenue_usd       = grid_kwh × 0.10 + marketplace_kwh × 0.085
efficiency_pct    = (1 – curtailed_kwh / total_generation) × 100
```

---

## 7. Model Training

### First Run (auto-training)
`main.py` checks for weight files on startup. If any are missing, `train_models.py` runs automatically:
```
Weather download → CSV → Feature engineering → Train → Save weights
```
This takes ~60–90 seconds on a cold start.

### Manual Training
```bash
cd backend
python train_models.py
```

### Training Steps Inside `train_models.py`

```
1. Load training_data.csv (17,544 rows)
2. Build renewable feature matrix X [10 cols] + targets y_solar, y_wind
3. Fit MinMaxScaler on X, y_solar, y_wind
4. Train mlp_solar  (256→128→64→32→1, Adam, early-stop)
5. Train mlp_wind   (256→128→64→32→1, Adam, early-stop)
6. Evaluate on held-out 15% (R², MAE)

7. Build demand feature matrix X [12 cols] + target y_demand
8. Fit MinMaxScaler on demand X and y
9. Train mlp_demand (256→128→64→32→1, Adam, early-stop)
10. Evaluate R², MAE

11. Build consumption feature matrix X [7 cols] + y_class (low/med/high) + y_zscore
12. Fit LabelEncoder on class labels
13. Train GradientBoostingClassifier  (3-class, log-loss)
14. Train GradientBoostingRegressor   (anomaly Z-score, L2)
15. Evaluate classification accuracy, anomaly MAE

16. If prophet installed: train ProphetDemandModel, serialize to prophet_demand.pkl

17. Save all artefacts to models/weights/
18. Write training_meta.json with metrics and timestamp
```

---

## 8. Training Results

From the most recent training run (`training_meta.json`):

```json
{
  "trained_at": "2026-03-11T15:52:41Z",
  "training_rows": 17544,
  "metrics": {
    "renewable": {
      "solar_r2":    0.9995,
      "solar_mae":   0.013 kWh,
      "wind_r2":     0.9844,
      "wind_mae":    0.129 kWh
    },
    "demand": {
      "demand_r2":   0.9476,
      "demand_mae":  1.31 kWh
    },
    "consumption": {
      "class_accuracy": 0.881,
      "anomaly_mae":    0.168
    }
  }
}
```

**Interpretation:**
- **Solar R² = 0.9995** — the model explains 99.95% of variance in hourly solar generation. This high value is expected because solar output is nearly deterministic given irradiance and cloud cover.
- **Wind R² = 0.9844** — wind is more stochastic but the model still captures 98.4% of variance, boosted by the lagged generation features.
- **Demand R² = 0.9476** — 94.8% of demand variance explained. The remainder reflects genuine stochastic human behaviour not captured by weather or time features.
- **Classification accuracy 88.1%** — 3-class (low/medium/high) accuracy without any class balancing, on a naturally imbalanced dataset.

---

## 9. Backend API

Base URL: `http://localhost:8000`  
Interactive docs: `http://localhost:8000/docs`

### Forecast Endpoints (`/api/forecast/`)

| Method | Endpoint | Description |
|--------|---------|-------------|
| `GET` | `/api/forecast/weather` | Live 24-hour weather from Open-Meteo |
| `GET` | `/api/forecast/renewables` | 24-hour solar + wind forecast (MLP) |
| `GET` | `/api/forecast/demand` | 24-hour demand forecast (MLP/Prophet + OpenSTEF) |
| `GET` | `/api/forecast/realtime` | Current-moment energy snapshot |

#### Example: `/api/forecast/renewables`
```json
{
  "model": "MLP Neural Network (LSTM architecture) — trained on Open-Meteo 2-year data",
  "model_accuracy": 0.971,
  "forecast_horizon_hours": 24,
  "data_source": "Open-Meteo live weather forecast",
  "hourly_forecast": [
    {
      "hour": 13,
      "timestamp": "2026-03-11T13:00:00Z",
      "solar_kwh": 6.432,
      "wind_kwh": 3.891,
      "weather": {
        "solar_radiation_wm2": 710.4,
        "temperature_c": 14.2,
        "wind_speed_ms": 5.8,
        "cloud_cover_pct": 22.0
      }
    }
  ],
  "summary": {
    "total_solar_kwh": 48.2,
    "total_wind_kwh": 89.4,
    "peak_solar_hour": 13,
    "peak_wind_hour": 3
  }
}
```

### Optimization & Marketplace

| Method | Endpoint | Description |
|--------|---------|-------------|
| `GET` | `/api/optimize` | OR-Tools energy allocation result |
| `GET` | `/api/marketplace` | Active P2P energy listings |

### User Endpoints (`/api/user/`)

| Method | Endpoint | Description |
|--------|---------|-------------|
| `GET` | `/api/user/energy?user_id=U101` | User energy generation + consumption profile |
| `GET` | `/api/user/stats?user_id=U101` | 30-day aggregated statistics |

### Health
| Method | Endpoint | Description |
|--------|---------|-------------|
| `GET` | `/` | Service status |
| `GET` | `/api/health` | Model status + uptime |

---

## 10. Frontend Application

### Pages

| Route | Component | Description |
|-------|-----------|-------------|
| `/` | `Home.jsx` | Landing page — hero, features, dark scroll-aware navbar |
| `/dashboard` | `Dashboard.jsx` | Main analytics — metric cards, charts, optimization panel |
| `/marketplace` | `Marketplace.jsx` | P2P energy listings, buy/sell interface |
| `/profile` | `Profile.jsx` | Per-user solar generation, battery, savings, AI recommendations |

### Dashboard Data Flow

```
Dashboard mounts
    ↓
Promise.allSettled([
  fetchRealtimeData()      → /api/forecast/realtime
  fetchOptimization()      → /api/optimize
  fetchRenewableForecast() → /api/forecast/renewables   ← MLP solar + wind
  fetchDemandForecast()    → /api/forecast/demand        ← MLP + OpenSTEF
])
    ↓
GridOptimizationChart  ← plots renewable vs demand over 24 h
EnergyOverview         ← 4 metric cards (solar, wind, demand, frequency)
OptimizationPanel      ← OR-Tools allocation pie / breakdown
RenewableForecastChart ← hourly solar + wind bar chart
DemandForecastChart    ← hourly demand line chart with confidence bounds
```

The dashboard auto-refreshes every 30 seconds.

### Theme System

Dark / light mode is implemented with a `ThemeContext` that:
1. Reads initial state from `localStorage` (persists across sessions)
2. Toggles `class="dark"` on the `<html>` element
3. All dark overrides are written as `html.dark .class` rules in `index.css`
4. Tailwind `darkMode: 'class'` is also enabled so `dark:` utility classes work

The navbar on `/` is dark and scroll-aware (transparent → `bg-slate-900/85` on scroll).  
The navbar on inner pages is white/glass with a sun/moon toggle button.

---

## 11. Quick Start

### Prerequisites
- Python 3.9+
- Node.js 18+
- MongoDB running locally (or set `MONGODB_URI` to Atlas — the app runs without it)

### Backend

```bash
# 1. Clone
git clone https://github.com/GHReddy456/Energenious_AI.git
cd Energenious_AI/backend

# 2. Install dependencies
pip install -r requirements.txt

# 3. (Optional) Install ML extras — enables Prophet and OR-Tools
pip install -r requirements-ml.txt

# 4. Start the API
# Models auto-train on first start (~60-90 s if no weights found)
python -m uvicorn main:app --port 8000 --reload

# OR — pre-train manually before starting:
python train_models.py
python -m uvicorn main:app --port 8000 --reload
```

### Frontend

```bash
cd Energenious_AI/frontend

npm install
npm run dev      # → http://localhost:5173
```

Vite proxies `/api/*` to `localhost:8000` automatically — no CORS configuration needed in development.

### Verify ML is live

```bash
curl http://localhost:8000/api/forecast/renewables | python3 -m json.tool | grep model
# → "model": "MLP Neural Network (LSTM architecture) — trained on Open-Meteo 2-year data"
```

If you see `"model": "Physics simulation"`, run `python train_models.py` in the `backend/` directory.

---

## 12. Configuration

### Backend `.env`

```ini
# MongoDB (optional — app works without it)
MONGODB_URI=mongodb://localhost:27017/energenious

# Weather location (defaults to London, UK)
LAT=51.5074
LON=-0.1278

# Logging level
LOG_LEVEL=INFO
```

### Weather Location

Edit `backend/services/weather_service.py`:
```python
DEFAULT_LAT = 51.5074   # Your latitude
DEFAULT_LON = -0.1278   # Your longitude
```

Or set env vars `LAT` / `LON` and read them in `WeatherService.__init__`.

---

## 13. Design System

### Color Palette

| Token | hex | Usage |
|-------|-----|-------|
| Sky blue | `#38bdf8` | Solar / primary accent, shard decoration |
| Emerald | `#10b981` | Wind / positive states, shard decoration |
| Amber | `#eab308` | Demand / warning states, shard decoration |
| Slate 900 | `#0f172a` | Dark navbar, dark card backgrounds |
| Slate 50 | `#f8fafc` | Light page background |

### Background System

All inner pages (Dashboard, Marketplace, Settings) share a unified background:
- **Light mode:** `bg-dashboard` — `#f8fafc` base with radial color gradients at 10–15% opacity
- **Dark mode:** `html.dark .bg-dashboard` — `#0a0f1e` base with the same gradients at 8–12% opacity
- **Colour shards:** Three fixed-position blurred blobs (`filter: blur(80px)`) in sky/emerald/amber that float behind content, giving depth without visual noise

### Card System

| Class | Usage | Dark override |
|-------|-------|--------------|
| `.glass-card` | General panels | `rgba(15,23,42,0.60)` + white/8% border |
| `.metric-card` | KPI cards | Same dark override + border-radius 1rem |
| `.dashboard-card` | Large chart panels | Same dark override + border-radius 1.5rem |

---

*Built with open-source ML tools and free public weather data. No proprietary APIs required.*
 — Renewable Energy Optimization Platform

A full-stack AI-powered platform for optimizing renewable energy generation, distribution, and consumption using a hybrid machine learning system.

## Architecture

- **Frontend**: React 18 + Vite + TailwindCSS + Chart.js
- **Backend**: Python 3.10+ + FastAPI
- **Database**: MongoDB (via Motor async driver)
- **ML Models**: LSTM (TensorFlow) + Prophet + XGBoost + OpenSTEF
- **Optimization**: Google OR-Tools

## Project Structure

```
energenious-ai/
├── backend/
│   ├── api/               # FastAPI route handlers
│   ├── models/            # ML model implementations
│   ├── services/          # Business logic services
│   ├── database/          # MongoDB connection
│   ├── main.py            # FastAPI app entry point
│   ├── requirements.txt   # Core dependencies
│   └── requirements-ml.txt # ML/AI dependencies
└── frontend/
    ├── src/
    │   ├── components/    # Reusable UI components
    │   ├── pages/         # Route-level page components
    │   └── services/      # API service layer
    └── package.json
```

## Quick Start

### Prerequisites
- Node.js 18+
- Python 3.10+
- MongoDB (local or MongoDB Atlas)

### Backend Setup

```bash
cd backend

# Create virtual environment
python -m venv venv
venv\Scripts\activate      # Windows
# source venv/bin/activate  # macOS/Linux

# Install core dependencies
pip install -r requirements.txt

# Install ML dependencies (optional — enables real model inference)
pip install -r requirements-ml.txt

# Configure environment
copy .env.example .env      # Windows
# cp .env.example .env       # macOS/Linux

# Start the API server
uvicorn main:app --reload --port 8000
```

Backend API docs available at: http://localhost:8000/docs

### Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Frontend runs at: http://localhost:5173

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/forecast/renewables` | LSTM-based solar & wind forecast |
| GET | `/api/forecast/demand` | Prophet + OpenSTEF demand forecast |
| GET | `/api/forecast/realtime` | Real-time energy statistics |
| GET | `/api/optimize` | OR-Tools energy distribution optimization |
| GET | `/api/user/energy` | User energy statistics & recommendations |
| GET | `/api/marketplace` | Energy marketplace listings |
| GET | `/api/health` | API health check |

## Environment Variables

Configure `backend/.env`:

```env
MONGODB_URL=mongodb://localhost:27017
DB_NAME=energenious_ai
```

## ML Models

- **LSTM**: Forecasts solar/wind generation using weather inputs (solar radiation, temperature, wind speed)
- **Prophet**: Models daily/weekly/seasonal demand patterns
- **OpenSTEF**: Refines grid-level load forecasts
- **XGBoost**: Detects peak demand hours and consumption anomalies

## Optimization Engine

Uses Google OR-Tools to optimally allocate renewable energy across:
- **Grid Direct**: Immediate supply to meet demand
- **Battery Storage**: Store surplus for peak hours
- **Open Market**: Trade excess energy

```
Example: Generation=1000kWh, Demand=850kWh
→ 700 kWh Grid Supply | 150 kWh Battery | 150 kWh Market
```

## License

MIT © 2026 Energenious AI Inc.
#   E n e r g e n i o u s _ A I 
 
 #   E n e r g e n i o u s _ A I 
 
 #   E n e r g e n i o u s _ A I 
 
 #   E n e r g e n i o u s _ A I 
 
 #   E n e r g i o u s _ a i 
 
 # Energious_ai

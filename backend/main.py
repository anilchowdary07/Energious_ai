"""
Energenious AI — FastAPI Backend
Renewable Energy Optimization Platform powered by hybrid AI/ML
"""
import logging
import os
from contextlib import asynccontextmanager
from datetime import datetime

import numpy as np
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api.forecast_routes import router as forecast_router
from api.optimization_routes import router as optimization_router
from api.user_routes import router as user_router
from database.mongodb_connection import connect_to_mongo, close_mongo_connection

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)

WEIGHTS_DIR = os.path.join(os.path.dirname(__file__), "models", "weights")


def _models_trained() -> bool:
    """Check if trained model weights exist."""
    required = ["mlp_solar.pkl", "mlp_wind.pkl", "mlp_demand.pkl",
                "gbt_consumption_clf.pkl", "gbt_anomaly_reg.pkl"]
    return all(os.path.exists(os.path.join(WEIGHTS_DIR, f)) for f in required)


def _auto_train():
    """Train all ML models if not already trained. Runs synchronously at startup."""
    if _models_trained():
        logger.info("✓ Trained model weights found — ML inference active.")
        return
    logger.info("=" * 60)
    logger.info("No trained weights found — starting auto-training...")
    logger.info("Fetching 2-year historical data from Open-Meteo (free)...")
    logger.info("=" * 60)
    try:
        import sys
        sys.path.insert(0, os.path.dirname(__file__))
        from train_models import main as train_main
        train_main()
        logger.info("✓ Auto-training complete — all ML models are now active.")
    except Exception as exc:
        logger.warning(f"Auto-training failed ({exc}). API will run in simulation mode.")
        logger.warning("To train manually: cd backend && python train_models.py")


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Starting Energenious AI API...")
    # Auto-train ML models if weights missing
    _auto_train()
    await connect_to_mongo()
    yield
    await close_mongo_connection()
    logger.info("Energenious AI API stopped.")


app = FastAPI(
    title="Energenious AI API",
    description=(
        "Renewable Energy Optimization Platform — "
        "AI-powered smart grid management with LSTM, Prophet, XGBoost, and OR-Tools"
    ),
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API routers
app.include_router(forecast_router, prefix="/api/forecast", tags=["Forecasting"])
app.include_router(optimization_router, prefix="/api", tags=["Optimization"])
app.include_router(user_router, prefix="/api/user", tags=["User"])


@app.get("/", tags=["Health"])
async def root():
    return {
        "service": "Energenious AI API",
        "version": "1.0.0",
        "status": "operational",
        "description": "Renewable Energy Optimization Platform",
        "docs": "/docs",
    }


@app.get("/api/health", tags=["Health"])
async def health_check():
    return {
        "status": "healthy",
        "timestamp": datetime.utcnow().isoformat() + "Z",
    }


@app.get("/api/marketplace", tags=["Marketplace"])
async def get_marketplace():
    """
    Energy marketplace — returns active renewable energy trading listings.
    Sellers are prosumers with surplus solar/wind generation.
    """
    rng = np.random.default_rng(seed=int(datetime.now().strftime("%Y%m%d%H")))
    sources = ["solar", "wind", "hybrid"]

    listings = [
        {
            "id": f"MKT{i + 1:03d}",
            "seller_id": f"U{100 + i}",
            "seller_name": f"Grid Node {chr(65 + i % 26)}-{i + 1}",
            "energy_amount_kwh": round(float(rng.uniform(1.5, 18.0)), 2),
            "price_per_kwh": round(float(rng.uniform(0.055, 0.115)), 4),
            "source": sources[i % 3],
            "location": f"Zone {chr(65 + i % 5)}",
            "available_from": "2026-03-11T12:00:00Z",
            "available_until": "2026-03-11T20:00:00Z",
            "co2_saved_kg": round(float(rng.uniform(0.3, 9.0)), 2),
            "verified": bool(i % 3 != 2),
            "distance_km": round(float(rng.uniform(0.5, 45.0)), 1),
        }
        for i in range(12)
    ]

    total_kwh = sum(lst["energy_amount_kwh"] for lst in listings)
    avg_price = sum(lst["price_per_kwh"] for lst in listings) / len(listings)

    return {
        "listings": listings,
        "market_stats": {
            "current_price_kwh": round(avg_price, 4),
            "total_available_kwh": round(total_kwh, 2),
            "price_trend": "stable",
            "active_sellers": len(listings),
            "renewable_percentage": 100,
            "price_24h_change": round(float(rng.uniform(-0.008, 0.008)), 4),
        },
        "updated_at": datetime.utcnow().isoformat() + "Z",
    }

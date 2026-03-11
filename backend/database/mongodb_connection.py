"""
MongoDB async connection using Motor driver.
Falls back to simulation mode if MongoDB is unavailable.
"""
import logging
import os

from dotenv import load_dotenv

load_dotenv()
logger = logging.getLogger(__name__)

try:
    from motor.motor_asyncio import AsyncIOMotorClient
    from pymongo.errors import ConnectionFailure, ServerSelectionTimeoutError
    MOTOR_AVAILABLE = True
except ImportError:
    MOTOR_AVAILABLE = False
    logger.warning("motor/pymongo not installed. Running in simulation mode.")


class MongoDB:
    client = None
    database = None


db = MongoDB()


async def connect_to_mongo() -> None:
    """Establish async connection to MongoDB."""
    if not MOTOR_AVAILABLE:
        logger.warning("MongoDB driver unavailable — running in simulation mode.")
        return

    mongo_url = os.getenv("MONGODB_URL", "mongodb://localhost:27017")
    db_name = os.getenv("DB_NAME", "energenious_ai")

    try:
        db.client = AsyncIOMotorClient(mongo_url, serverSelectionTimeoutMS=5000)
        await db.client.admin.command("ping")
        db.database = db.client[db_name]
        logger.info(f"Connected to MongoDB — database: {db_name}")
        await _initialize_collections()
    except (ConnectionFailure, ServerSelectionTimeoutError, Exception) as exc:
        logger.warning(f"MongoDB unavailable ({exc}). Running in simulation mode.")
        db.client = None
        db.database = None


async def close_mongo_connection() -> None:
    if db.client:
        db.client.close()
        logger.info("MongoDB connection closed.")


async def get_database():
    """Return the active database instance (may be None in simulation mode)."""
    return db.database


async def _initialize_collections() -> None:
    """Create required collections and indexes if they don't already exist."""
    if db.database is None:
        return

    required_collections = [
        "users",
        "weather_data",
        "solar_generation",
        "wind_generation",
        "energy_consumption",
        "renewable_forecasts",
        "demand_forecasts",
        "optimization_results",
        "energy_transactions",
    ]

    existing = await db.database.list_collection_names()
    for col in required_collections:
        if col not in existing:
            await db.database.create_collection(col)
            logger.info(f"Created collection: {col}")

    # Indexes
    await db.database.users.create_index("user_id", unique=True)
    await db.database.renewable_forecasts.create_index("generated_at")
    await db.database.demand_forecasts.create_index("generated_at")
    await db.database.optimization_results.create_index("timestamp")
    logger.info("MongoDB indexes initialized.")

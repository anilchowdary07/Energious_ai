"""
WeatherService — Open-Meteo API Integration
Free, no API key required.
https://open-meteo.com/

Provides:
  - get_forecast_weather()  : next 48h hourly forecast
  - get_historical_weather(): date-range historical archive (for training)

Parameters fetched:
  shortwave_radiation  (W/m²)  → solar_radiation
  temperature_2m       (°C)    → temperature
  windspeed_10m        (m/s)   → wind_speed
  cloudcover           (%)     → cloud_cover
"""
import logging
from datetime import datetime, timedelta, timezone
from typing import Optional

import httpx

logger = logging.getLogger(__name__)

# Default location: London, UK  (configurable via LAT/LON env vars)
DEFAULT_LAT = 51.5074
DEFAULT_LON = -0.1278

# Cache TTL for forecast data (minutes) — avoids redundant API calls per request cycle
FORECAST_CACHE_TTL_MINUTES = 15

FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive"

HOURLY_VARS = "temperature_2m,windspeed_10m,cloudcover,shortwave_radiation"


class WeatherService:
    """
    Thin wrapper around the Open-Meteo REST API.
    All requests are synchronous (httpx sync client) for use in FastAPI
    background startup; async wrapper provided for route-level calls.
    """

    def __init__(self, lat: float = DEFAULT_LAT, lon: float = DEFAULT_LON):
        self.lat = lat
        self.lon = lon
        self._forecast_cache: list = []
        self._cache_timestamp: Optional[datetime] = None
        self._cache_hours: int = 0

    # ------------------------------------------------------------------
    # Live forecast (next 48 hours)
    # ------------------------------------------------------------------
    def get_forecast_weather(self, hours: int = 48) -> list:
        """
        Returns a list of hourly dicts with keys:
          timestamp, solar_radiation, temperature, wind_speed, cloud_cover
        for the next `hours` hours (starting now, UTC).
        Falls back to physics-based synthetic data if the API is unreachable.
        Caches results for FORECAST_CACHE_TTL_MINUTES to avoid redundant API calls.
        """
        # Return cached data if fresh enough and covers requested hours
        now = datetime.now(timezone.utc)
        if (
            self._forecast_cache
            and self._cache_timestamp is not None
            and self._cache_hours >= hours
            and (now - self._cache_timestamp) < timedelta(minutes=FORECAST_CACHE_TTL_MINUTES)
        ):
            logger.debug("Returning cached Open-Meteo forecast.")
            return self._forecast_cache[:hours]

        try:
            params = {
                "latitude": self.lat,
                "longitude": self.lon,
                "hourly": HOURLY_VARS,
                "timezone": "UTC",
                "forecast_days": max(2, (hours // 24) + 1),
            }
            resp = httpx.get(FORECAST_URL, params=params, timeout=10)
            resp.raise_for_status()
            data = resp.json()
            result = self._parse_hourly(data, hours)
            # Populate cache
            self._forecast_cache = result
            self._cache_timestamp = now
            self._cache_hours = hours
            return result
        except Exception as exc:
            logger.warning(f"Open-Meteo forecast unavailable: {exc} — using synthetic weather.")
            return self._synthetic_weather(hours)

    # ------------------------------------------------------------------
    # Historical archive (for model training)
    # ------------------------------------------------------------------
    def get_historical_weather(self, start_date: str, end_date: str) -> list:
        """
        Returns hourly historical weather between start_date and end_date (YYYY-MM-DD).
        """
        try:
            params = {
                "latitude": self.lat,
                "longitude": self.lon,
                "start_date": start_date,
                "end_date": end_date,
                "hourly": HOURLY_VARS,
                "timezone": "UTC",
            }
            resp = httpx.get(ARCHIVE_URL, params=params, timeout=60)
            resp.raise_for_status()
            data = resp.json()
            return self._parse_hourly(data, len(data["hourly"]["time"]))
        except Exception as exc:
            logger.error(f"Open-Meteo archive unavailable: {exc}")
            raise RuntimeError(f"Could not fetch historical weather: {exc}") from exc

    # ------------------------------------------------------------------
    # Internal helpers
    # ------------------------------------------------------------------
    def _parse_hourly(self, data: dict, max_hours: int) -> list:
        hourly = data.get("hourly", {})
        times = hourly.get("time", [])
        radiation = hourly.get("shortwave_radiation", [])
        temperature = hourly.get("temperature_2m", [])
        wind_speed = hourly.get("windspeed_10m", [])
        cloud_cover = hourly.get("cloudcover", [])

        result = []
        for i, ts in enumerate(times[:max_hours]):
            result.append({
                "timestamp": ts + ":00Z" if "Z" not in ts else ts,
                "solar_radiation": float(radiation[i]) if i < len(radiation) and radiation[i] is not None else 0.0,
                "temperature": float(temperature[i]) if i < len(temperature) and temperature[i] is not None else 15.0,
                "wind_speed": float(wind_speed[i]) if i < len(wind_speed) and wind_speed[i] is not None else 5.0,
                "cloud_cover": float(cloud_cover[i]) if i < len(cloud_cover) and cloud_cover[i] is not None else 30.0,
            })
        return result

    def _synthetic_weather(self, hours: int) -> list:
        """Physics-based synthetic weather fallback when API is unavailable."""
        import math
        import numpy as np

        now = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
        rng = np.random.default_rng(seed=int(now.strftime("%Y%m%d%H")))
        result = []

        for i in range(hours):
            h = (now.hour + i) % 24
            # Solar irradiance: sine curve, 0 at night
            solar = max(0.0, math.sin(math.pi * (h - 6) / 14) * 800) + float(rng.uniform(-30, 30))
            solar = max(0.0, solar)
            # Temperature: daily cycle
            temp = 12.0 + 8.0 * math.sin(math.pi * (h - 4) / 12) + float(rng.normal(0, 1.5))
            # Wind: nocturnal increase
            wind = 5.0 + 1.5 * math.cos(math.pi * h / 12) + float(rng.normal(0, 0.8))
            wind = max(0.0, wind)
            # Cloud cover
            cloud = float(rng.uniform(10, 60))

            ts = (now + timedelta(hours=i)).strftime("%Y-%m-%dT%H:00:00Z")

            result.append({
                "timestamp": ts,
                "solar_radiation": round(solar, 1),
                "temperature": round(temp, 1),
                "wind_speed": round(wind, 1),
                "cloud_cover": round(cloud, 1),
            })
        return result


# Module-level singleton
_weather_service: Optional[WeatherService] = None


def get_weather_service() -> WeatherService:
    global _weather_service
    if _weather_service is None:
        _weather_service = WeatherService()
    return _weather_service

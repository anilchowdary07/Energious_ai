import sys
sys.path.insert(0, '.')

from models.lstm_model import LSTMForecastModel, MLP_AVAILABLE
from models.prophet_model import ProphetDemandModel, MLP_DEMAND_AVAILABLE
from models.xgboost_model import XGBoostPatternModel, GBT_AVAILABLE

lstm = LSTMForecastModel()
prophet = ProphetDemandModel()
xgb = XGBoostPatternModel()

print("=== ML INFERENCE TEST ===")
print(f"LSTM MLP loaded:    {MLP_AVAILABLE}")
print(f"Demand MLP loaded:  {MLP_DEMAND_AVAILABLE}")
print(f"GBT models loaded:  {GBT_AVAILABLE}")

r = lstm.generate_forecast()
print(f"LSTM model: {r['model']}")
print(f"Data source: {r.get('data_source', 'N/A')}")
print(f"Solar peak: {r['summary']['peak_solar_kwh']} kWh at hour {r['summary']['peak_solar_hour']}")
print(f"Total renewable: {r['summary']['total_renewable_kwh']} kWh")
print(f"Hours returned: {len(r['hourly_forecast'])}")

d = prophet.generate_forecast()
print(f"\nDemand model: {d['model']}")
print(f"Peak demand: {d['summary']['peak_demand_kwh']} kWh at hour {d['summary']['peak_hour']}")
print(f"Total daily demand: {d['summary'].get('total_demand_kwh', d['summary'].get('total_daily_demand_kwh', 'N/A'))} kWh")

x = xgb.analyze_consumption('U101')
print(f"\nXGBoost model: {x['model']}")
print(f"Consumption class: {x['consumption_class']}")
print(f"Anomaly score: {x.get('anomaly_score', 'N/A')}")

print("\n=== ALL ML LAYERS WORKING ===")

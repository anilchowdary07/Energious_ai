"""
Optimization API route.
GET /api/optimize — OR-Tools renewable energy allocation
"""
from fastapi import APIRouter

from services.optimizer_service import EnergyOptimizer

router = APIRouter()

_optimizer = EnergyOptimizer()


@router.get("/optimize")
async def optimize_energy():
    """
    Run the OR-Tools optimization engine to determine the optimal
    allocation of renewable generation across:
      - Grid direct supply
      - Battery storage
      - Energy marketplace

    Objectives (in priority order):
      1. Maximize renewable energy utilization
      2. Minimize carbon emissions
      3. Balance supply and demand
      4. Minimize curtailment waste
    """
    return _optimizer.run()

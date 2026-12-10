"""
Agrocel Market Intelligence - Dedicated Pricing Intelligence Unit & Integration Tests
Validates:
- Landed Import Parity calculations (Customs CIF + BCD + SWC + Port + Inland).
- Algebraic Break-Even Inversion (CIF USD/MT, FX Rate, Parity at Zero Duty).
- Domestic Pricing Cushion & Headroom mathematics.
- Contemporaneously matched reporting baseline vs target August 2026 cutoff.
- Complete 7-point Executive Pricing Decision Outcome API contract.
"""

import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.database import SessionLocal
from app.services.arbitrage_service import (
    calculate_landed_parity,
    calculate_break_even,
    calculate_canonical_cushion,
    get_arbitrage_cockpit_data,
    get_pricing_decision_outcome
)

client = TestClient(app)

def test_calculate_landed_parity_canonical_math():
    """Validates component-by-component statutory landed cost formula."""
    res = calculate_landed_parity(
        cif_usd_mt=3038.9,
        fx_rate=86.25,
        bcd_pct=7.5,
        swc_pct=0.75,
        port_handling_inr_kg=1.50,
        inland_freight_inr_kg=3.50
    )
    # Assessed CIF = (3038.9 * 86.25) / 1000 = 262.105... -> 262.11 INR/kg
    assert res["assessed_cif_inr_kg"] == 262.11
    # Duty = 262.11 * (7.5 + 0.75)% = 262.11 * 0.0825 = 21.624... -> 21.62 INR/kg
    assert res["customs_duty_inr_kg"] == 21.62
    # Logistics = 1.50 + 3.50 = 5.00 INR/kg
    assert res["port_handling_inr_kg"] == 1.50
    assert res["inland_freight_inr_kg"] == 3.50
    # True Landed = 262.11 + 21.62 + 1.50 + 3.50 = 288.73 INR/kg
    assert res["true_landed_inr_kg"] == 288.73
    # USD/MT equivalent = (288.73 * 1000) / 86.25 = 3347.59... -> 3347.6 USD/MT
    assert res["true_landed_usd_mt"] == 3347.6

def test_calculate_break_even_inversion():
    """Validates break-even inversion formula setting Landed Parity = Agrocel Realization."""
    # Agrocel Realization = 195.7 INR/kg
    # Fixed logistics = 5.0 INR/kg
    # Net CIF before logistics = 195.7 - 5.0 = 190.7 INR/kg
    # Effective duty multiplier = 1 + 0.0825 = 1.0825
    # Break-even CIF INR/kg = 190.7 / 1.0825 = 176.166... INR/kg
    # Break-even CIF USD/MT = (176.166 * 1000) / 86.25 = 2042.5 USD/MT
    res = calculate_break_even(
        agrocel_realization_inr_kg=195.7,
        fx_rate=86.25,
        cif_usd_mt=3038.9,
        bcd_pct=7.5,
        swc_pct=0.75,
        port_handling_inr_kg=1.50,
        inland_freight_inr_kg=3.50
    )
    assert res["cif_usd_mt"] == 2042.5
    # CIF distance % = ((2042.5 - 3038.9) / 3038.9) * 100 = -32.8%
    assert res["cif_distance_pct"] == -32.8
    # Break-even FX = (176.166 * 1000) / 3038.9 = 57.97 INR/USD
    assert res["fx_inr_usd"] == 57.97

def test_calculate_canonical_cushion():
    """Validates pricing cushion buffer and status label determination."""
    res = calculate_canonical_cushion(
        cif_usd_mt=3038.9,
        agrocel_realization_inr_kg=195.7,
        fx_rate=86.25
    )
    # Headroom = 288.73 - 195.7 = 93.03 INR/kg
    assert res["headroom_inr_kg"] == 93.03
    # Headroom % = (93.03 / 288.73) * 100 = 32.2%
    assert res["headroom_pct"] == 32.2
    assert res["cushion_status"] == "STRONG"
    assert res["is_safe_buffer"] is True

def test_zero_and_null_tolerance():
    """Ensures formulas never raise ZeroDivisionError or crash on missing inputs."""
    res_zero = calculate_landed_parity(cif_usd_mt=0.0, fx_rate=0.0)
    assert res_zero["true_landed_inr_kg"] == 0.0

    res_null = calculate_canonical_cushion(cif_usd_mt=None, agrocel_realization_inr_kg=None, fx_rate=None)
    assert res_null["cushion_status"] == "DATA_UNAVAILABLE"
    assert res_null["is_safe_buffer"] is False

    be_null = calculate_break_even(agrocel_realization_inr_kg=None, fx_rate=None)
    assert be_null["cif_usd_mt"] is None

def test_pricing_decision_outcome_service():
    """Validates the complete 7-point Pricing Decision & Outcome service output."""
    db = SessionLocal()
    try:
        outcome = get_pricing_decision_outcome(db)
        assert outcome["status"] == "success"
        assert outcome["reporting_cutoff"] == "2026-08-31"
        assert outcome["common_reporting_period"] == "2026-02"

        # 1. Market Benchmark
        assert outcome["market_benchmark"]["china_spot_usd_mt"] > 0
        assert "as_of_date" in outcome["market_benchmark"]

        # 2. India Import Parity
        assert outcome["india_import_parity"]["true_landed_parity_inr_kg"] > 0
        assert outcome["india_import_parity"]["customs_duty_inr_kg"] > 0

        # 3. Agrocel Realization
        assert outcome["agrocel_realization"]["contemporary_inr_kg"] > 0
        assert outcome["agrocel_realization"]["cutoff_inr_kg"] > 0

        # 4. Pricing Headroom
        assert outcome["pricing_headroom"]["contemporary_headroom_inr_kg"] > 0
        assert outcome["pricing_headroom"]["cushion_status"] == "STRONG"

        # 5. Market Position
        assert "SUBSTANTIAL_DOMESTIC_DISCOUNT" in outcome["market_position"]["position_tag"]

        # 6. Pricing Implications
        assert outcome["pricing_implications"]["import_threat_level"] == "LOW"
        assert len(outcome["pricing_implications"]["uncertainty_and_risks"]) >= 3

        # 7. Recommended Action
        corridor = outcome["recommended_action"]["defensible_price_corridor"]
        assert corridor["floor_inr_kg"] <= corridor["target_inr_kg"] <= corridor["ceiling_inr_kg"]
        assert corridor["ceiling_inr_kg"] < outcome["india_import_parity"]["true_landed_parity_inr_kg"]
        assert outcome["recommended_action"]["confidence_level"] == "HIGH"
    finally:
        db.close()

def test_api_pricing_decision_outcome_endpoint():
    """Tests GET /api/pricing/decision-outcome via FastAPI TestClient."""
    response = client.get("/api/pricing/decision-outcome")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "success"
    assert "market_benchmark" in data
    assert "india_import_parity" in data
    assert "agrocel_realization" in data
    assert "pricing_headroom" in data
    assert "market_position" in data
    assert "pricing_implications" in data
    assert "recommended_action" in data

def test_api_arbitrage_cockpit_endpoint():
    """Tests GET /api/pricing/arbitrage-cockpit with contemporary matching."""
    response = client.get("/api/pricing/arbitrage-cockpit")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "success"
    assert data["baseline_parameters"]["latest_cif_usd_mt"] == 3038.9
    assert data["baseline_parameters"]["agrocel_latest_realization_inr_kg"] == 195.7
    assert data["breakdown"]["true_landed_inr_kg"] == 288.73
    assert data["negotiation_corridor"]["current_headroom_inr_kg"] == 93.0
    assert data["negotiation_corridor"]["headroom_pct"] == 32.2

def test_api_pricing_landscape_endpoint():
    """Tests GET /api/pricing/landscape returns 5 benchmark comparisons."""
    response = client.get("/api/pricing/landscape")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "success"
    assert len(data["benchmarks"]) == 5
    ids = [b["id"] for b in data["benchmarks"]]
    assert "china_spot" in ids
    assert "india_import_landed" in ids
    assert "india_export_fob" in ids
    assert "agrocel_domestic" in ids
    assert "peer_merchant_export" in ids

def test_api_pricing_historical_context_endpoint():
    """Tests GET /api/pricing/historical-context returns supercycle analytics."""
    response = client.get("/api/pricing/historical-context")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "success"
    assert len(data["monthly_series"]) >= 50
    stats = data["cycle_statistics"]
    assert stats["all_time_peak_usd_mt"] > 10000.0
    assert stats["cycle_trough_usd_mt"] < 2500.0
    assert stats["recovery_from_trough_pct"] > 0

def test_api_pricing_drivers_endpoint():
    """Tests GET /api/pricing/drivers returns structured supply/demand events."""
    response = client.get("/api/pricing/drivers")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "success"
    assert data["total_drivers"] > 0
    assert len(data["drivers"]) > 0
    first = data["drivers"][0]
    assert "title" in first
    assert "pricing_direction" in first
    assert "verification_status" in first

def test_api_pricing_scenarios_endpoint():
    """Tests GET /api/pricing/scenarios returns 4 commercial scenarios."""
    response = client.get("/api/pricing/scenarios")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "success"
    assert len(data["scenarios"]) == 4
    sc_ids = [s["id"] for s in data["scenarios"]]
    assert "base_case" in sc_ids
    assert "winter_tightening" in sc_ids
    assert "supply_recovery" in sc_ids
    assert "demand_weakening" in sc_ids
    for s in data["scenarios"]:
        assert s["target_floor_inr_kg"] <= s["target_contract_inr_kg"] <= s["target_ceiling_inr_kg"]
        assert s["cushion_preserved_inr_kg"] > 0

# Pricing Intelligence API & Component Dependency Mapping

**Agrocel Market Intelligence Platform (`Agrocel/Agrocel-Market-Intelligence`)**  
**Role:** Senior Full-Stack Engineer & Database Architect  
**Audit Date:** 23 November 2026  
**Status:** 100% OPERATIONAL & VERIFIED

---

## 1. End-to-End Pricing Dependency Matrix

| Frontend Component | Metric / Visual Rendered | API Endpoint | Backend Function | Database Tables Accessed | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **ZONE 00: Pricing Decision** | 7-point decision synthesis, defensible corridor meter, commercial governance rule | `GET /api/pricing/decision-outcome` | `get_pricing_decision_outcome()` | `trade_records`, `sales_records`, `market_prices` | **VERIFIED** (Dynamic) |
| **Zone 1: Domestic Cushion Card** | Domestic price cushion (₹/kg, $/MT, %), safe buffer tag | `GET /api/dashboard/bromine-overview` & `/api/pricing/arbitrage-cockpit` | `calculate_canonical_cushion()` | `trade_records`, `sales_records` | **VERIFIED** (Dynamic) |
| **Zone 1: Break-Even Import Card** | Break-even CIF price ($/MT), % distance to collapse, break-even FX | `GET /api/pricing/arbitrage-cockpit` | `calculate_break_even()` | `trade_records`, `sales_records` | **VERIFIED** (Dynamic) |
| **Zone 1: Benchmark Rank Card** | Comparative cost ranking vs China spot and import parity | `GET /api/dashboard/bromine-overview` | `get_price_benchmarks()` | `trade_records`, `sales_records`, `market_prices` | **VERIFIED** (Dynamic) |
| **Zone 1: Forward Outlook Card** | Directional forecast trend, model MAPE | `GET /api/dashboard/bromine-overview` | `get_persisted_forecast_run()` | `forecast_runs`, `trade_records` | **VERIFIED** (Dynamic) |
| **Zone 1: Benchmark Ladder** | Horizontal comparison bars (Landed, FOB, China, Agrocel) | `GET /api/dashboard/bromine-overview` | `get_price_benchmarks()` | `trade_records`, `sales_records`, `market_prices` | **VERIFIED** (Dynamic) |
| **Zone 2: Multi-Market Trajectory** | 4-series historical line chart (24 months) | `GET /api/dashboard/bromine-overview` | `get_price_benchmarks(frequency="monthly")` | `trade_records`, `sales_records`, `market_prices` | **VERIFIED** (Dynamic) |
| **Zone 2: Cushion History Bar** | Monthly spread cushion bars (green/red) + 12M stats chips | `GET /api/pricing/arbitrage-cockpit` | `_get_or_build_historical_baseline()` | `trade_records`, `sales_records` | **VERIFIED** (Dynamic) |
| **Zone 3: Landed Waterfall Chart** | Component-by-component stacked cost buildup | Derived from `calculate_landed_parity()` | `calculate_landed_parity()` | `trade_records`, statutory rates | **VERIFIED** (Dynamic) |
| **Zone 3: Sensitivity Simulator** | Real-time slider recalculations (CIF, FX, BCD, Freight) | `GET /api/pricing/arbitrage-cockpit?cif_usd_mt=...` | `get_arbitrage_cockpit_data()` | `trade_records`, `sales_records` | **VERIFIED** (Interactive) |
| **Zone 3: Statutory Audit Table** | Regulatory and commercial basis breakdown table | Derived from `calculate_landed_parity()` | `calculate_landed_parity()` | `trade_records`, statutory rates | **VERIFIED** (Dynamic) |
| **Zone 4: Forecast Trajectory** | Holt damped exponential smoothing line + 80%/95% bounds | `GET /api/market/forecast` & `/api/dashboard/bromine-overview` | `get_persisted_forecast_run()` | `forecast_runs`, `trade_records` | **VERIFIED** (Dynamic) |
| **Zone 4: Backtest Track Record** | Out-of-sample prediction vs actual declarations table | `GET /api/dashboard/bromine-overview` | `overview_engine.py` | `trade_records`, `forecast_runs` | **VERIFIED** (Dynamic) |
| **Zone 5: Commercial Drivers** | Curated intelligence feed with reliability grade badges | `GET /api/news/curated-feed` | `get_curated_news_feed()` | `news_articles`, `news_intelligence` | **VERIFIED** (Dynamic) |
| **Intelligence Status Strip** | Observation periods, dates, and statutory freshness chips | `GET /api/dashboard/bromine-overview` | `get_price_benchmarks()` | `trade_records`, `sales_records`, `market_prices` | **VERIFIED** (Dynamic) |

---

## 2. API Endpoint Response Contracts

### Endpoint 1: `GET /api/pricing/decision-outcome`
- **Controller:** `backend/app/main.py:290`
- **Service Function:** `backend/app/services/arbitrage_service.py:get_pricing_decision_outcome()`
- **Response Schema:**
  ```json
  {
    "status": "success",
    "reporting_cutoff": "2026-08-31",
    "common_reporting_period": "2026-02",
    "has_customs_lag": true,
    "customs_lag_explanation": "string",
    "market_benchmark": {
      "china_spot_usd_mt": 2980.0,
      "china_spot_inr_kg": 259.1,
      "as_of_date": "2026-08-28",
      "source": "string",
      "trend": "string"
    },
    "india_import_parity": {
      "cif_inbound_usd_mt": 3038.9,
      "assessed_cif_inr_kg": 262.11,
      "customs_duty_inr_kg": 21.62,
      "port_handling_inr_kg": 1.5,
      "inland_freight_inr_kg": 3.5,
      "true_landed_parity_inr_kg": 288.73,
      "true_landed_parity_usd_mt": 3347.6,
      "basis": "string"
    },
    "agrocel_realization": {
      "contemporary_period": "2026-02",
      "contemporary_inr_kg": 195.7,
      "contemporary_usd_mt": 2269.0,
      "cutoff_period": "2026-08",
      "cutoff_inr_kg": 223.5,
      "cutoff_usd_mt": 2570.4,
      "pricing_basis": "string"
    },
    "pricing_headroom": {
      "contemporary_headroom_inr_kg": 93.03,
      "contemporary_headroom_pct": 32.2,
      "cutoff_headroom_inr_kg": 65.23,
      "cutoff_headroom_pct": 22.6,
      "cushion_status": "STRONG",
      "break_even_cif_usd_mt": 2042.5,
      "pct_drop_to_breakeven": -32.8,
      "break_even_fx_rate": 57.97
    },
    "market_position": {
      "position_tag": "SUBSTANTIAL_DOMESTIC_DISCOUNT",
      "summary": "string",
      "comparison_basis": "string"
    },
    "pricing_implications": {
      "room_to_improve_realization": "string",
      "import_threat_level": "LOW",
      "import_threat_explanation": "string",
      "external_benchmark_trend": "FIRMING_STABILIZED",
      "external_benchmark_explanation": "string",
      "uncertainty_and_risks": ["string"]
    },
    "recommended_action": {
      "action_code": "DEFEND_BENCHMARK_AND_TARGET_SELECTIVE_INCREASE",
      "action_title": "string",
      "strategic_posture": "string",
      "defensible_price_corridor": {
        "floor_inr_kg": 223.5,
        "target_inr_kg": 245.0,
        "ceiling_inr_kg": 273.7,
        "floor_inr_mt": 223500,
        "target_inr_mt": 245000,
        "ceiling_inr_mt": 273700,
        "preserves_cushion_inr_kg": 43.7,
        "preserves_cushion_pct": 15.1
      },
      "business_rationale": "string",
      "confidence_level": "HIGH",
      "governance_rule": "string"
    }
  }
  ```

---

### Endpoint 2: `GET /api/pricing/arbitrage-cockpit`
- **Controller:** `backend/app/main.py:265`
- **Query Parameters:**
  - `cif_usd_mt` (float, optional)
  - `fx_rate` (float, optional)
  - `bcd_pct` (float, optional)
  - `port_handling_inr_kg` (float, optional)
  - `inland_freight_inr_kg` (float, optional)
- **Response Schema:**
  - `baseline_parameters`: `latest_cif_usd_mt`, `current_fx_rate`, `agrocel_latest_realization_inr_kg`
  - `simulation_parameters`: active slider inputs
  - `breakdown`: `assessed_cif_inr_kg`, `customs_duty_inr_kg`, `port_handling_inr_kg`, `inland_freight_inr_kg`, `true_landed_inr_kg`, `true_landed_usd_mt`
  - `negotiation_corridor`: `ceiling_price_inr_kg`, `target_price_inr_kg`, `floor_price_inr_kg`, `current_headroom_inr_kg`, `headroom_pct`, `recommendation_badge`
  - `canonical_cushion`: Single canonical cushion structure
  - `breakeven`: Inversion metrics (`cif_usd_mt`, `cif_distance_pct`, `fx_inr_usd`)
  - `stats_12m`: `spread_current`, `spread_12m_min`, `spread_12m_max`, `spread_12m_avg`
  - `historical_spread_series`: Array of monthly spread points

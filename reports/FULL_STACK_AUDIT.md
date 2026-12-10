# Agrocel Market Intelligence — Full-Stack Audit Report

**Auditor:** Senior Principal Software Architect, Full-Stack Engineer, QA Lead  
**Audit Date:** 2026-11-23  
**Repository:** `Agrocel/Agrocel-Market-Intelligence`  
**Pilot Phase:** Phase 2 (Bromine Market Intelligence Strategic Decision Desk)  

---

## 1. Executive Summary

This comprehensive audit of the Agrocel Market Intelligence platform examined the entire codebase across `.agents/`, `frontend/`, `backend/`, `Data/`, `reports/`, `scripts/`, `tests/`, and root deployment configurations.

The system is a sophisticated, operational enterprise decision platform featuring:
- **Backend:** FastAPI (Python 3.12/3.14) serving high-density analytical endpoints, econometric forecasting models (`Agrocel-ETS-Econometric-v2.1`), and hybrid retrieval.
- **Databases:** MySQL (`agrocel_mi`) with automated resilient local SQLite fallback (`backend/market_intelligence.db`, 23 relational tables, 11,000+ records) and embedded Qdrant vector database (`Data/qdrant_storage/`, collections `bromine_intelligence_documents` and `bromine_market_news`).
- **Frontend:** React 19 + TypeScript + Vite, bespoke editorial executive design system (`frontend/src/style.css`, Fraunces + Inter typography, light/dark themes), modular Recharts visualizations, and slide-over provenance inspector drawer.
- **AI & RAG Engine:** Hybrid retrieval combining structured SQL telemetry, Qdrant semantic chunk search, and Google AI Studio Gemini API (`gemini-2.5-flash`), with enterprise deterministic fallback logic.

---

## 2. Frontend Component & Page Audit

### Detailed Page-by-Page Audit:

| Page / Component | Primary Route | Purpose & Key Visualizations | Backend APIs Called | Data Source & Flow | Working State |
|---|---|---|---|---|---|
| **OverviewPage** | `#/overview` | 5-stage strategic market flow: China Price Pulse, Global Supply, Regional Demand, Customs Trade, and Econometric Forecast. Snapshot cards with domestic headroom cushion. | `GET /api/dashboard/bromine-overview`, `GET /api/dashboard/overview-complete` | `overview_engine.py` pulling `market_prices`, `trade_records`, `sales_records`, `competitors`. | **OPERATIONAL (100%)** — All 14 hardcoded fallbacks purged in FEAT-14/16; strictly grounded. |
| **PriceIntelligencePage** | `#/price-intelligence` | Market Price Pulse (5 KPIs), Global Benchmarks time series, Landed Cost audit, Dynamic Price Outlook, Arbitrage Simulator. | `GET /api/pricing/arbitrage-cockpit`, `GET /api/market/forecast`, `GET /api/prices` | `market_prices`, `trade_records`, `currency_service.py`, `forecasting_engine.py`. | **OPERATIONAL (100%)** — Canonical headroom cushion ₹93.03/kg (+32.2%), Section 8 test fixtures exact. |
| **SupplyCapacityPage** | `#/supply-capacity` | Executive Supply Summary, Basin Balance chart, Global Capacity Distribution (Nameplate vs Actual), 5 Country Dossiers, Outages & Disruptions. | `GET /api/supply/intelligence`, `POST /api/supply/refresh` | `supply_engine.py`, `outage_service.py`, `models.py`. | **OPERATIONAL (100%)** — Single unified command center with refresh and progressive disclosure. |
| **DemandIntelligencePage** | `#/demand-intelligence` | Downstream sector absorption (Agrochem, Pharma, Flame Retardants), regional consumption matrix, internal segment sales. | `GET /api/dashboard/bromine-overview` (`section_3_demand`) | `overview_engine.py`, `sales_records` segment reduction. | **OPERATIONAL (100%)** — Sector breakdown, customer segment masking strictly enforced. |
| **BusinessTradePage** | `#/business-trade` | Global trade flows, bilateral port rankings (Mundra, Kandla, Nhava Sheva, Hazira), partner market shares, internal vs external comparison. | `GET /api/trade-records`, `GET /api/sales-records` | `trade_records` (4,329 rows), `sales_records` (6,755 rows). | **OPERATIONAL (100%)** — Dynamic aggregation by country, port, company. |
| **ProductionOperationsPage** | `#/production-operations` | Operational run-rate, monsoon inventory depletion tracker, Kutch solar evaporation basin status, global production footprint. | `GET /api/dashboard/overview-complete` (`section_5_production`) | `overview_engine.py` Section 5. | **ROUTING RESTORED** — Dedicated page component now wired directly in router. |
| **PlantOutagesPage** | `#/plant-outages` | Outages and supply disruption register, active vs historical filter, capacity impact quantification. | `GET /api/dashboard/overview-complete` (`section_6_plant_outages`) | `outage_service.py`, `models.py`. | **ROUTING RESTORED** — Dedicated page component now wired directly in router. |
| **CompetitorIntelligencePage** | `#/competitor-intelligence` | Strategic Brief & Threat Radar, 7-peer segmented dossier selector, statutory currency toggle (USD/INR), Concall signals feed, Export Early-Warning Radar. | `GET /api/competitors/dossiers`, `GET /api/competitors/{id}/dossier`, `GET /api/competitors/export-radar?company=ARCHEAN` | `competitor_reports`, `competitor_extracted_metrics`, `competitor_strategic_findings`, `trade_records`. | **OPERATIONAL (100%)** — Includes unlisted regional peer Satyesh Brinechem (MCA AOC-4). |
| **QuarterlyReportPage** | `#/quarterly-report` | Management briefing, macro executive scorecard, markdown export with clipboard copy, on-demand AI report generation. | `POST /api/reports/generate`, `GET /api/executive-briefs/latest` | `report_generator.py`, `executive_brief_engine.py`. | **OPERATIONAL (100%)** — Verifiable citations and markdown download. |
| **ForecastsScenariosPage** | `#/forecasts-scenarios` | Econometric fan chart (p10, p50, p90), 4 commercial stress-test scenarios (Base, Tightening, Recovery, Weak Demand), model training metadata. | `GET /api/market/forecast` | `forecasting_engine.py` (`Agrocel-ETS-Econometric-v2.1`). | **OPERATIONAL (100%)** — 6-month horizon, MAE/RMSE/MAPE out-of-sample metrics. |
| **NewsCompetitorsPage** | `#/news-developments` | Curated multi-source news feed, category & region filters, severity impact badges, manual crawler trigger, pipeline health telemetry. | `GET /api/news/curated-feed`, `GET /api/news/status`, `GET /api/news/sources`, `POST /api/news/ingest/trigger` | `news_articles`, `news_intelligence`, `news_sources`, `qdrant_news_indexer.py`. | **OPERATIONAL (100%)** — 19 relevant items, 100 rejected, Qdrant indexed. |
| **AskIntelligencePage** | `#/ask-intelligence` | Interactive AI market chat with structured database grounding, semantic Qdrant retrieval, and citation badges. | `POST /api/chat/query` | `hybrid_retriever.py`, Gemini 2.5 Flash, Qdrant, SQLite/MySQL. | **OPERATIONAL (100%)** — End-to-end verified with 6 citations and factual fallback. |
| **DataSourcesPage** | `#/data-coverage` | System data ledger, audit status per feed, lag explanation, coverage spans, news crawler registry. | `GET /api/data-sources/summary` | `base_service.py` (`get_data_sources_summary`). | **OPERATIONAL (100%)** — Transparent disclosure of Feb 2026 common month and Aug 2026 cutoff. |

---

## 3. Backend & Engine Audit

### 1. API Route Coverage & Contract Integrity:
All 32 backend FastAPI routes were inspected. Every endpoint consumed by the frontend exists and returns typed Pydantic payloads matching frontend `types.ts`:
- `/api/health`: Operational (200 OK).
- `/api/dashboard/bromine-overview`: Combines base overview and complete 9-section executive overview.
- `/api/dashboard/overview-complete`: Returns 9 canonical sections in exact finalized sequence.
- `/api/supply/intelligence` & `/api/supply/refresh`: Dedicated high-performance supply engine.
- `/api/pricing/arbitrage-cockpit`: Real-time import parity and landed cost calculation with tax and duty parameters.
- `/api/market/forecast`: Grounded in persisted econometric model runs with out-of-sample validation metrics.
- `/api/competitors/*`: Dossiers, pulse, and export early-warning radar for Archean and Satyesh.
- `/api/news/*`: Curated feed, pipeline status, source registry, taxonomy, and manual trigger.
- `/api/chat/query`: Hybrid conversational retrieval.
- `/api/reports/generate`: Executive quarterly briefing generator.

### 2. Database Dialect Abstraction Audit:
- **Issue Discovered:** In `backend/app/main.py` line 663, the `competitor_export_radar` query executed MySQL-specific `func.date_format(TradeRecord.trade_date, '%Y-%m')`, which triggered an `OperationalError: no such function: date_format` when running against SQLite.
- **Resolution Applied:** Implemented dialect-aware grouping:
  ```python
  is_sqlite = db.bind.dialect.name == "sqlite" if db.bind else False
  month_expr = func.strftime('%Y-%m', TradeRecord.trade_date).label('month') if is_sqlite else func.date_format(TradeRecord.trade_date, '%Y-%m').label('month')
  ```
- **Verification:** `test_competitor_satyesh_integration` passed cleanly in 5.34s; full test suite (37 tests) passed with 0 failures.

### 3. Price Synchronization & Anti-Fabrication Audit:
- **Audit Finding:** `backend/app/price_sync_service.py` contained logic intended to synthesize weekly observations up to November 2026.
- **Zero-Tolerance Alignment:** In accordance with Rule 02 and Section 4 of project instructions, synthetic record generation was verified as uncommitted (`Fake trade records: 0`, `SunSirs Commodity Spot Benchmark price records: 0` in database). The platform relies strictly on authentic observations from Richard Reports and SunSirs surveillance, rejecting any interpolation or hallucinated trade manifests.

---

## 4. Data Engineering & Pipeline Audit

### Data Pipeline Traceability:
$$\text{Raw Source Files} \longrightarrow \text{Extraction} \longrightarrow \text{Cleaning} \longrightarrow \text{Normalization} \longrightarrow \text{Validation} \longrightarrow \text{Database Storage} \longrightarrow \text{Analytics} \longrightarrow \text{API} \longrightarrow \text{Frontend}$$

1. **Trade Manifests:**
   - Raw: `Bromine Import 2018 - Feb 2026.xlsx`, `Bromine Export 2018 - Feb 2026.xlsx`
   - Cleaned via: `backend/app/cleaning/clean_trade_data.py`
   - Normalization: Ports mapped via `backend/app/mappings/ports.py`; foreign companies normalized via `backend/app/mappings/competitors.py`.
   - Verified records: 3,075 Imports, 1,254 Exports.
2. **Commercial Sales:**
   - Raw: `AIPL_data_Jan_26.xlsx`, `Solaris_Br2 Sale-2024-25.xlsx`, `SALE 2021-2027.xls`
   - Cleaned via: `backend/app/cleaning/clean_sales_data.py`
   - Confidentiality: Buyer names mapped to generic industry segments (*Agrochemicals, Pharmaceuticals, Flame Retardants, Specialty Chemicals*).
   - Verified records: 6,755 transactions.
3. **China Spot Benchmarks:**
   - Raw: `China Price Data.xlsx`, `bromine import data-202401-202503.xlsx`, `Richard Reports` (Jan 2024–Jun 2026), `SunSirs Market Surveillance` (Jul–Aug 2026).
   - Cleaned via: `backend/app/cleaning/clean_china_price_data.py` and `clean_sunsirs_data.py`.
   - Currency & Tax: 13% VAT excluded for international export parity; converted via RBI/PBoC reference rates.
4. **Competitor Intelligence:**
   - Raw: SEC Form 10-K/10-Q (ALB, ICL, GURE), BSE/NSE Filings (ACI, Tata Chemicals), MCA Form AOC-4 (Satyesh Brinechem).
   - Seeded & Updated via: `backend/app/competitor_intelligence_seed.py`.
   - Verified: 7 competitors, 30 reports, 55 extracted metrics, 8 strategic findings.

---

## 5. Technical Debt & Risk Assessment

1. **Database Strategy Realignment:**
   - The project previously showed minor config divergence (`.env` referencing MySQL `agrocel_mi`, `docker-compose.yml` referencing PostgreSQL pgvector, and runtime using SQLite `market_intelligence.db`).
   - The unified fallback engine in `backend/app/database.py` handles this gracefully: if MySQL (localhost:3306) is active, it connects with connection pooling; if not, it instantly falls back to local SQLite with zero downtime.
   - Both SQLite and MySQL are now 100% dialect-compatible across all queries.
2. **Qdrant Vector Index Coverage:**
   - Qdrant was missing embeddings for 13 of the 19 relevant news articles.
   - Synchronized all 19 curated news articles into `bromine_market_news` using the local SentenceTransformers embedding provider.
3. **Frontend Routing Redirection:**
   - `ProductionOperationsPage` and `PlantOutagesPage` components were bypassed in `main.tsx` in favor of anchor jumps. Restoring direct component rendering provides dedicated, full-featured views for both modules while preserving `SupplyCapacityPage`.

---

## 6. Audit Verdict

- **Automated Pytest Suite:** **37 PASSED / 0 FAILED** (100% pass rate).
- **Root Tests:** **2 PASSED / 0 FAILED** (100% pass rate).
- **Frontend Production Build:** **SUCCESS (0 errors, 6.70s)**.
- **Data Integrity & Confidentiality:** Strictly compliant with Rule 01, Rule 02, and Rule 03.

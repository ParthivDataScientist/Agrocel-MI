# Agrocel Market Intelligence — Application Architecture Map

**Document Version:** 2.0 (Post-Audit Baseline)  
**Target Reporting Cutoff:** 31 August 2026  
**Auditor / Lead Architect:** Senior Principal Software Architect  

---

## 1. High-Level System Architecture

The platform architecture follows a decoupled, service-oriented full-stack design optimized for executive decision-making, high-density analytical dashboards, and grounded AI retrieval.

```
┌────────────────────────────────────────────────────────────────────────────┐
│                  EXECUTIVE FRONTEND (React 19 + TypeScript)                │
│   Hash-based Router ── Executive Header ── Bespoke Editorial CSS (Fraunces) │
│                                                                            │
│  [Overview]   [Pricing]   [Supply]   [Demand]   [Trade]   [Competitors]     │
│  [Production] [Outages]   [Reports]  [Forecast] [News]    [Ask Intel / Chat]│
└─────────────────────────────────────┬──────────────────────────────────────┘
                                      │ REST API (JSON) via api.ts
                                      ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                        FASTAPI BACKEND SERVICE (:8000)                     │
│                                                                            │
│  ┌───────────────────────┐  ┌───────────────────────┐  ┌────────────────┐  │
│  │   Executive Engines   │  │   Analytical Modules  │  │   AI & RAG     │  │
│  │ • overview_engine.py  │  │ • supply_engine.py    │  │ • hybrid_      │  │
│  │ • base_service.py     │  │ • forecasting_engine  │  │   retriever.py │  │
│  │ • currency_service.py │  │ • outage_service.py   │  │ • Gemini Flash │  │
│  │ • competitor_service  │  │ • report_generator    │  │ • Citations    │  │
│  └───────────┬───────────┘  └───────────┬───────────┘  └───────┬────────┘  │
│              │                          │                      │           │
│              ▼                          ▼                      │           │
│  ┌──────────────────────────────────────────────────┐          │           │
│  │      SQLAlchemy ORM & Dialect Agnostic Layer     │          │           │
│  └──────────────────────────┬───────────────────────┘          │           │
└─────────────────────────────┼──────────────────────────────────┼───────────┘
                              │                                  │
         ┌────────────────────┴───────────────┐                  │ Embeddings
         ▼                                    ▼                  ▼ (Local/API)
┌──────────────────────────────┐  ┌──────────────────────────────────────────┐
│   PRIMARY RELATIONAL STORE   │  │           EMBEDDED QDRANT STORE          │
│ • MySQL (localhost:3306)     │  │  Data/qdrant_storage/                    │
│   OR Local SQLite Fallback   │  │  • bromine_intelligence_documents       │
│   (market_intelligence.db)   │  │  • bromine_market_news                   │
│   23 Tables, 11,000+ Records │  │  Semantic search, RAG chunk retrieval   │
└──────────────────────────────┘  └──────────────────────────────────────────┘
```

---

## 2. Page-by-Page API Dependency Matrix

| Frontend Page Component | Route Path | Backend API Endpoints | Underlying Service / Engine | Database Entities Accessed |
|---|---|---|---|---|
| `OverviewPage.tsx` | `#/overview` | `GET /api/dashboard/bromine-overview`<br>`GET /api/dashboard/overview-complete` | `backend/app/overview_engine.py`<br>`backend/app/services/base_service.py` | `MarketPrice`, `TradeRecord`, `SalesRecord`, `Competitor`, `IntelligenceItem` |
| `PriceIntelligencePage.tsx` | `#/price-intelligence` | `GET /api/pricing/arbitrage-cockpit`<br>`GET /api/market/forecast`<br>`GET /api/prices` | `backend/app/main.py`<br>`backend/app/services/forecasting_engine.py`<br>`backend/app/services/currency_service.py` | `MarketPrice`, `TradeRecord`, `SalesRecord` |
| `SupplyCapacityPage.tsx` | `#/supply-capacity` | `GET /api/supply/intelligence`<br>`POST /api/supply/refresh` | `backend/app/supply_engine.py`<br>`backend/app/services/outage_service.py` | `Geography`, `Product`, `NewsArticle`, `IntelligenceItem` |
| `DemandIntelligencePage.tsx` | `#/demand-intelligence` | `GET /api/dashboard/overview-complete` | `backend/app/overview_engine.py` (`section_3_demand`) | `SalesRecord` (segment aggregation), `TradeRecord` |
| `BusinessTradePage.tsx` | `#/business-trade` | `GET /api/trade-records`<br>`GET /api/sales-records` | `backend/app/main.py` (`trade_records`, `sales_records`) | `TradeRecord` (4,329 rows), `SalesRecord` (6,755 rows) |
| `ProductionOperationsPage.tsx` | `#/production-operations` | `GET /api/dashboard/overview-complete` | `backend/app/overview_engine.py` (`section_5_production`) | `SalesRecord`, Kutch solar basin operational registers |
| `PlantOutagesPage.tsx` | `#/plant-outages` | `GET /api/dashboard/overview-complete` | `backend/app/services/outage_service.py` | `outage_service.VERIFIED_OUTAGES_REGISTER` |
| `CompetitorIntelligencePage.tsx` | `#/competitor-intelligence` | `GET /api/competitors/dossiers`<br>`GET /api/competitors/{id}/dossier`<br>`GET /api/competitors/export-radar` | `backend/app/main.py`<br>`backend/app/services/competitor_service.py` | `Competitor`, `CompetitorReport`, `CompetitorExtractedMetric`, `CompetitorStrategicFinding`, `TradeRecord` |
| `QuarterlyReportPage.tsx` | `#/quarterly-report` | `POST /api/reports/generate`<br>`GET /api/executive-briefs/latest` | `backend/app/retrieval/report_generator.py`<br>`backend/app/weekly_workflow.py` | `ExecutiveBrief`, `ExecutiveBriefSection`, `ExecutiveBriefCitation` |
| `ForecastsScenariosPage.tsx` | `#/forecasts-scenarios` | `GET /api/market/forecast` | `backend/app/services/forecasting_engine.py` | `TradeRecord` (historical CIF series), persisted model runs |
| `NewsCompetitorsPage.tsx` | `#/news-developments` | `GET /api/news/curated-feed`<br>`GET /api/news/status`<br>`GET /api/news/sources`<br>`POST /api/news/ingest/trigger` | `backend/app/news/pipeline.py`<br>`backend/app/news/registry.py`<br>`backend/app/news/scheduler.py` | `NewsArticle`, `NewsIntelligence`, `NewsSource`, `NewsIngestionRun`, Qdrant `bromine_market_news` |
| `AskIntelligencePage.tsx` | `#/ask-intelligence` | `POST /api/chat/query` | `backend/app/retrieval/hybrid_retriever.py` | Full multi-table SQL telemetry, Qdrant semantic collections, Gemini Flash |
| `DataSourcesPage.tsx` | `#/data-coverage` | `GET /api/data-sources/summary` | `backend/app/services/base_service.py` | Database table metadata, record counts, date boundaries, audit statuses |

---

## 3. Database Schema & Relational Map

The relational layer consists of 23 tables structured into 5 core business domains:

1. **Core Master & Geographic Catalog:**
   - `products`: Product hierarchy (Bromine, derivatives, codes).
   - `geographies`: Primary producing and importing nations.
   - `competitors`: Public and private peers (Albemarle, ICL, Archean, Gulf Resources, Lanxess, Satyesh Brinechem).

2. **Market & Commercial Transactions:**
   - `market_prices`: China SunSirs spot prices, Richard Reports benchmarks.
   - `trade_records`: Customs export and import manifests (DGCIS / ICEGATE).
   - `sales_records`: Internal Agrocel ERP domestic sales (AIPL and Solaris).
   - `competitor_stock_prices`: Daily closing equity quotes for listed peers (ACI, Tata Chemicals).

3. **Peer Disclosures & Strategic Intelligence:**
   - `competitor_reports`: Form 10-K, 10-Q, 6-K, annual reports, MCA Form AOC-4 balance sheets.
   - `competitor_extracted_metrics`: Segment revenues, sales volumes, realized prices, EBITDA margins, capacity utilization.
   - `competitor_strategic_findings`: Verified quotes from concall transcripts, management commentary, and Agrocel commercial takeaways.

4. **Multi-Source News & Event Surveillance:**
   - `news_sources`: Registry of RSS feeds, GDELT queries, and industry publishers with reliability ratings and fetch frequencies.
   - `news_articles`: Raw ingested items with deduplication hashes and relevance scores.
   - `news_intelligence`: Structured AI-extracted intelligence tags, event categories, and severity ratings.
   - `news_ingestion_runs`: Audit trail for automated crawler executions.

5. **Executive Governance & Audit Trail:**
   - `executive_briefs`, `executive_brief_sections`, `executive_brief_citations`: Weekly executive briefing snapshots.
   - `source_documents`, `document_chunks`: Unstructured PDF/Word report repository with chunk embeddings.
   - `ingestion_runs`, `ingestion_errors`: Comprehensive ETL operational logging.

---

## 4. Ingestion & AI Retrieval Pipeline

### A. Data Ingestion Architecture:
```
[Raw Files & Feeds]
  ├─ Customs Port Manifests (Excel) ──────► clean_trade_data.py ──────► trade_records
  ├─ Agrocel ERP Sales (Excel/XLS) ──────► clean_sales_data.py ──────► sales_records (Customer Masked)
  ├─ Richard Reports & SunSirs ──────────► clean_china_prices.py ────► market_prices (13% VAT Excluded)
  ├─ Competitor Regulatory Filings ──────► competitor_seed.py ───────► competitor_reports / metrics
  └─ RSS & GDELT News Feeds ─────────────► news/pipeline.py ─────────► news_articles & Qdrant vectors
```

### B. Hybrid Conversational Retrieval Architecture:
```
User Query (e.g. "Bromine market situation & Agrocel realization")
       │
       ▼
[hybrid_retriever.py]
  ├─► 1. SQL Fact Gatherer: Executes targeted aggregations for prices, exports, imports, sales
  ├─► 2. Semantic Searcher: Vector search against Qdrant collections (documents & curated news)
  ├─► 3. Catalog Citations: Builds verified provenance list with reliability grades
  │
  ▼
[Evidence Bundle Assembly]
  │
  ├─► IF Gemini API Key Available:
  │     Sends system instruction & evidence JSON to Gemini 2.5 Flash
  │     Returns grounded executive markdown synthesis with structured headings
  │
  └─► IF Gemini Offline / Rate Limited / Missing Key:
        Executes deterministic enterprise intelligence synthesis
        Grounded strictly in exact SQL metrics, zero fabricated numbers
```

---

## 5. Background Schedulers & Lifecycles

- **News Crawler Scheduler (`backend/app/news/scheduler.py`):**
  - Runs in background thread via Python `threading.Thread`.
  - Configured to trigger automated pipeline runs every 180 minutes.
  - Automatically started during FastAPI boot event (`@app.on_event("startup")` / lifespan handler) and gracefully stopped on shutdown.
- **Port Releaser (`run_app.py`):**
  - Cross-platform port cleanup terminates stale orphan PIDs on ports 8000 (FastAPI) and 5173 (Vite).
  - Handles SIGINT / SIGTERM with unified process termination.

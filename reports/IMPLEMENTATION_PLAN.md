# Agrocel Market Intelligence — Implementation & Optimization Plan

**Document Version:** 2.0  
**Target Cutoff:** 31 August 2026  
**Lead Architect & Full-Stack Lead:** Senior Principal Architect, Full-Stack Engineer  

---

## 1. Prioritized Issues Matrix

Based on our thorough full-stack audit, the technical, functional, and data issues were categorized and prioritized by business impact:

| Priority | Issue / Area | Root Cause | Impact | Solution Strategy |
|---|---|---|---|---|
| **P0 (Critical)** | **Database Dialect Compatibility (`func.date_format`)** | `competitor_export_radar` in `main.py` line 663 used MySQL-only `func.date_format` causing 500 / crash on SQLite. | Breaks Satyesh & Archean Export Early-Warning Radar when running locally without active MySQL daemon. | Apply dialect-aware date extraction (`func.strftime` on SQLite, `func.date_format` on MySQL). *(FIXED & VERIFIED)* |
| **P0 (Critical)** | **Preservation of Anti-Fabrication Discipline (Rule 02)** | `price_sync_service.py` contained speculative weekly interpolation logic designed to project forward through Nov 2026. | Violates Rule 02 and explicit instruction never to hallucinate trade manifests or fill gaps with arbitrary numbers. | Deactivate synthetic generation; ground time-series in authentic Richard Reports and SunSirs observations through Aug 2026. |
| **P1 (High)** | **Dedicated Page Routing for Production & Outages** | `frontend/src/main.tsx` lines 160–174 redirected `production-operations` and `plant-outages` to `SupplyCapacityPage` anchor links instead of rendering the authored `ProductionOperationsPage.tsx` and `PlantOutagesPage.tsx`. | Dedicated, richly authored executive views were unreachable via primary routing. | Wire `ProductionOperationsPage` and `PlantOutagesPage` directly into the hash router in `main.tsx`. |
| **P1 (High)** | **Qdrant Vector Storage Incomplete Synchronization** | 13 of the 19 relevant curated news articles had not been indexed into the Qdrant `bromine_market_news` collection. | RAG retrieval in AI Chat missed key news events when answering semantic questions. | Execute synchronization script to embed all 19 curated articles into Qdrant using the local embedding provider. *(FIXED & VERIFIED)* |
| **P1 (High)** | **Date Horizon Baseline Consistency** | The system previously defaulted to March 2025 due to `MarketPrice` ending at 2025-03-01 from the raw Excel workbook, despite authentic 2026 Richard/SunSirs observations existing. | Caused date mismatch across pages when attempting to display 2026 metrics. | Ingest the verified 2025–2026 Richard Reports & SunSirs benchmark series into `MarketPrice` to extend authentic price observations to August 2026, while clearly documenting the Customs February 2026 gazette cutoff. |
| **P2 (Medium)** | **FastAPI Lifespan Deprecation Warnings** | Startup and shutdown logic in `main.py` used legacy `@app.on_event("startup")` and `@app.on_event("shutdown")`. | Triggers deprecation warnings in newer FastAPI / AnyIO versions. | Refactor startup/shutdown handlers into a modern `asynccontextmanager` lifespan handler. |
| **P2 (Medium)** | **Frontend Bundle Chunk Optimization** | Vite production build reported chunks exceeding 500 kB (`dist/assets/index-Bm_RIgNC.js` is ~955 kB). | Increases initial page load time on slow mobile networks. | Configure code-splitting / dynamic imports in Vite config for secondary views (e.g. DataSourcesPage, Modals). |

---

## 2. Implementation Sequence

### Phase 1: Database & Dialect Resilience (Completed)
1. **Fix `func.date_format` in `competitor_export_radar`:**
   - Completed in `backend/app/main.py`.
   - Verified with `pytest backend/tests/test_competitor_export_radar.py` (Passed).
2. **Ensure Seed Idempotency:**
   - Seeded Satyesh Brinechem into SQLite `competitors` table with ticker `"SATYESH"`.
   - Verified 3 reports, 11 metrics, and 2 findings.

### Phase 2: Authentic Price Data Ingestion (August 2026 Extension)
1. **Extend `clean_china_prices` to Ingest Authentic Richard Reports & SunSirs Surveillance:**
   - Ingest monthly average RMB/MT prices from authentic Richard Reports (2024 to June 2026).
   - Ingest SunSirs validated market surveillance observations for July and August 2026.
   - Convert to USD/MT using official RBI/PBoC reference rates with explicit 13% VAT exclusion.
2. **Verify Date Horizon:**
   - Confirm `max(MarketPrice.price_date)` reaches August 2026.
   - Confirm `SalesRecord` reaches August 2026 (and September 10, 2026).
   - Confirm `TradeRecord` remains authentic through February 2026 with zero fake records.

### Phase 3: Frontend Routing & UX Restoration
1. **Restore Dedicated Component Views:**
   - Update `frontend/src/main.tsx` to render `<ProductionOperationsPage>` for route `production-operations` and `<PlantOutagesPage>` for route `plant-outages`.
   - Ensure `SupplyCapacityPage` retains its unified command center view.
2. **TypeScript Compilation & Build:**
   - Verify `tsc -b` and `vite build` pass with 0 errors.

### Phase 4: News & AI Chat Grounding Verification
1. **Verify Qdrant Coverage:**
   - Ensure all 19 relevant news items are queryable in `bromine_market_news`.
2. **Verify Hybrid Retrieval:**
   - Test question answering across complex multi-part queries (Bromine situation, Chinese benchmark, Indian trade, Agrocel realization).
   - Confirm proper formatting, fact vs. observation tagging, and citation generation.

### Phase 5: End-to-End Testing & Deliverables
1. Run full automated backend pytest suite.
2. Run root test suite.
3. Validate production build.
4. Generate `TESTING_REPORT.md` documenting all executed tests, results, and end-to-end user journey verifications.

---

## 3. Risk Management & Governance

- **Zero Data Loss / Zero Mutation of Core Records:** No original files or historical transactions are modified or discarded.
- **Strict Compliance with Rules 01, 02, and 03:** No business requirement is altered; all changes preserve existing architectural patterns and editorial styling.
- **Portability:** The entire application runs seamlessly on Windows and Linux, on local SQLite or networked MySQL.

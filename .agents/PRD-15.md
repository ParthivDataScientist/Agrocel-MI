# PRD-15 (Proposal): Server-Side Summary Endpoint for Executive Overview

**Target:** Backend API & Frontend Data Fetching (`backend/app/main.py`, `frontend/src/api.ts`)  
**Status:** PROPOSED (Out of Scope for FEAT-14 implementation; for PO consideration)  
**Priority:** P1 (Performance Optimization)  
**Author:** Multi-Agent Team (Business Strategist / Architect)

---

### 1. Problem Statement
In `frontend/src/api.ts`, the `getDashboard()` function currently queries:
- `/prices?limit=5000` (~5,000 rows)
- `/trade-records?limit=10000` (~10,000 rows)
- `/sales-records?limit=10000` (~10,000 rows)

Total: **~25,000 raw transaction rows** (~5–10 MB of JSON transferred over the wire).
On the client side in `OverviewPage.tsx`, these 25,000 records are parsed simply to compute ~6 aggregate figures:
1. `totalSalesVolume` (sum of quantity_mt)
2. `totalTradeImports` (sum of import quantity_mt)
3. `importsByPartner` (top import partner country & volume)
4. `salesByMonth` (latest month sales volume)
5. `orderedPrices` (latest observation date)
6. `importRecords.length` (count of rows)

This creates:
- High client-side memory footprint on executive laptops and mobile browsers.
- Network transfer latency (500ms–2500ms depending on connection).
- Redundant JSON parsing and garbage collection on the browser main thread.

---

### 2. Proposed Architectural Solution
Introduce a lightweight server-side summary endpoint:
`GET /api/dashboard/overview-metrics-summary?range=all`

This endpoint will run database aggregation queries (`func.sum`, `func.count`, `group_by`) directly in MySQL/FastAPI, returning a compact JSON response (< 2 KB):
```json
{
  "total_sales_volume_mt": 48210.5,
  "total_import_volume_mt": 36420.0,
  "loaded_import_records_count": 1420,
  "top_import_partner": {
    "country": "Jordan",
    "volume_mt": 18210.0,
    "share_pct": 50.0
  },
  "latest_price_date": "2026-03-28",
  "monthly_sales_trend": [ ... ]
}
```

---

### 3. Benefits
1. **Payload Reduction:** Eliminates 25,000 rows from initial overview load (~99.8% bandwidth reduction).
2. **Instant TTI:** Reduces Overview time-to-interactive from ~1.8s to < 100ms.
3. **Data Confidentiality:** Eliminates transmitting thousands of customer sales transactions to the client if the user is only browsing top-level market aggregates.

---

### 4. Recommendation for PO
Keep FEAT-14 focused purely on data trust and integrity within `OverviewPage.tsx`. Approve PRD-15 for the subsequent performance sprint to refactor the data fetching pipeline.


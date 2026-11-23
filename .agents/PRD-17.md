# PRD-17: Price Intelligence Page — Redesign & Data-Truth Fix

**Task ID:** `FEAT-17`  
**Target View:** `frontend/src/pages/PriceIntelligencePage.tsx`, `backend/app/overview_engine.py`, `backend/app/services/arbitrage_service.py`  
**Priority:** P0 (Critical - Commercial Truth & Executive Trust)  
**Target Persona:** Commercial VP, Managing Director (JMD), Sourcing Directors  
**Governance State:** `APPROVED_BY_PO` (Pre-approved per PO brief)  
**Author:** Business Strategist (Commercial VP & Market Intelligence Lead)

---

## 1. Commercial Rationale & Objective

### 1.1 The Problems This Feature Fixes (Evidence)
1. **Three Conflicting Cushion Metrics:** Overview currently displays ₹66.4/kg, the Price page displays ₹93.0/kg (+32.2%), and previous forecast text quoted "~₹50-58/kg". This disparity occurred because `overview_engine.py` computed CIF import parity minus Agrocel realization (excluding statutory duty, port handling, and inland freight, taking % of CIF), whereas `arbitrage_service.py` computed customer-gate landed cost minus Agrocel realization (% of landed parity). Both were ambiguously called "headroom".
2. **Stale & Mixed-Vintage Inputs:** Key metrics displayed unstated or conflicting observation cutoffs without warning when input dates differed by more than a month.
3. **Hardcoded Narrative Contradictions:** Static text stated fixed prices (e.g. "$2,850/MT", "floor ₹192–₹195/kg") that directly contradicted live database values ($3,039/MT, ₹195.7/kg).
4. **Unit Inconsistencies & Visual Distortions:** Mixing $/kg, $/MT, and ₹/kg; Recharts `type="monotone"` curved observed data points into false bell curves.
5. **Missing Strategic Linkages:** Export FOB (₹277.5/kg) and China ex-works (₹251.0/kg) were presented without relational analysis against Agrocel domestic realization (₹195.7/kg).

### 1.2 Value Proposition
Deliver a single, verifiable version of pricing truth across the entire platform. Commercial leadership will be able to instantaneously verify:
- Exactly how much domestic price cushion protects Agrocel contracts against imported liquid bromine at customer gates.
- The precise break-even import price and FX rate at which foreign imports become competitive against Agrocel realization.
- Authentic econometric price trajectories with real statistical confidence intervals (80% and 95%), eliminating false trends and narrative contradictions.

---

## 2. PO Approval & Defaults [PO-CONFIRM]

The following defaults are formally incorporated as named constants:
- **[PO-CONFIRM D1] Canonical Cushion Definition:**  
  $$\text{Cushion} = \text{Landed Parity at Customer Gate (INR/kg)} - \text{Agrocel Realization (INR/kg)}$$  
  $$\text{Cushion \%} = \frac{\text{Cushion}}{\text{Landed Parity at Customer Gate}} \times 100$$
- **[PO-CONFIRM D2] Freshness Policies:**  
  `STALE_CUSTOMS_DAYS = 75`, `STALE_SPOT_DAYS = 30`, `MIXED_VINTAGE_DAYS = 31`.
- **[PO-CONFIRM D3] Cushion Status Thresholds:**  
  `CUSHION_STRONG_PCT = 15.0`, `CUSHION_THIN_PCT = 5.0` (Above $15\%$ = Strong, $5\%–15\%$ = Thin, Below $5\%$ or negative = At Risk).
- **[PO-CONFIRM D4] Narrative Clean-up:**  
  Static brief, playbook, and watchlist sections are permanently REMOVED from the page (not rewritten).
- **[PO-CONFIRM D5] Proposal Only:**  
  "Value of ₹1/kg in ₹ lakh/yr" requires annual domestic sales volume and is documented as a future backlog proposal, NOT built in this phase.
- **[PO-CONFIRM D6] Overview Correction:**  
  The Overview page cushion is updated from the port-only CIF spread to the canonical customer-gate landed cushion. This is an approved correction.

---

## 3. Structural Specification by Zone

### ZONE 1: POSITION (First screen at 1366x768)
- **Card 1 (Canonical Cushion):** Displays value, % of landed parity, status chip (Strong / Thin / At Risk), and tooltip with statutory formula, FX rate, and as-of dates.
- **Card 2 (Break-Even Import Price):** Displays `breakeven.cif_usd_mt`, percentage distance from current CIF, and distance to 24-month lowest CIF. Tooltip: *"Holds port and inland costs fixed; excludes importer margin and financing, so it errs cautious."*
- **Card 3 (Benchmark Rank):** Position of Agrocel realization relative to the 5 benchmarks (Landed Parity, FOB Export, CIF Port, China Ex-Works, Agrocel Realization).
- **Card 4 (Outlook Direction):** 6-month forecast direction with out-of-sample MAPE chip.
- **Benchmark Ladder (Right Column):** Horizontal comparative bars in active unit for Landed Parity, FOB Export, CIF Port, China Ex-Works, and Agrocel Realization. Shows basis tag, as-of date, and shipment volume/count. If FOB Export $> 10\%$ above Agrocel Realization, displays neutral descriptive note: *"Export FOB is X% above domestic realization. Validate volume and grade before drawing conclusions."*

### ZONE 2: TRENDS
- **4-Series Benchmark Line Chart:** Range toggles (1Y / 3Y / All), straight lines (`type="linear"`), observed dots, zero future padding. Dynamic min/max annotations.
- **Cushion Over Time:** Bar chart with zero line (red below zero) and reference chips for Current, 12M Min, 12M Avg, 12M Max.

### ZONE 3: BUILD-UP & STRESS TEST
- **Waterfall Chart:** Recharts stacked transparent base: CIF $\rightarrow$ BCD+SWC $\rightarrow$ Port $\rightarrow$ Inland $\rightarrow$ Landed Parity $\rightarrow$ Gap to Agrocel Realization.
- **Interactive Simulator (Open by default):** Break-even markers and data-grounded presets (e.g. "CIF at 24M low").
- **Statutory Audit Detail Table:** Compact breakdown with status tags (`VERIFIED`, `CALCULATED`, `ESTIMATED`). Port (₹1.50) and inland freight (₹3.50) tagged as `ESTIMATED` with source citation.

### ZONE 4: OUTLOOK
- **Forecast Chart:** Historical series + econometric forecast + real 80%/95% confidence intervals with toggle.
- **Model Facts:** Algorithm, sample depth, MAE, MAPE, forecast origin.
- **Track-Record Panel:** Historical forecast vs actual error % for past months where actuals exist. Past forecast months labeled "Past forecast month".
- **Collapsed Month Table:** Expandable on-demand ("Show monthly values") adhering to active unit.

### ZONE 5: DRIVERS (Evidence-Based)
- **Curated News & Developments:** Up to 5 price-relevant items. Displays headline, date, source, reliability grade A–D (C/D with warning badge; "Verified" restricted to A/B), and safe `http://`/`https://` link. Empty state when no items exist. CTA to "Open Market Updates".

### FOOTER & NAVIGATION
- **Definitions Drawer:** Glossary of CIF, Landed Parity, Ex-Works, FOB Export, Realization, Cushion, Break-Even.
- **Methodology & Provenance:** Audit trail, record counts, and as-of dates.
- **Print Optimization:** `@media print` rules ensuring clean printout in 3 pages or fewer.

---

## 4. Acceptance Criteria (Given — When — Then)

- **AC-1 (Unified Cushion):** Given the Overview page and Price page, When both pages load, Then the reported domestic cushion value (₹/kg and %) must match identically to 0.1 in every data state.
- **AC-2 (Zero Fabrication & Strict Metadata):** Given any number displayed on the Price page, Then it must render with its explicit unit, observation as-of date, and data status tag (`VERIFIED`, `CALCULATED`, or `ESTIMATED`).
- **AC-3 (Business Literal Hygiene):** Given the compiled `PriceIntelligencePage.tsx`, When scanned via regex, Then it must contain zero ungrounded business literals (`\$[0-9]`, `₹[0-9]`, hardcoded country/port names in JSX, or `?? <number>`).
- **AC-4 (Test Fixture Accuracy):** Given inputs (CIF $3,038.9/MT, FX 86.25, Duty 8.25%, Port ₹1.50, Inland ₹3.50, Agrocel ₹195.70), When calculated by the canonical engine, Then CIF must equal ₹262.11, Landed Parity ₹288.73, Cushion ₹93.03 (32.2%), Break-Even CIF ~$2,042/MT, Break-Even FX ~₹58/$, and Parity at 0% duty ₹267.11.
- **AC-5 (First-Fold Fit):** Given a display resolution of 1366x768, When Zone 1 renders, Then all 4 summary cards and the benchmark ladder must be fully visible without vertical scrolling.
- **AC-6 (Global Unit Synchronization):** Given the page-level unit toggle (`INR/kg`, `USD/MT`, `INR/MT`), When switched, Then every metric, axis, table cell, and ladder bar across all 5 zones must immediately reflect the selected unit.
- **AC-7 (Vintage & Freshness Alerting):** Given customs data older than 75 days or input periods differing by more than 31 days, When rendered, Then amber warning chips (`⚠️ N days old` or `⚠️ Inputs from different periods`) must be displayed.
- **AC-8 (Deep Link Preservation):** Given external navigation routes (`#price-intelligence?tab=pulse`, `benchmarks`, `position`, `brief`, `forecast`), When accessed, Then the application must correctly route to the designated zone (`position`, `trends`, `buildup`, `drivers`, `outlook`).
- **AC-9 (Print Budget):** Given the "All Sections" print command, When rendered to PDF, Then the total page count must not exceed 3 pages.

---

## 5. Out of Scope
- Econometric model retraining or architecture alterations.
- Ingestion of unverified third-party data feeds.
- Modification of existing backend endpoint contract field names (additive only).
- Price recommendation or algorithmic bidding suggestions.


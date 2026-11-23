# PRD-14: Overview Page Trust & Integrity Fix

**Target View:** `frontend/src/pages/OverviewPage.tsx`  
**Priority:** P0 (Critical - Data Integrity & Corporate Trust)  
**Target Persona:** Commercial VP, Managing Director (JMD), Commercial Sourcing & Sales Leadership  
**Blueprint Reference:** Section 2 (Pilot Baseline) & Rule 02 (Data Integrity & Commercial Confidentiality)  
**PO Approval Status:** APPROVED_BY_PO (by User directive)

---

### 1. Commercial Rationale & Objective
The Overview page is the primary operational dashboard viewed by executive leadership for strategic bromine pricing, volume allocation, and import defense. A code review revealed that the current component presents simulated numbers, static narrative paragraphs, and hardcoded fallbacks when live records are absent, directly violating Agrocel MI Rule 02 (Zero Data Fabrication, Explicit Units, Traceability).

**Objective:** Transform `OverviewPage.tsx` into a strictly grounded, trust-verified executive cockpit that exclusively surfaces verified database records or explicit "—" / `DATA_UNAVAILABLE` indicators, eliminates welded static claims, corrects false trend indicators, enforces explicit units and currencies, and cleans up legacy dead code.

---

### 2. Functional Requirements

#### P0-A: Hardcoded Fallback Elimination
- **FR-1.1:** Replace all synthetic fallback numbers with `null` or explicit `—` with `DATA_UNAVAILABLE` styling.
  - China Spot fallback: remove `'$2,910'`.
  - Supply Utilization fallback: remove `'83.8%'`.
  - Demand Consumption fallback: remove `'?? 65000'` and `'65,000 MT'`.
  - Trade Volume fallback: remove `'36,420 MT'`.
  - Trade Partner fallback: remove `'Dead Sea Primary'`.
  - Market Balance status fallback: remove `'Balanced to Tight'`.
  - Domestic CAGR: remove static `'+7–9% Domestic CAGR'`; display only if verified field exists in `s3`, else hide.
  - Forecast CIF target fallback: remove `'?? 3315'` and dead branch fallback `'$3,315'`.
  - Forecast Label & Direction fallbacks: remove `'Aug 26'` and `'Firmer'`.
  - Exchange rate fallback: remove `86.8` fallback.
  - Intelligence fallbacks: remove `event_date || '2026-03'`, `source_publisher || 'Verified Market Report'`, `'Industry Signal'`, and `'Q1 2026 Annualized'`.

#### P0-B: Elimination of Welded Narrative Claims
- **FR-2.1:** Remove static narrative blocks in snapshot cards ("Commercial Insight", "Most Critical Supply Development", "Agrocel Strategic Implication", "Bilateral Trade Flow", "Commercial Interpretation").
- **FR-2.2:** Drive narrative text dynamically from verified data sources (`s2.latest_key_supply_developments`, `s2.agrocel_business_implications`, `brief.market_narrative`, `brief.executive_summary`), or hide the block entirely when no verified data exists.
- **FR-2.3:** Sign-aware pricing headroom:
  - If headroom is `null`, hide the cushion text / narrative claim.
  - If headroom `<= 0`, do NOT claim "discount" or "insulates contracts"; present factual position.
  - Make `+₹` prefix sign-aware (`+₹` for positive, `-₹` for negative, `₹` or `—` for zero/null).
- **FR-2.4:** Remove unverified static provenance claims (`Source: SunSirs, Customs...`, `Traceability: Verified GDELT...`, `USGS, ICL 20-F...`) from snapshot cards; replace with real provenance metadata if available or remove.

#### P0-C: Trend Integrity & Period Sorting
- **FR-3.1:** Fix false trend representation: `priceDeltaPct = chinaSpotChangePct ?? 0` must NOT claim "▲ Upward trend (+0.0%)" when change is `null`. When `null`, render "Trend unavailable".
- **FR-3.2:** Safe Period Parsing: Timeline `period` values can be ISO date (`YYYY-MM-DD`), monthly (`YYYY-MM`), quarterly (`YYYY-YY QX`), or fiscal year (`YYYY-YY`). Replace naive `localeCompare` with a safe comparator that orders dates and fiscal periods correctly.

#### P1-D: Context, Units & Calculation Definitions
- **FR-4.1:** Add a slim status line directly below the main page title:
  - Latest price observation date ("Data as of: [Date]").
  - Active time horizon ("Selected range: [Range Key] | [Start] — [End]").
- **FR-4.2:** Every numeric indicator must display its explicit unit and currency (`USD/MT`, `INR/kg`, `MT`, `MT/yr`, `%`).
- **FR-4.3:** Standardize import volume label to "Loaded Import Volume (MT)" to reflect the sum of loaded records rather than claiming "Verified" unless an explicit verification flag exists.
- **FR-4.4:** Add tooltips defining:
  - Agrocel Cushion = Landed Import Parity (INR/kg) − Agrocel Realization (INR/kg).
  - Explicit definitions for each top-level KPI.

#### P1-E: Decision Panel Hygiene
- **FR-5.1:** Extract business decision thresholds into named constants:
  - `GLOBAL_CAPACITY_UTILIZATION_TIGHT_THRESHOLD_PCT = 85`
  - `IMPORT_CONCENTRATION_HIGH_EXPOSURE_THRESHOLD_PCT = 50`
- **FR-5.2:** Rename "Diversified mix" signal to a neutral "Below concentration threshold".
- **FR-5.3:** In "Confirm supply readiness", relabel detail text to clarify that this is "global capacity utilization" rather than Agrocel internal operational readiness.

#### P1-F: Dead Code & Bug Cleanup
- **FR-6.1:** Remove all disabled `{false && ...}` code blocks across the file.
- **FR-6.2:** Remove unused variables (`salesSeries`, `landedCifSeries`, `realizationSeries`, `latestSalesVolume`, `salesVolumeChangePct`, `fxRate`, etc.) and unused imports.
- **FR-6.3:** Fix `cat-${dev.category_code.toLowerCase()}` bug in news items where `type.slice(0,3)` generates invalid CSS classes; map to valid category tokens or neutral default.
- **FR-6.4:** Provide an empty state for Market Updates when `topDevelopments` is empty.
- **FR-6.5:** Audit `components/Overview.tsx` import usage and report status.

---

### 3. Data Specification & Provenance
| Metric / Component | Target Unit / Format | Data Source | Reliability Grade | Protocol When Missing |
|---|---|---|---|---|
| China Spot Benchmark | USD / MT | `s1.latest_metrics.china_spot_benchmark_usd_mt` | Grade A (SunSirs) | Display `—`, hide trend |
| Global Capacity Util | % | `s2.executive_supply_summary.kpi_metrics.effective_global_utilization_pct` | Grade B (USGS / Filings) | Display `—`, neutral badge |
| India Demand Inflow | MT | `s3.regional_demand` (India item) | Grade B | Display `—`, hide CAGR |
| Loaded Import Volume | MT | `sum(trade.filter(IMPORT).quantity_mt)` | Grade A (Customs) | Display `—` or `0 MT` |
| Forecast Target CIF | USD / MT | `s8.price_outlook.points[latest]` | Grade B (Internal Econometric) | Display `—`, hide direction |
| Agrocel Cushion | INR / kg | `s1.domestic_pricing_headroom.headroom_inr_kg` | Grade A (Calculated) | Display `—`, hide discount text |

---

### 4. Measurable Acceptance Criteria (Given - When - Then)

- **AC-1 (Zero Fallback Injection):**  
  *Given* `data.overview.executive_overview` has undefined `s1`, `s2`, `s3`, `s8`,  
  *When* `OverviewPage` renders,  
  *Then* no synthetic numbers (`$2,910`, `83.8%`, `65,000 MT`, `36,420 MT`, `$3,315`) appear; cards display `—` with `DATA_UNAVAILABLE` styling.

- **AC-2 (Dynamic Narrative Only):**  
  *Given* `s2.latest_key_supply_developments` or `s2.agrocel_business_implications` is empty or null,  
  *When* Supply Snapshot renders,  
  *Then* no static Bohai/Shandong 45% or Kutch 94% narrative blocks are displayed.

- **AC-3 (Headroom Sign Awareness):**  
  *Given* `domesticHeadroomInr` is `<= 0` or `null`,  
  *When* Pricing Snapshot renders,  
  *Then* the phrase "discount" and "insulates domestic contracts" is suppressed, and no false `+₹` is prepended to negative numbers.

- **AC-4 (Accurate Trend Display):**  
  *Given* `chinaSpotChangePct` is `null`,  
  *When* Pricing Snapshot renders,  
  *Then* trend text displays "Trend unavailable" rather than "▲ Upward trend (+0.0%)".

- **AC-5 (Timeline Period Sorting):**  
  *Given* timeline entries with mixed ISO, monthly (`2024-01`), or fiscal quarter (`2024-25 Q1`) keys,  
  *When* sorted,  
  *Then* entries are chronological without string-comparison anomalies.

- **AC-6 (Context & Explicit Units):**  
  *Given* loaded dashboard data,  
  *When* viewing the top of OverviewPage,  
  *Then* an as-of date, date range label, and currency/unit labels (`USD/MT`, `INR/kg`, `MT`) are visible for all KPIs.

- **AC-7 (Clean Build):**  
  *Given* all modifications,  
  *When* `npx tsc --noEmit` and `npm run build` run,  
  *Then* 0 TypeScript errors and 0 build errors occur.

---

### 5. Open Questions for Product Owner (PO)
1. **Decision Item "Confirm supply readiness":** Currently this card checks *global capacity utilization* (`globalUtilization >= 85%`). Global utilization reflects worldwide tight supply, not Agrocel's own plant readiness in Kutch. In this release, we have relabeled the card to explicitly state "global capacity utilization".  
   *Question for PO:* Should this decision item in a future release be tied to Agrocel's internal finished stockpile buffer / customer days coverage from Section 5 (`monsoon_inventory_tracker`), or remain focused on global basin tightness?
2. **Import Volume Terminology:** Confirmed changing "Verified Import Volume" to "Loaded Import Volume (MT)" to clarify that it represents the sum of ingested IceGate/NIDB records in the current view.

---

### 6. Out of Scope
- Backend schema changes or endpoint modifications.
- Redesigning other pages (`PriceIntelligencePage`, `CompetitorIntelligencePage`, etc.).
- Performance overhaul of `getDashboard` payload size (addressed separately in proposal PRD-15).


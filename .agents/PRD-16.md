# PRD-16: Overview Snapshot Cards (All Four) — Executive Clarity & Trust Fix

**Target View:** `frontend/src/pages/OverviewPage.tsx` (Snapshots Grid: Price, Supply, Trade, Market Updates)  
**Priority:** P0 (Critical - Executive Clarity & Trust)  
**Target Persona:** Commercial VP, Managing Director (JMD), Commercial Sourcing & Sales Leadership  
**Blueprint Reference:** Section 2 (Pilot Baseline) & Rule 02 (Data Integrity & Commercial Confidentiality)  
**PO Approval Status:** APPROVED_BY_PO (per User prompt directive)

---

### 1. Commercial Rationale & Objective
The Overview Page snapshots grid provides executive decision-makers with a high-density, 4-pillar pulse of the Bromine market (Price, Supply, Trade, Market Updates). While earlier iterations removed synthetic fallbacks, the presentation across cards lacks anatomical consistency, displays unaligned baseline periods, uses confusing color semantics, and retains redundant links and duplicate headlines.

**Objective:** Standardize the anatomy of all 4 snapshot cards to a strict 5-part architecture:
1. One title + one status pill
2. A KPI strip of max 4 tiles
3. ONE data-driven "so what" line
4. One key item (only where relevant)
5. One provenance footer with as-of date, record count, and ONE CTA button

---

### 2. Shared Architecture Standards (S1 – S10)
- **S1. Same-Basis Deltas:** Every delta must be computed against the same explicit baseline period and display the baseline date (e.g. `"vs Mar 2026"`). If a metric has no observation at the common baseline, display `"n/a"`. Never silently use an unaligned baseline.
- **S2. Objective Color Semantics:** Neutral style for domain tags on all 4 cards (no per-card arbitrary colors). Market price moves (China spot, landed CIF) use arrow + sign in neutral slate (`#475569`). Semantic green/red is reserved strictly for Agrocel's own performance metrics (Agrocel Realization, Agrocel Cushion). Every colored indicator must include an explicit sign or arrow (`+`, `-`, `▲`, `▼`); never color alone.
- **S3. Explicit Units & Temporal Scope:** Every metric displays its explicit unit (`USD/MT`, `INR/kg`, `MT`, `MT/yr`, `%`). Totals state the period covered (e.g. `"Selected range: Jan 2024 – Mar 2026"`).
- **S4. Data Freshness Chips:** Define `STALE_SPOT_DAYS = 30` and `STALE_NEWS_DAYS = 30`. If the latest observation is older than 30 days from the current date (`2026-11-02`), render an amber `"N days old"` warning chip.
- **S5. Verified Provenance Footers:** Every card displays a structured provenance footer: source authority, as-of timestamp, data status (`VERIFIED` / `CALCULATED` / `ESTIMATED`), and record count where appropriate, built exclusively from payload fields or `DataProvenance`. Missing fields display `"—"`.
- **S6. Single Link Per Card:** Remove the redundant header link `"View Detailed Intelligence →"`. Retain only the footer action button with a concise label (e.g., `"Open Price Intelligence →"`).
- **S7. Legibility Standards:** Minimum 12px font for all managerial data text; contrast ratio at least 4.5:1.
- **S8. Ban on Hardcoded Narrative:** All business statements must be computed or directly extracted from API fields. No static narrative facts (ports, lead times, historical margins).
- **S9. Equal Height Grid:** All 4 cards in the responsive grid must align with equal height and no more than $\sim 40\text{px}$ dead space above footers.
- **S10. Single Source of Truth:** Shared metrics (China spot, CIF, utilization, import partner share, thresholds 85% / 50%) must reference identical variables and constants as the top KPI board and DecisionPanel.

---

### 3. Detailed Card Requirements

#### Card 1: Price Intelligence
- **P1:** Remove the red `"Downward trend"` badge and redundant `"Recent Trend"` row (which only mirrored China spot and gave an inaccurate verdict on the whole card). Keep one delta per metric inside the KPI tile sub-line.
- **P2:** Display Agrocel Cushion with percentage of landed parity (`headroom_pct`). Tooltip specifies the exact formula: $\text{Landed Parity (INR/kg)} - \text{Agrocel Realization (INR/kg)}$, including exchange rate used if provided in payload. The cushion sign must drive text and color (negative must not say "discount" or "cushion").
- **P3:** Replace the static "Commercial Insight" with one computed summary sentence from existing fields or suppress if unavailable.
- **P4:** Display last spot update date with the `StaleChip` indicator if $> 30$ days old.

#### Card 2: Supply Intelligence
- **U1:** Eliminate duplicate supply status display (previously shown in both pill and KPI tile). Show it once in the status pill. In the KPI strip, replace the status tile with `china_structural_deficit_mt` if non-null, else display 3 tiles.
- **U2:** Explicitly differentiate Nameplate (`MT/yr`) vs Output (`MT`), labeling the output period clearly.
- **U3:** Global utilization tile is rendered in neutral tone unless it crosses the `GLOBAL_CAPACITY_UTILIZATION_TIGHT_THRESHOLD_PCT = 85` constant.
- **U4:** "Agrocel Strategic Implication": derive strictly from `s2.agrocel_business_implications` or the executive brief with origin timestamp; suppress if static or generic.
- **U5:** Key Supply Development must display event date, publisher, source link, and reliability grade (A–D, Rule 01), with Rule 01 warning pill for Grade C/D. Separate headline and interpretation clearly.

#### Card 3: Business & Trade
- **T1:** Remove static "Bilateral Trade Flow" (Jordan/Aqaba, Israel/Ashdod/Cape) and "Commercial Interpretation" (24-48h road tanker) text. Replace with dynamic trade flow statement or suppress.
- **T2:** Trade total states the exact scope: sum of `quantity_mt` for `direction === 'IMPORT'` in the selected range, with min–max record dates. Standardized label: `"Import volume (loaded records)"`.
- **T3:** Move the `"Loaded Import Records"` count from the KPI strip to the provenance footer (`"N records"`), keeping the KPI strip focused on 3 commercial tiles.
- **T4:** Leading Import Origin: exclude `"Unspecified"` from partner volume ranking. If unspecified records exist, display the unspecified share in the footer as a data quality footnote (`"Origin unspecified: X%"`). Partner share uses the shared 50% threshold constant.
- **T5:** Enforce Rule 02 section 3 confidentiality: mark the `"Agrocel Domestic Vol."` tile with a distinct `"Internal"` badge and state its covered period. Mask all customer/consignee identities.

#### Card 4: Market Updates
- **M1:** Purge all fabricated fallbacks (`'2026-03'`, `'Verified Market Report'`, `'Industry Signal'`, `'Global'`). Display `"Not specified"` or `"—"` if absent.
- **M2:** Chronological sorting: sort items by event date (newest first), then by reliability/impact. State the ranking rule in the footer (`"Latest 3 by date"`).
- **M3:** Display reliability badge (Grade A–D) on each item. The word "Verified" is strictly restricted to Grade A/B items. Rename CTA to `"Open Market Updates →"`.
- **M4:** If summary is identical to the headline, suppress the summary. Clamp summary to 2 lines.
- **M5:** Category tag styling: map categories to standard design system tokens (`tag-price`, `tag-supply`, `tag-capacity`, `tag-regulation`, `tag-trade`, `tag-neutral`).
- **M6:** Provide clean empty state when no news exists in the selected range, and show `StaleChip` if the newest news item is $> 30$ days old.
- **M7:** Deduplication: exclude the item already featured as the Key Supply Development in the Supply card (match by `id`).
- **M8:** Render external source links only if the URL strictly starts with `http://` or `https://`.

---

### 4. Measurable Acceptance Criteria (Given - When - Then)

#### Shared Standards (S1 – S10)
- **AC-S1:** Given a dashboard with a verified timeline, When viewing KPI deltas on the Price card, Then every delta states the same baseline comparison period (e.g. `"vs 2024-01"`).
- **AC-S2:** Given market price moves (China spot and Landed CIF), When rendered, Then they display in neutral slate styling with sign/arrow, reserving red/green only for Agrocel realization and cushion.
- **AC-S3:** Given any card, When viewing numeric values, Then explicit units (`MT`, `MT/yr`, `USD/MT`, `INR/kg`, `%`) and temporal intervals are visible.
- **AC-S4:** Given spot or news data older than 30 days from today, When rendered, Then an amber `"N days old"` warning chip is visible.
- **AC-S5:** Given all 4 cards, When inspecting footers, Then each displays source provenance, timestamp, record count (where applicable), and exactly ONE CTA button without duplicate header links.

#### Price Card (P1 – P4)
- **AC-P1:** Given Price Snapshot, When rendered, Then the redundant `"Downward trend"` signal badge and `"Recent Trend"` row are absent.
- **AC-P2:** Given negative headroom, When rendered, Then the card displays `-₹X/kg` in red and suppresses all claims of "discount" or "cushion".
- **AC-P3:** Given available headroom percentage, When rendered, Then it displays as `% of landed parity` with formula tooltip.

#### Supply Card (U1 – U5)
- **AC-U1:** Given Supply Snapshot, When rendered, Then supply status appears only once in the status pill, and the KPI strip displays max 4 tiles including China deficit if present.
- **AC-U2:** Given Key Supply Development, When rendered, Then headline, interpretation, reliability grade, publisher, and verified source link are rendered as distinct elements with no stray colons.

#### Trade Card (T1 – T5)
- **AC-T1:** Given Trade Snapshot, When rendered, Then static paragraphs regarding Jordan/Israel maritime routes and 24-48h road tanker advantages are absent.
- **AC-T2:** Given trade records with missing partner names, When ranking top import origins, Then `"Unspecified"` is excluded from the ranking and noted in the footer.
- **AC-T3:** Given Agrocel Domestic Sales Volume, When rendered, Then it features a visible `"Internal"` confidentiality pill and states the period covered.

#### Market Updates Card (M1 – M8)
- **AC-M1:** Given intelligence items, When displayed, Then items are sorted chronologically by date descending and display reliability badges (Grade A–D).
- **AC-M2:** Given a development featured in the Supply card, When rendering Market Updates, Then the duplicate development is excluded from the list.
- **AC-M3:** Given an item where `summary === headline`, When rendered, Then the redundant summary text is hidden.

---

### 5. Proposals for New KPIs (Out of Scope for Implementation - For PO Review)
1. **Supply Card — Net Global Spare Capacity:** Calculate $\text{Nameplate Capacity} - \text{Estimated Actual Output}$ (in MT/yr) to highlight available supply cushion.
2. **Trade Card — Top-3 Import Origin Concentration:** Display the combined percentage share of the top 3 origin countries to quantify aggregate import vulnerability.
3. **Trade Card — Month-over-Month Import Inflow Delta:** Display the percentage acceleration or deceleration of national bromine imports.

---

### 6. Open Questions for Product Owner (PO)
1. **Freshness Thresholds:** Are `STALE_SPOT_DAYS = 30` and `STALE_NEWS_DAYS = 30` appropriate for bromine market publication frequencies?
2. **Delta Color Policy:** Should a rising CIF import parity be treated as positive (wider headroom for Agrocel pricing) or neutral? (Defaulting to neutral slate for all external market moves).
3. **Competitor Expansions in Supply:** Should competitor capacity additions (e.g. Archean in Kutch) be tagged with a competitor threat alert rather than general supply growth?
4. **Trade Card 4th Tile:** Should the removed `"Loaded Import Records"` tile be replaced with Top-3 Origin Share or MoM Import Delta in a future release?
5. **Deduplication Consent:** Confirm that Market Updates should exclude the specific item already showcased in the Supply card.
6. **Agrocel Supply Readiness Metric:** Should internal operational readiness be tracked via Kutch finished stockpile buffer / customer days coverage rather than global utilization?


# Comprehensive Pricing Data Inventory — Agrocel Market Intelligence

**Platform:** Agrocel Market Intelligence Platform  
**Target Cutoff Date:** 31 August 2026  
**Audited Tables:** `market_prices`, `trade_records`, `sales_records`, `competitors`, `competitor_stock_prices`, `competitor_extracted_metrics`, `competitor_reports`, `competitor_strategic_findings`, `intelligence_items`, `news_articles`

---

## 1. Overview of Pricing-Relevant Datasets

This inventory catalogs every dataset available in the platform that informs bromine pricing, commercial realization, import-parity benchmarks, competitive dynamics, and cost drivers.

| Dataset Name | Primary Table / Source | Valid Date Range | Record Count | Core Pricing Variables | Analytical Purpose |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **China Benchmark Spot** | `market_prices` (China Price Data, Richard Reports, SunSirs) | 2021-09-08 to 2026-08-28 | 572 rows | `price_value`, `currency`, `unit`, `source_name` | Global floor reference, merchant spot trends, export demand pull |
| **Indian Customs Imports** | `trade_records` (trade_direction = 'IMPORT') | 2018-04-03 to 2026-02-27 | 3,075 rows | `quantity_mt`, `trade_value_usd`, `unit_rate_inr`, `partner_country`, `indian_port` | True Landed Parity, foreign competitor landing costs, tariff shield |
| **Indian Customs Exports** | `trade_records` (trade_direction = 'EXPORT') | 2018-04-05 to 2026-02-24 | 1,254 rows | `quantity_mt`, `trade_value_usd`, `indian_company`, `partner_country` | Competitor export netbacks (Archean, Satyesh), China arbitrage realization |
| **Agrocel Sales Realization** | `sales_records` (AIPL & Solaris) | 2020-04-07 to 2026-09-10 (Cutoff: Aug 2026) | 6,755 rows | `quantity_mt`, `net_realization_per_kg`, `revenue_inr`, `state_or_zone`, `customer_segment` | Domestic contract realization, pricing power, customer segment premiums |
| **Competitor Disclosures & Equities** | `competitors`, `competitor_stock_prices`, `competitor_reports` | 2023-10-01 to 2024-08-01 / 2026 reports | 6 competitors, 33 stock prices, 66 metrics | `close_price`, `stock_ticker`, capacity metrics, report text | Peer financial health, capacity expansions, supply discipline |
| **Market Intelligence & Events** | `intelligence_items`, `news_articles` | 2023-04-15 to 2026-09-09 | 70 items, 338 articles | `intelligence_type`, `impact_level`, `event_date`, `summary` | Plant outages, environmental inspections, Chinese brine freeze, tariff changes |

---

## 2. Detailed Dataset Deep-Dives

### A. China Benchmark Prices (`market_prices`)
- **Sources:**
  - `China Price Data.xlsx`: Daily spot records (2021-09-08 to 2024-01-05), covering the historic peak of \$10,900/MT (Oct 2021) down to \$3,200/MT.
  - `bromine import data-202401-202503.xlsx`: Monthly spot prices (2024-01-01 to 2025-03-01) tracing trough at \$2,350/MT.
  - `Richard Bromine Reports`: Verified monthly spot snapshots (2025-04-01 to 2026-06-01), recording steady recovery from 24,083 RMB/MT (\$2,495/MT) to 32,763 RMB/MT (\$3,020/MT).
  - `SunSirs Commodity Spot Benchmark`: July 22, 2026 (34,000 RMB/MT = \$2,950/MT) and August 28, 2026 (38,200 RMB/MT ex-13% VAT = \$2,980.0/MT).
- **Key Analytical Variables:**
  - Spot price in RMB/MT (incl. 13% VAT) and ex-VAT comparable USD/MT.
  - MoM and QoQ momentum (+12.4% in Aug 2026).
  - Cycle amplitude: 74% decline from peak (\$10,900/MT) to trough (\$2,350/MT), followed by a +26.8% structural rebound to \$2,980.0/MT.

### B. Indian Customs Import Intelligence (`trade_records`)
- **Volume & Value:** 71,158 MT total volume across 3,075 shipments.
- **Top Supplier Countries:**
  1. **Jordan (JPMC / Kemapco):** 36,636.2 MT (51.5% share), avg CIF \$3,700/MT.
  2. **Israel (ICL Dead Sea):** 29,870.6 MT (42.0% share), avg CIF \$3,779/MT.
  3. **United States (Albemarle / LANXESS):** 3,753.4 MT (5.3% share), avg CIF \$5,507/MT (speciality/ISO tanks).
  4. **Belgium:** 680.2 MT (1.0% share), avg CIF \$3,093/MT.
- **Top Indian Ports of Entry:**
  - Nhava Sheva (JNPT): 37,911 MT (53.3% of imports). Primary benchmark port.
  - Hazira: 5,570 MT (7.8%). Direct Gujarat entry.
  - Goa: 5,290 MT (7.4%). Pharma corridor.
  - Mundra: 5,281 MT (7.4%). Kutch-adjacent competitor entry.
  - Chennai: 5,240 MT (7.4%). South India bulk pharma.
- **Latest Authentic Benchmark:** February 2026 weighted CIF = \$3,038.90/MT (₹262.11/kg).

### C. Indian Customs Export Intelligence (`trade_records`)
- **Volume & Value:** 67,895 MT total volume across 1,254 shipments.
- **Top Indian Exporters:**
  1. **Archean Chemical Industries:** 48,770.7 MT (71.8% export share), avg FOB \$3,650/MT.
  2. **Satyesh Brinechem:** 16,241.8 MT (23.9% export share), avg FOB \$4,220/MT.
  3. **Agrocel Industries:** 1,778.3 MT (2.6% export share), avg FOB \$4,328/MT.
- **Top Export Destinations:**
  1. **China:** 66,432.7 MT (97.8% of all Indian bromine exports). Indian producers act as merchant swing suppliers directly into Shandong / Jiangsu.
  2. **Russia, Singapore, Japan:** Remaining 2.2% specialty shipments.
- **Strategic Pricing Insight:**
  - Export realization to China sets the opportunity cost floor for domestic producers.
  - February 2026 export FOB was \$3,216.9/MT (₹277.4/kg equivalent), proving that Indian export netbacks exceed domestic contract prices, giving Agrocel leverage in domestic contract negotiations.

### D. Agrocel Internal Sales Intelligence (`sales_records`)
- **Coverage:** 6,755 transactions across 7 Financial Years (FY21 to FY27).
- **Realization Evolution:**
  - FY21: ₹182.4/kg (17,938 MT, ₹288.9 Cr)
  - FY22: ₹223.9/kg (15,747 MT, ₹318.0 Cr)
  - FY23: ₹308.9/kg (13,757 MT, ₹364.9 Cr) — Peak supercycle realization.
  - FY24: ₹248.8/kg (11,750 MT, ₹246.4 Cr)
  - FY25: ₹192.5/kg (10,534 MT, ₹182.4 Cr) — Cycle trough.
  - FY26: ₹207.9/kg (16,930 MT, ₹317.0 Cr) — Volume recovery.
  - FY27 (through Aug 2026): ₹235.4/kg to ₹223.5/kg (₹223.51/kg in August 2026).
- **Confidentiality Safeguard:** All customer identities masked (`DOM_CUST_XXXX`).

### E. Competitor Financial & Stock Trends (`competitors`)
- **Tracked Peers:** Archean Chemical, Satyesh Brinechem, ICL Group, Albemarle Corporation, LANXESS, Gulf Resources.
- **Observable Drivers:** Archean Chemical's quarterly realization disclosures, ICL Dead Sea capacity expansions, Albemarle pricing discipline at \$3,000/MT floor.

### F. Supply & Demand Price Drivers (`intelligence_items`)
- 70 curated items tagged with severity and category:
  - **Supply Disruption:** Winter freeze-downs in northern China brine wells (Nov-Feb).
  - **Trade Flow Shift:** ICL diversion of bromine to European flame retardants tightening Asian merchant supply.
  - **Regulatory Shield:** Indian Basic Customs Duty (BCD) at 7.5% + SWS at 10% creating a statutory 8.25% tariff moat.

---

## 3. Data Flow & Integration Matrix

```
┌────────────────────────────────────────────────────────────────────────┐
│                        CENTRAL DATA INVENTORY                          │
├───────────────────┬────────────────────┬───────────────────────────────┤
│ External Data     │ Indian Trade       │ Agrocel Internal Data         │
│ • SunSirs Spot    │ • Customs Imports  │ • 6,755 Invoices              │
│ • Richard Reports │ • Customs Exports  │ • FY21 - FY27 Realization     │
│ • RMB/USD FX      │ • Port Tariffs     │ • Segment Mix                 │
└─────────┬─────────┴─────────┬──────────┴──────────────┬────────────────┘
          │                   │                         │
          ▼                   ▼                         ▼
┌────────────────────────────────────────────────────────────────────────┐
│                   BACKEND ARBITRAGE & ANALYTICS                        │
│               (arbitrage_service.py + pricing_service.py)               │
├────────────────────────────────────────────────────────────────────────┤
│ • Canonical Landed Parity Bridge (BCD 7.5% + SWS 10% + Port + Freight) │
│ • Multi-Series Historical Alignment (China vs Imports vs Agrocel)      │
│ • Defensible Pricing Corridor Engine (Floor, Target, Ceiling)          │
│ • 4-Scenario Stress Testing Simulation                                 │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                PRICING INTELLIGENCE 2.0 FRONTEND UI                    │
│                        (8 Dedicated Zones)                             │
└────────────────────────────────────────────────────────────────────────┘
```

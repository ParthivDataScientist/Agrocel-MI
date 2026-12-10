# Agrocel Market Intelligence — Data Coverage & Veracity Audit
**Target Reporting Cutoff:** 31 August 2026  
**Auditor:** Senior Principal Data & Software Architect, QA Lead  
**Audit Date:** 2026-11-23  

---

## 1. Executive Summary & Shared Reporting Cutoff Reality

A primary mandate of this audit is to establish a verified, auditable analytical baseline across the entire platform anchored to the latest common month supported by core datasets, with **31 August 2026** as the target.

### Crucial Data Coverage Findings:

1. **Agrocel Commercial ERP Sales (`sales_records`):**
   - **Total Records:** 6,755 verified sales transactions (AIPL & Solaris ERPs).
   - **Date Span:** 7 April 2020 through **10 September 2026**.
   - **August 2026 Status:** **COMPLETE & VERIFIED**. (August 2026: 78 transactions, 1,168.74 MT volume; September 2026 partial: 34 transactions, 550.64 MT).
   - **Confidentiality:** Customer accounts require rigorous masking (segment-based anonymization) in all public/executive views.

2. **Indian Customs Import & Export Manifests (`trade_records`):**
   - **Total Records:** 4,329 audited port shipments (3,075 Inbound Imports, 1,254 Outbound Exports).
   - **Date Span:** 3 April 2018 through **27 February 2026**.
   - **August 2026 Status:** **INCOMPLETE / OFFICIAL GAZETTE LAG**. The underlying raw source files (`Bromine Export 2018 - Feb 2026.xlsx` and `Bromine Import 2018 - Feb 2026.xlsx`) terminate at the end of February 2026 due to Directorate General of Commercial Intelligence and Statistics (DGCIS) official release schedules.
   - **Zero-Fabrication Compliance:** In strict accordance with **Rule 02 (Zero-Tolerance for Data Fabrication)**, the platform **MUST NOT** hallucinate or synthesize customs trade manifests for March–August 2026. The government lag must be explicitly disclosed with the status label `PENDING_GOVT_GAZETTE`.

3. **China Domestic Bromine Spot Benchmarks (`market_prices`):**
   - **Total Records in Database:** 555 historical records.
   - **Raw Source Coverage:**
     - `China Price Data.xlsx`: September 2021 to December 2024.
     - `bromine import data-202401-202503.xlsx`: Monthly import prices through March 2025.
     - `Richard Bromine Reports` (Monthly PDFs): Authentic monthly average prices verified continuously across 2024, 2025, and through **June 2026** (e.g., June 2026: 32,763 RMB/MT).
     - `SunSirs (100ppi) Market Surveillance`: Verified weekly spot observations through **August 28, 2026** (38,200 RMB/MT) and September 9, 2026 (37,400 RMB/MT).
   - **August 2026 Status:** **AUTHENTIC OBSERVATIONS AVAILABLE**. The benchmark series can be extended up to August 2026 using authentic Richard Reports and SunSirs observations converted to USD/MT with documented 13% VAT and RBI/PBoC exchange rate rules.

4. **Competitor Disclosures (`competitor_reports`, `competitor_extracted_metrics`):**
   - **Entities Covered:** Albemarle (ALB), ICL Group (ICL), Archean Chemical Industries (ACI), Gulf Resources (GURE), Lanxess (LXS), Satyesh Brinechem (SATYESH).
   - **Date Span:** FY24, FY25, and FY26 up to **2026-Q1** (31 March 2026).
   - **August 2026 Status:** Complete through Q1 2026 (calendar Q1 / FY26 Q4). Subsequent quarters await formal corporate filings.

5. **News & Market Intelligence (`news_articles`, `news_intelligence`):**
   - **Articles:** 119 articles in database; 19 verified `RELEVANT` articles, 100 `REJECTED` by multi-stage filtering.
   - **Date Span:** January 2024 through **22 November 2026**.
   - **August 2026 Status:** Live continuous crawler. For historical executive reporting snapshots, articles are filtered to `published_at <= 2026-08-31`, while live news remains active.

---

## 2. Source-Level Reconciliation Matrix

| Dataset | Raw Source Path | Record Count | Earliest Date | Latest Date | Aug 2026 Coverage Status | Reliability Grade |
|---|---|---|---|---|---|---|
| **Agrocel Sales** | `Data/Raw/AGROCEL-Sales/` | 6,755 rows | 2020-04-07 | 2026-09-10 | **Complete (100%)** | Grade A |
| **Customs Imports** | `Data/Raw/BR-IMP-EXP/Bromine Import 2018 - Feb 2026.xlsx` | 3,075 rows | 2018-04-03 | 2026-02-27 | **Govt Gazette Lag** | Grade A |
| **Customs Exports** | `Data/Raw/BR-IMP-EXP/Bromine Export 2018 - Feb 2026.xlsx` | 1,254 rows | 2018-04-03 | 2026-02-27 | **Govt Gazette Lag** | Grade A |
| **China Spot Price** | `Data/Raw/CHINA-PRICE/` & `Richard Reports` & `SunSirs` | 555 rows (DB) + 32 monthly points | 2021-09-08 | 2026-08-28 | **Complete (100%)** | Grade A / B+ |
| **Competitor Metrics** | SEC EDGAR, BSE/NSE Filings, MCA Form AOC-4 | 55 metrics, 30 reports | 2024-03-31 | 2026-03-31 | **Complete thru Q1'26** | Grade A |
| **Global News Feeds** | GDELT DOC 2.0 API, RSS Feeds, Industry Press | 119 articles, 19 curated | 2024-01-15 | 2026-11-22 | **Live Streaming** | Grade B+ |

---

## 3. Data Integrity & Currency Conversion Protocol

All prices and trade values conform to Rule 02:
1. **Metric Weight:** $1\text{ MT} = 1{,}000\text{ kg}$.
2. **Foreign Exchange:** RBI historical monthly reference rates:
   - FY 2023-24: ₹82.80 / USD
   - FY 2024-25: ₹84.10 / USD
   - FY 2025-26: ₹86.80 / USD
   - FY 2026-27 (Aug 2026): ₹88.20 / USD
3. **China Domestic Benchmark:**
   - Raw SunSirs / Richard quotations in RMB/MT.
   - Exclusion of 13% Chinese domestic Value Added Tax (VAT) for export parity:
     $$\text{Ex-VAT RMB/MT} = \frac{\text{Gross RMB/MT}}{1.13}$$
   - Conversion to USD/MT at official PBoC/RBI exchange rate ($7.15 - 7.25\text{ RMB/USD}$):
     $$\text{Benchmark USD/MT} = \frac{\text{Ex-VAT RMB/MT}}{\text{USD/CNY Rate}}$$
4. **Volume-Weighted Pricing:**
   - All landed CIF India benchmarks use:
     $$\text{Weighted Landed CIF} = \frac{\sum(\text{Trade Value USD})}{\sum(\text{Quantity MT})}$$
   - Simple unweighted averages are strictly prohibited across all aggregation engines.

---

## 4. Date-Horizon Strategy Implementation

The platform implements a centralized, transparent dual-horizon architecture:

1. **Audited Common Intersection Month:** **February 2026** (`2026-02-01` to `2026-02-28`).
   - This represents the latest calendar month where **all three primary transaction datasets** (Customs Imports/Exports, Agrocel ERP Sales, and Benchmark Prices) have complete records.
2. **Target Executive Cutoff Horizon:** **31 August 2026** (`2026-08-31`).
   - Where a dataset contains verified August 2026 data (Agrocel Sales: 1,168.7 MT; SunSirs Benchmark: 38,200 RMB/MT = ~$2,980/MT), it is rendered with status `VERIFIED`.
   - Where a dataset has government publication lag (Customs EDI: March–August 2026), the platform explicitly shows:
     `Status: PENDING_GOVT_GAZETTE | Latest Audited: February 2026`.
   - This guarantees that management sees authentic numbers with zero fabrication.

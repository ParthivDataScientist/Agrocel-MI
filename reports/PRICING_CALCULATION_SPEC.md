# Pricing Intelligence Calculation & Financial Metric Specification

**Agrocel Market Intelligence Platform (`Agrocel/Agrocel-Market-Intelligence`)**  
**Role:** Senior Pricing Intelligence Architect & Financial Analyst  
**Version:** 2.0 (Audited & Verified)  
**Date:** 23 November 2026

---

## 1. Statutory & Analytical Constants

| Parameter | Statutory / Commercial Definition | Regulatory / Empirical Value | Source Authority |
| :--- | :--- | :--- | :--- |
| **Tariff Code** | Pure Liquid Elemental Bromine | **HS 28013020** | CBIC Customs Tariff |
| **Basic Customs Duty (BCD)** | Standard ad-valorem import tariff on non-preferential imports | **7.50%** | Customs Notification 50/2017 |
| **Social Welfare Surcharge (SWC)** | Surcharge on BCD (10% of BCD value) | **0.75%** (Effective 8.25%) | Finance Act |
| **Integrated GST (IGST)** | Input Tax Creditable Goods & Services Tax | **18.00%** (Excluded from parity) | GST Council (100% ITC) |
| **Port Handling & Clearing** | Wharfage, stevedoring, terminal handling, surveyor & customs broker | **₹1.50 / kg** ($17.4 / MT eq.) | Mundra / Nhava Sheva Ports |
| **Inland Hazardous Logistics** | Dedicated lead-lined ISO road tanker freight to Gujarat chemical clusters | **₹3.50 / kg** ($40.6 / MT eq.) | Dahej / Vapi / Panoli Logbook |
| **Mass Conversion Factor** | Standard Metric Ton to Kilogram conversion | **$1\text{ MT} = 1{,}000\text{ kg}$** | SI Standard (Rule 02) |

---

## 2. Core Metric Specifications

### Metric 1: Assessed CIF Inbound Price (`cif_inr_kg` / `cif_usd_mt`)
- **Business Definition:** The Cost, Insurance, and Freight (CIF) value of imported pure liquid bromine assessed at Indian west-coast destination ports (Mundra, Nhava Sheva, Hazira) prior to customs assessment.
- **Mathematical Formula:**
  $$\text{Assessed CIF (INR/kg)} = \frac{\text{CIF (USD/MT)} \times \text{USD/INR FX Rate}}{1{,}000}$$
- **Inputs:**
  1. `TradeRecord.trade_value_usd` & `TradeRecord.quantity_mt` (where `trade_direction == 'IMPORT'`)
  2. Period-matched RBI reference exchange rate ($\text{INR/USD}$)
- **Data Source:** Indian Customs Electronic Data Interchange (EDI) Bills of Entry (`Bromine Import 2018 - Feb 2026.xlsx`).
- **Units & Currency:** $\text{USD/MT}$ and $\text{INR/kg}$.
- **Reporting Period:** Monthly aggregates; latest authentic gazetted period is **February 2026** ($3,038.9/MT).
- **Backend Implementation:** `calculate_landed_parity()` in `backend/app/services/arbitrage_service.py`.
- **Validation Method:** Cross-checked against transaction-level customs declarations.
- **Assumptions & Limitations:** Customs declarations reflect declared invoice values. Transactions below 5 MT or with prices outside $500–$15,000/MT are excluded as sample contaminants.

---

### Metric 2: True Landed Import Parity (`true_landed_inr_kg`)
- **Business Definition:** The total delivered replacement cost of imported liquid bromine at the domestic customer's factory gate in Gujarat/Maharashtra, representing the economic price threshold below which domestic customers would import rather than purchase from Agrocel.
- **Mathematical Formula:**
  $$\text{Customs Duty (INR/kg)} = \text{Assessed CIF} \times \left(\frac{\text{BCD\%} + \text{SWC\%}}{100}\right)$$
  $$\text{True Landed Parity (INR/kg)} = \text{Assessed CIF} + \text{Customs Duty} + \text{Port Handling} + \text{Inland Freight}$$
  $$\text{True Landed Parity (USD/MT)} = \frac{\text{True Landed Parity (INR/kg)} \times 1{,}000}{\text{USD/INR FX Rate}}$$
- **Numerical Example (February 2026 Baseline):**
  $$\text{Assessed CIF} = \frac{3{,}038.9 \times 86.25}{1{,}000} = ₹262.11\text{ /kg}$$
  $$\text{Customs Duty} = 262.11 \times 0.0825 = ₹21.62\text{ /kg}$$
  $$\text{True Landed Parity} = 262.11 + 21.62 + 1.50 + 3.50 = \mathbf{₹288.73\text{ /kg}}\quad (\$3{,}347.6\text{ /MT})$$
- **Backend Implementation:** `calculate_landed_parity()` in `backend/app/services/arbitrage_service.py`.
- **Validation Method:** Verified against independent logistics rate cards and customs clearance bills.

---

### Metric 3: Agrocel Net Delivered Realization (`agrocel_realization_inr_kg`)
- **Business Definition:** The volume-weighted net realization achieved by Agrocel on domestic sales of elemental bromine delivered to customer manufacturing sites.
- **Mathematical Formula:**
  $$\text{Agrocel Realization (INR/MT)} = \frac{\sum_{i=1}^{N} \text{Net Invoice Revenue (INR)}_i}{\sum_{i=1}^{N} \text{Billed Quantity (MT)}_i}$$
  $$\text{Agrocel Realization (INR/kg)} = \frac{\text{Agrocel Realization (INR/MT)}}{1{,}000}$$
  $$\text{Agrocel Realization (USD/MT)} = \frac{\text{Agrocel Realization (INR/MT)}}{\text{Period-Matched RBI FX Rate}}$$
- **Data Source:** Agrocel Internal Invoiced Sales Ledger (`SALE 242526.xls`, `SALE 2627.xls`).
- **Reporting Periods:**
  - **Common Baseline (February 2026):** ₹195,667/MT = **₹195.7/kg** ($2,268.6/MT).
  - **Cutoff Snapshot (August 2026):** ₹223,500/MT = **₹223.5/kg** ($2,570.4/MT).
- **Confidentiality Rule:** Customer names and individual contract terms are masked (`DOM_CUST_XXXX`). Only aggregated volume-weighted metrics are returned to the API.

---

### Metric 4: Domestic Price Cushion & Headroom (`headroom_inr_kg`, `headroom_pct`)
- **Business Definition:** The safety buffer between the delivered cost of imported bromine and Agrocel's domestic selling price. A positive cushion insulates Agrocel from foreign merchant liquid spot dumping.
- **Mathematical Formula:**
  $$\text{Headroom (INR/kg)} = \text{True Landed Parity (INR/kg)} - \text{Agrocel Realization (INR/kg)}$$
  $$\text{Headroom (\%)} = \left(\frac{\text{Headroom (INR/kg)}}{\text{True Landed Parity (INR/kg)}}\right) \times 100$$
  $$\text{Headroom (USD/MT)} = \frac{\text{Headroom (INR/kg)} \times 1{,}000}{\text{USD/INR FX Rate}}$$
- **Numerical Example (February 2026 Matched Baseline):**
  $$\text{Headroom} = 288.73 - 195.67 = \mathbf{+₹93.03\text{ /kg}}\quad (+\$1{,}078.6\text{ /MT})$$
  $$\text{Headroom (\%)} = \left(\frac{93.03}{288.73}\right) \times 100 = \mathbf{+32.2\%}$$
- **Classification Thresholds:**
  - $\text{Headroom \%} \ge 15.0\%$: `STRONG` (Safe buffer, zero import threat)
  - $5.0\% \le \text{Headroom \%} < 15.0\%$: `THIN` (Monitor foreign spot offers)
  - $\text{Headroom \%} < 5.0\%$: `AT_RISK` (Customer churn / import parity breach)

---

### Metric 5: Algebraic Break-Even Inversion (`break_even_cif_usd_mt`)
- **Business Definition:** The foreign CIF purchase price at which imported liquid bromine delivered to a customer's gate equals Agrocel's domestic realization. If global CIF prices drop below this level, domestic margin protection is lost.
- **Mathematical Formula:**
  $$\text{True Landed} = \text{CIF}_{\text{INR}} \times (1 + \text{duty\_rate}) + \text{Port} + \text{Inland} = \text{Agrocel Realization}$$
  $$\text{CIF}_{\text{INR, break-even}} = \frac{\text{Agrocel Realization} - \text{Port} - \text{Inland}}{1 + \text{duty\_rate}}$$
  $$\text{Break-Even CIF (USD/MT)} = \frac{\text{CIF}_{\text{INR, break-even}} \times 1{,}000}{\text{USD/INR FX Rate}}$$
  $$\text{CIF Drop to Break-Even (\%)} = \left(\frac{\text{Break-Even CIF} - \text{Current CIF}}{\text{Current CIF}}\right) \times 100$$
- **Numerical Example:**
  $$\text{Net CIF Before Logistics} = 195.70 - 1.50 - 3.50 = ₹190.70\text{ /kg}$$
  $$\text{CIF}_{\text{INR, break-even}} = \frac{190.70}{1.0825} = ₹176.17\text{ /kg}$$
  $$\text{Break-Even CIF} = \frac{176.17 \times 1{,}000}{86.25} = \mathbf{\$2{,}042.5\text{ /MT}}$$
  $$\text{CIF Drop to Break-Even} = \left(\frac{2{,}042.5 - 3{,}038.9}{3{,}038.9}\right) \times 100 = \mathbf{-32.8\%}$$
- **Backend Implementation:** `calculate_break_even()` in `backend/app/services/arbitrage_service.py`.

---

### Metric 6: China Domestic Spot Benchmark (`china_spot_usd_mt`, `china_spot_rmb_mt`)
- **Business Definition:** The spot price of domestic bromine in Shandong province, China, converted to USD/MT on an ex-13% Chinese VAT basis. Serves as the primary indicator of global marginal production cost and producer operating rates.
- **Mathematical Formula:**
  $$\text{Ex-VAT Price (RMB/MT)} = \frac{\text{SunSirs Headline Quote (RMB/MT)}}{1.13}$$
  $$\text{China Spot (USD/MT)} = \frac{\text{Ex-VAT Price (RMB/MT)}}{\text{USD/CNY Exchange Rate}}$$
- **Observed Value (August 28, 2026):**
  $$\text{Headline Quote} = 38{,}200\text{ RMB/MT} \implies \text{Ex-VAT Quote} = 33{,}805.3\text{ RMB/MT} \implies \mathbf{\$2{,}980.0\text{ /MT}}$$
- **Backend Implementation:** `clean_china_price_data.py` & `overview_engine.py`.

---

### Metric 7: Defensible Commercial Price Corridor
- **Business Definition:** The target domestic contract price range that maximizes Agrocel's gross margin while preserving a structural incentive buffer for customers against imported spot materials.
- **Formulas:**
  $$\text{Floor Price (INR/kg)} = \max(220.0, \text{Agrocel August Realization}) = \mathbf{₹223.5\text{ /kg}}\quad (₹223{,}500\text{ /MT})$$
  $$\text{Target Price (INR/kg)} = \min(\text{True Landed} - 30.0, \max(\text{Agrocel Realization} + 15.0, 245.0)) = \mathbf{₹245.0\text{ /kg}}\quad (₹245{,}000\text{ /MT})$$
  $$\text{Ceiling Price (INR/kg)} = \text{True Landed} - 15.0 = \mathbf{₹273.7\text{ /kg}}\quad (₹273{,}700\text{ /MT})$$
- **Preserved Customer Buffer:**
  $$\text{Preserved Buffer} = 288.73 - 245.00 = \mathbf{₹43.73\text{ /kg}}\quad (+15.1\%\text{ discount below imports})$$
- **Backend Implementation:** `get_pricing_decision_outcome()` in `backend/app/services/arbitrage_service.py`.

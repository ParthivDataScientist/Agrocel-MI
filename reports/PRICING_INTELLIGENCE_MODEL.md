# Pricing Intelligence Model & Mathematical Methodology — Agrocel Market Intelligence

**Module:** Pricing Intelligence 2.0  
**Authority:** Single authoritative backend calculation pipeline (`arbitrage_service.py` + `pricing_service.py`)  
**Target Cutoff Date:** 31 August 2026 (Common Customs Baseline: February 2026)

---

## 1. Core Mathematical Formulations

### 1.1 Currency and Unit Normalization
All calculations strictly adhere to statutory metric standards:
$$1 \text{ Metric Ton (MT)} = 1{,}000 \text{ Kilograms (kg)}$$

Currency conversion applies contemporaneous period-matched RBI Reference Exchange Rates:
$$\text{Price}_{\text{INR/kg}} = \frac{\text{Price}_{\text{USD/MT}} \times \text{FX}_{\text{INR/USD}}}{1{,}000}$$
$$\text{Price}_{\text{USD/MT}} = \frac{\text{Price}_{\text{INR/kg}} \times 1{,}000}{\text{FX}_{\text{INR/USD}}}$$

### 1.2 Chinese Domestic Benchmark ex-VAT Conversion
Chinese market quotations (SunSirs, bulk spot) include a statutory 13% Value Added Tax (VAT). To enable accurate international CIF comparison:
$$\text{Spot}_{\text{ex-VAT (RMB/MT)}} = \frac{\text{Spot}_{\text{incl-VAT (RMB/MT)}}}{1 + 0.13}$$
$$\text{Spot}_{\text{USD/MT}} = \frac{\text{Spot}_{\text{ex-VAT (RMB/MT)}}}{\text{FX}_{\text{CNY/USD}}}$$

### 1.3 True Landed Import Parity (Customer Gate)
The landed cost into Indian chemical consumer clusters (Dahej, Ankleshwar, Panoli, Hyderabad, Chennai) is defined as:
$$\text{Landed Parity}_{\text{INR/kg}} = \text{CIF}_{\text{INR/kg}} \times \left(1 + \tau_{\text{effective}}\right) + C_{\text{port}} + C_{\text{inland}}$$
Where:
- $\text{CIF}_{\text{INR/kg}} = (\text{Assessed Customs CIF USD/MT} \times \text{FX}) / 1{,}000$
- $\text{Basic Customs Duty (BCD)} = 7.5\%$ (Statutory Customs Tariff item 2801 30 10)
- $\text{Social Welfare Surcharge (SWS)} = 10\%$ of BCD
- $\tau_{\text{effective}} = \text{BCD} \times (1 + \text{SWS}) = 7.5\% \times 1.10 = \mathbf{8.25\%}$
- $C_{\text{port}} = \mathbf{₹1.50/kg}$ (Customs clearance, port handling, wharfage, ISO tank demurrage allowance)
- $C_{\text{inland}} = \mathbf{₹3.50/kg}$ (Hazardous chemical ISO tank transport from Nhava Sheva/Hazira to consumer gate)

### 1.4 Pricing Headroom Cushion
Headroom represents the economic price premium an importer must pay over Agrocel's domestic contract delivery:
$$\text{Headroom}_{\text{INR/kg}} = \text{Landed Parity}_{\text{INR/kg}} - \text{Agrocel Realization}_{\text{INR/kg}}$$
$$\text{Headroom}_{\%} = \left(\frac{\text{Headroom}_{\text{INR/kg}}}{\text{Landed Parity}_{\text{INR/kg}}}\right) \times 100$$

### 1.5 Algebraic Break-Even CIF Inversion Point
The threshold foreign CIF price at which foreign imports become cost-competitive with Agrocel:
$$\text{Assessed CIF}_{\text{BE (INR/kg)}} = \frac{\text{Agrocel Realization}_{\text{INR/kg}} - (C_{\text{port}} + C_{\text{inland}})}{1 + \tau_{\text{effective}}}$$
$$\text{Break-Even CIF}_{\text{USD/MT}} = \frac{\text{Assessed CIF}_{\text{BE (INR/kg)}} \times 1{,}000}{\text{FX}_{\text{INR/USD}}}$$

$$\text{Inversion Distance}_{\%} = \left(\frac{\text{Break-Even CIF}_{\text{USD/MT}} - \text{Current CIF}_{\text{USD/MT}}}{\text{Current CIF}_{\text{USD/MT}}}\right) \times 100$$

---

## 2. Quantitative Baseline & Scenario Specifications

### 2.1 Baseline Metrics (Audited Historical Data)
- **Indian Customs Import Benchmark (Feb 2026):** \$3,038.90/MT (₹262.11/kg CIF)
- **True Landed Parity:** **₹288.73/kg** (\$3,347.60/MT)
- **Agrocel Contract Realization:**
  - February 2026 baseline: **₹195.67/kg** (Headroom: +₹93.03/kg, +32.2%)
  - August 2026 contract: **₹223.51/kg** (Headroom: +₹65.22/kg, +22.6%)
- **China Spot Benchmark (Aug 2026):** \$2,980.0/MT (38,200 RMB/MT ex-VAT)
- **Indian Export FOB Benchmark (Feb 2026):** \$3,216.90/MT (₹277.4/kg equivalent)

### 2.2 Commercial Pricing Corridor Methodology
1. **Floor (Defensive Boundary):** ₹220.0 to ₹223.5/kg. Prevents any volume attrition to domestic competitors (Archean, Satyesh) who export merchant volumes to China.
2. **Target (Commercial Realization Target):** **₹245.0/kg**.
   - Captures **+₹21.49/kg** (+\$249/MT) of margin expansion above August realization.
   - Retains a substantial buffer of **₹43.73/kg (15.1%)** below landed import parity, ensuring zero threat of customer defection to Dead Sea or US imports.
3. **Ceiling (Regulatory & Parity Cap):** **₹273.70/kg** (95% of true landed import parity). Beyond this level, large pharma and agrochemical buyers actively initiate import substitution orders.

### 2.3 The Four Decision Scenarios
| Scenario Name | Catalysts & Triggers | Foreign CIF Assumption | True Landed Parity | Target Price Corridor | Recommended Action |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Base Case (Status Quo)** | Chinese spot holds \$2,980–\$3,050/MT; steady Dahej demand | \$3,000 / MT | ₹285.2 / kg | **₹240.0 – ₹248.0 / kg** | Advance Q3-Q4 contracts to ₹245/kg with quarterly fuel/FX escalator. |
| **2. Winter Tightening (Bullish)** | Northern China freeze-downs curtail brine; Albemarle raises export floor | \$3,400 / MT | ₹321.1 / kg | **₹260.0 – ₹270.0 / kg** | Push domestic pricing aggressively to ₹265/kg; offer guaranteed volume priority. |
| **3. Supply Recovery (Bearish)** | Chinese domestic capacity expands; import CIF softens to \$2,600 | \$2,600 / MT | ₹249.2 / kg | **₹220.0 – ₹228.0 / kg** | Hold firm at ₹225/kg; highlight domestic lead-time advantages over sea freight. |
| **4. Demand Weakening (Defensive)** | Agrochemical technical export slowdown; downstream destocking | \$2,800 / MT | ₹267.2 / kg | **₹212.0 – ₹220.0 / kg** | Protect volume with key accounts at ₹218/kg; tie contracts to multi-quarter commitments. |

---

## 3. Data Dependencies & Integrity Rules

1. **No Synthetic Extrapolations:** No forecast or simulation will ever be written into the historical database tables.
2. **Clear Vintage Transparency:** When Feb 2026 Customs imports are presented alongside Aug 2026 China spot or Aug 2026 Agrocel realization, the exact source date and data status badge (`HISTORICAL_COMMON_BASELINE`) must be explicitly displayed.
3. **Traceability:** Every metric displayed in the UI is directly mapped to a backend calculation function and SQL query.

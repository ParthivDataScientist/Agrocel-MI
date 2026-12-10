# Pricing Intelligence 2.0 — Frontend Design Specification & Information Architecture

**Target Role:** Senior Product Designer & Full-Stack Architect  
**Design Paradigm:** Premium Editorial Industrial Intelligence Terminal (light theme, high-density typographic hierarchy, Fraunces serif headlines, tabular numeral alignment, restrained slate/emerald/amber color palette).

---

## 1. Executive Summary & Design Principles

The redesigned Pricing Intelligence page is structured around an 8-section management narrative. Rather than displaying isolated KPI tiles or disconnected charts, every section builds upon the previous one to answer:

1. **Where does the market stand today?** (Section 1: Executive Intelligence)
2. **What are all the benchmark pricing references?** (Section 2: Landscape)
3. **How does Agrocel compare with the external market over time?** (Section 3: Realization vs Market)
4. **How does foreign product land into India?** (Section 4: Landed Parity Bridge)
5. **How much pricing headroom do we command, and when does import substitution threaten us?** (Section 5: Commercial Headroom)
6. **What fundamental forces are driving prices up or down?** (Section 6: Supply & Demand Drivers)
7. **Where are we in the historical commodity supercycle?** (Section 7: Historical Context & Volatility)
8. **What contract pricing should management execute?** (Section 8: Pricing Decision & Scenario Engine)

---

## 2. Information Architecture (The 8 Dedicated Zones)

### SECTION 1 — Pricing Executive Intelligence
- **Hero Executive Headline:** Real-time synthesized market posture ("BULLISH CONSOLIDATION / STRONG DOMESTIC HEADROOM").
- **Core Intelligence Strip (6 Metrics):**
  1. *China Spot Benchmark:* \$2,980.0/MT (38,200 RMB/MT ex-VAT, Aug 2026).
  2. *True Landed Import Parity:* ₹288.73/kg (\$3,347.6/MT CIF gate equivalent, Feb 2026).
  3. *Agrocel Contract Realization:* ₹223.51/kg (\$2,580/MT, Aug 2026).
  4. *Headroom Cushion:* +₹65.22/kg to +₹93.03/kg (+22.6% to +32.2%).
  5. *Indian Export Unit Value:* \$3,216.9/MT (₹277.4/kg export netback, Feb 2026).
  6. *RBI Reference FX:* ₹86.25 / USD.
- **Narrative Assessment Box:** Concise, unvarnished synthesis of market conditions, supply constraints, and pricing momentum.
- **Global Currency & Unit Toggle:** Allows one-click switching between `INR/kg` and `USD/MT` across all sections.

### SECTION 2 — The Market Pricing Landscape
- **5-Benchmark Comparative Grid:**
  1. China Spot (Shandong ex-works ex-13% VAT)
  2. Indian Customs Import CIF (Nhava Sheva / Hazira)
  3. Indian Customs Export FOB (Mundra / Nhava Sheva to China)
  4. Agrocel Contract Realization (Pan-India delivered net of discounts)
  5. Indian Merchant Peer Export Netback (Archean / Satyesh FOB realizations)
- **Visual Presentation:** Clean tabular comparison cards with basis of delivery, currency, observation vintage, and spread relative to Agrocel.

### SECTION 3 — Agrocel Realization vs Market
- **Interactive Multi-Series Time-Series Chart:**
  - Track 4 series simultaneously from 2023 to 2026:
    - Line 1: China Spot (converted to comparable basis)
    - Line 2: Indian Import Landed Parity
    - Line 3: Indian Export FOB Unit Value
    - Line 4: Agrocel Actual Realization (area fill highlight)
- **Interactive Series Toggles:** Checkboxes to isolate or overlay individual price curves.
- **Spread Delta Meter:** Visual gauge showing the expansion or contraction of domestic discounts over time.

### SECTION 4 — Pricing Bridge & Import Parity (Landed Cost Waterfall)
- **Dynamic Step-by-Step Waterfall Visualization:**
  - Bar 1: Base CIF (USD $\to$ INR conversion)
  - Bar 2: Basic Customs Duty (BCD 7.5%)
  - Bar 3: Social Welfare Surcharge (SWS 10% on BCD = 0.75% effective)
  - Bar 4: Port Handling & Terminal Charges (₹1.50/kg)
  - Bar 5: Inland Transportation to Cluster (₹3.50/kg)
  - Total: True Landed Parity (₹288.73/kg)
- **Interactive Tariff & Logistics Simulator:**
  - BCD Slider (0.0% to 15.0%, default 7.5%)
  - Port Handling Slider (₹0.50 to ₹4.00/kg)
  - Inland Freight Slider (₹1.00 to ₹7.00/kg)
  - Real-time recalculation of landed gate parity and headroom cushion.

### SECTION 5 — Pricing Headroom & Commercial Opportunity
- **Headroom Depth & Sensitivity Matrix:**
  - Current buffer calculation: $₹288.73 - ₹223.51 = \mathbf{₹65.22/kg}$ (vs. Aug contract) or $₹288.73 - ₹195.67 = \mathbf{₹93.03/kg}$ (vs. Feb baseline).
  - Break-Even Inversion Analysis: foreign CIF must fall by **-32.8%** (from \$3,038.9 to \$2,042.5/MT) before imports threaten Agrocel's domestic contracts.
  - Revenue Capture Potential: +₹21.49/kg margin expansion potential into domestic renewals without risking import substitution.

### SECTION 6 — Supply & Demand Price Drivers
- **Structured Macro Catalyst Feed:**
  - Real database records from `intelligence_items` categorized into:
    - *Supply Disruptions:* China winter brine shutdowns, environmental curtailments.
    - *Demand Shifts:* Agrochemical intermediate consumption in Dahej/Ankleshwar, flame retardant pull in China/US.
    - *Competitor Dynamics:* Archean expansion timing, ICL allocation to domestic Israeli market.
  - Verification badges: `VERIFIED EVENT` vs `MARKET INTERPRETATION`.

### SECTION 7 — Price Movement & Historical Context
- **Supercycle Contextual Chart (2021 to 2026):**
  - Traces the historic peak of \$10,900/MT (Oct 2021), the crash to \$2,300/MT (Q1 2024), and the disciplined consolidation above \$3,000/MT in 2025-2026.
  - Key Cycle Statistics:
    - Peak: \$10,900/MT
    - Trough: \$2,350/MT
    - Current Recovery: +26.8% off bottom
    - 30-Day Volatility: Low (1.4% standard deviation)
    - MoM Trend: +1.2% (Steady upward bias)

### SECTION 8 — Pricing Decision & Scenario Engine
- **Strategic Price Corridor Visualization:**
  - Visual corridor meter:
    - Floor: ₹220.0 – ₹223.5/kg (Defends existing contract volume)
    - Target: ₹245.0/kg (Captures +₹21.5/kg margin while keeping a ₹43.7/kg moat below imports)
    - Ceiling: ₹273.7/kg (Matches 95% of import parity)
- **4 Interactive Macro Scenarios:**
  1. *Base Case (Status Quo):* Chinese supply stable, import CIF ~\$3,000/MT $\to$ Target ₹245/kg.
  2. *Winter Tightening (Bullish):* Northern China freeze-down, CIF surges to \$3,400/MT $\to$ Target ₹265/kg.
  3. *Supply Recovery (Bearish):* Chinese brine expansion, CIF drops to \$2,600/MT $\to$ Target ₹225/kg.
  4. *Demand Weakening (Defensive):* Downstream pharma slowdown, import CIF ~\$2,800/MT $\to$ Target ₹215/kg.
- **Actionable Commercial Protocol:** Step-by-step guidance for contract renegotiation, quarterly indexing, and customer allocation.

---

## 3. Visual Styling & Component Hierarchy

- **Color Palette:**
  - Slate Dark: `#0f172a` (Primary typography, executive badges)
  - Pure White / Off-white: `#ffffff` / `#f8fafc` (Card surfaces, clean separation)
  - Emerald Forest: `#059669` / `#10b981` (Headroom cushion, competitive advantage, positive spreads)
  - Amber Gold: `#d97706` / `#f59e0b` (Caution, moderate spreads, scenario highlights)
  - Slate Border: `#e2e8f0` (Subtle 1px boundaries, zero heavy drop-shadows)
- **Typography:**
  - Headings: `Fraunces`, serif, font-weight 700 / 600.
  - Body & Labels: `Inter`, sans-serif, font-weight 400 / 500.
  - Numbers & Data: Tabular numerals (`font-mono` / tabular-nums).

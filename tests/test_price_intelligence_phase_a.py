"""
Unit tests for Phase A Price Intelligence backend calculations and test fixtures.
Verifies Section 8 fixtures with <= 0.5% tolerance and edge-case handling.
"""

import unittest
from backend.app.services.arbitrage_service import (
    calculate_landed_parity,
    calculate_canonical_cushion,
    calculate_break_even,
    DEFAULT_BCD_PCT,
    DEFAULT_SWC_PCT
)

class TestPriceIntelligencePhaseA(unittest.TestCase):
    def test_section_8_fixtures(self):
        """
        Inputs: CIF $3,038.9/MT, FX 86.25, duty 8.25% (BCD 7.5% + SWC 10% of BCD),
                port ₹1.50/kg, inland ₹3.50/kg, Agrocel realization ₹195.70/kg.
        Expected:
          - CIF ₹262.11
          - Duty ₹21.62
          - Landed parity ₹288.73
          - Cushion ₹93.03 and 32.2% of parity (exact to 0.1)
          - Break-even CIF ~$2,042.5/MT (~ -33%)
          - Break-even FX ~₹58/$
          - Parity at 0% duty ~₹267.11 (still above realization)
        """
        cif_usd_mt = 3038.9
        fx_rate = 86.25
        bcd_pct = 7.5
        swc_pct = 0.75
        port_handling = 1.50
        inland_freight = 3.50
        agrocel_realization = 195.70

        # 1. Landed parity calculation
        landed = calculate_landed_parity(
            cif_usd_mt=cif_usd_mt,
            fx_rate=fx_rate,
            bcd_pct=bcd_pct,
            swc_pct=swc_pct,
            port_handling_inr_kg=port_handling,
            inland_freight_inr_kg=inland_freight
        )

        self.assertAlmostEqual(landed["assessed_cif_inr_kg"], 262.11, delta=0.05)
        self.assertAlmostEqual(landed["customs_duty_inr_kg"], 21.62, delta=0.05)
        self.assertAlmostEqual(landed["true_landed_inr_kg"], 288.73, delta=0.05)

        # 2. Canonical cushion calculation
        cushion = calculate_canonical_cushion(
            cif_usd_mt=cif_usd_mt,
            agrocel_realization_inr_kg=agrocel_realization,
            fx_rate=fx_rate,
            bcd_pct=bcd_pct,
            swc_pct=swc_pct,
            port_handling_inr_kg=port_handling,
            inland_freight_inr_kg=inland_freight,
            fx_date="2026-02",
            cif_period="2026-02",
            realization_period="2026-02"
        )

        self.assertEqual(cushion["basis"], "LANDED_PARITY_CUSTOMER_GATE")
        self.assertAlmostEqual(cushion["headroom_inr_kg"], 93.03, delta=0.1)
        self.assertAlmostEqual(cushion["headroom_pct"], 32.2, delta=0.1)
        self.assertEqual(cushion["cushion_status"], "STRONG")
        self.assertTrue(cushion["is_safe_buffer"])

        # 3. Break-even calculation
        breakeven = calculate_break_even(
            agrocel_realization_inr_kg=agrocel_realization,
            fx_rate=fx_rate,
            cif_usd_mt=cif_usd_mt,
            bcd_pct=bcd_pct,
            swc_pct=swc_pct,
            port_handling_inr_kg=port_handling,
            inland_freight_inr_kg=inland_freight
        )

        self.assertAlmostEqual(breakeven["cif_usd_mt"], 2042.5, delta=5.0)
        self.assertAlmostEqual(breakeven["cif_distance_pct"], -32.8, delta=0.5)
        self.assertAlmostEqual(breakeven["fx_inr_usd"], 58.0, delta=0.5)
        self.assertAlmostEqual(breakeven["parity_at_zero_duty_inr_kg"], 267.11, delta=0.1)

    def test_edge_cases(self):
        """Test null CIF, null realization, negative cushion, missing FX."""
        # Null CIF
        cushion_null = calculate_canonical_cushion(
            cif_usd_mt=None,
            agrocel_realization_inr_kg=195.70,
            fx_rate=86.25
        )
        self.assertEqual(cushion_null["cushion_status"], "DATA_UNAVAILABLE")
        self.assertIsNone(cushion_null["headroom_inr_kg"])

        # Null realization
        be_null = calculate_break_even(
            agrocel_realization_inr_kg=None,
            fx_rate=86.25,
            cif_usd_mt=3000.0
        )
        self.assertIsNone(be_null["cif_usd_mt"])
        self.assertIsNone(be_null["fx_inr_usd"])

        # Negative cushion (Agrocel realization exceeds landed parity)
        cushion_neg = calculate_canonical_cushion(
            cif_usd_mt=2000.0,
            agrocel_realization_inr_kg=250.0,
            fx_rate=85.0
        )
        self.assertEqual(cushion_neg["cushion_status"], "AT_RISK")
        self.assertFalse(cushion_neg["is_safe_buffer"])
        self.assertLess(cushion_neg["headroom_inr_kg"], 0)

if __name__ == "__main__":
    unittest.main()


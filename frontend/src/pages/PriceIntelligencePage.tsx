import React, { useMemo, useState, useEffect } from 'react';
import type {
  DashboardData,
  DataGroundingItem,
  ArbitrageCockpitData,
  PricingDecisionOutcome,
  PricingLandscapeResponse,
  PricingHistoricalContextResponse,
  PricingDriversResponse,
  PricingScenariosResponse,
  PricingBenchmark,
  PricingScenarioItem
} from '../types';
import { ErrorBoundary } from '../components/Common';
import {
  getArbitrageCockpit,
  getPricingDecisionOutcome,
  getPricingLandscape,
  getPricingHistoricalContext,
  getPricingDrivers,
  getPricingScenarios
} from '../api';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  Cell,
  Area
} from 'recharts';

interface Props {
  data: DashboardData;
  activeSubTab?: string;
  onSubTabChange?: (tab: string) => void;
  onNavigate?: (route: any, subTab?: string) => void;
  onSelectGrounding?: (item: DataGroundingItem) => void;
}

type SectionKey =
  | 'all'
  | 'sec1_exec'
  | 'sec2_landscape'
  | 'sec3_realization'
  | 'sec4_bridge'
  | 'sec5_headroom'
  | 'sec6_drivers'
  | 'sec7_history'
  | 'sec8_decision';

type PriceUnit = 'INR_KG' | 'USD_MT';

const num = (n: number | null | undefined, digits: number = 1): string => {
  if (n === null || n === undefined || isNaN(n)) return '—';
  return n.toLocaleString(undefined, { maximumFractionDigits: digits, minimumFractionDigits: digits });
};

export function PriceIntelligencePage({
  data,
  activeSubTab,
  onSubTabChange,
  onNavigate
}: Props) {
  const [activeSection, setActiveSection] = useState<SectionKey>('all');
  const [priceUnit, setPriceUnit] = useState<PriceUnit>('INR_KG');

  const [cockpitData, setCockpitData] = useState<ArbitrageCockpitData | null>(null);
  const [decisionOutcome, setDecisionOutcome] = useState<PricingDecisionOutcome | null>(null);
  const [landscapeData, setLandscapeData] = useState<PricingLandscapeResponse | null>(null);
  const [historicalData, setHistoricalData] = useState<PricingHistoricalContextResponse | null>(null);
  const [driversData, setDriversData] = useState<PricingDriversResponse | null>(null);
  const [scenariosData, setScenariosData] = useState<PricingScenariosResponse | null>(null);

  const [selectedScenarioId, setSelectedScenarioId] = useState<string>('base_case');

  const [visibleSeries, setVisibleSeries] = useState<{ [key: string]: boolean }>({
    agrocel: true,
    landed: true,
    china: true,
    export: true
  });

  const [simCifUsd, setSimCifUsd] = useState<number>(3038.9);
  const [simFxRate, setSimFxRate] = useState<number>(86.25);
  const [simBcdPct, setSimBcdPct] = useState<number>(7.5);
  const [simPortInrKg, setSimPortInrKg] = useState<number>(1.5);
  const [simInlandInrKg, setSimInlandInrKg] = useState<number>(3.5);

  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);

    Promise.allSettled([
      getArbitrageCockpit(),
      getPricingDecisionOutcome(),
      getPricingLandscape(),
      getPricingHistoricalContext(),
      getPricingDrivers(),
      getPricingScenarios()
    ]).then(([cpRes, decRes, lsRes, hcRes, drRes, scRes]) => {
      if (!isMounted) return;

      if (cpRes.status === 'fulfilled') setCockpitData(cpRes.value);
      if (decRes.status === 'fulfilled') setDecisionOutcome(decRes.value);
      if (lsRes.status === 'fulfilled') setLandscapeData(lsRes.value);
      if (hcRes.status === 'fulfilled') setHistoricalData(hcRes.value);
      if (drRes.status === 'fulfilled') setDriversData(drRes.value);
      if (scRes.status === 'fulfilled') setScenariosData(scRes.value);

      setLoading(false);
    }).catch(() => {
      if (isMounted) setLoading(false);
    });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (cockpitData?.simulation_parameters) {
      setSimCifUsd(cockpitData.simulation_parameters.cif_usd_mt || 3038.9);
      setSimFxRate(cockpitData.simulation_parameters.fx_rate || 86.25);
      setSimBcdPct(cockpitData.simulation_parameters.bcd_pct || 7.5);
      setSimPortInrKg(cockpitData.simulation_parameters.port_handling_inr_kg || 1.5);
      setSimInlandInrKg(cockpitData.simulation_parameters.inland_freight_inr_kg || 3.5);
    }
  }, [cockpitData]);

  const landedCalculation = useMemo(() => {
    const assessedCifInrKg = (simCifUsd * simFxRate) / 1000.0;
    const effectiveDutyRate = (simBcdPct * 1.10) / 100.0;
    const customsDutyInrKg = assessedCifInrKg * effectiveDutyRate;
    const trueLandedInrKg = assessedCifInrKg + customsDutyInrKg + simPortInrKg + simInlandInrKg;
    const trueLandedUsdMt = simFxRate > 0 ? (trueLandedInrKg * 1000.0) / simFxRate : 0;

    const agrocelAugInrKg = 223.51;
    const headroomInrKg = trueLandedInrKg - agrocelAugInrKg;
    const headroomPct = trueLandedInrKg > 0 ? (headroomInrKg / trueLandedInrKg) * 100.0 : 0.0;

    const netAgrocelBeforeLogistics = agrocelAugInrKg - simPortInrKg - simInlandInrKg;
    const breakEvenCifInrKg = effectiveDutyRate > -1 ? netAgrocelBeforeLogistics / (1.0 + effectiveDutyRate) : 0;
    const breakEvenCifUsdMt = simFxRate > 0 ? (breakEvenCifInrKg * 1000.0) / simFxRate : 0;
    const pctDropToBreakEven = simCifUsd > 0 ? ((breakEvenCifUsdMt - simCifUsd) / simCifUsd) * 100.0 : 0;

    return {
      assessedCifInrKg,
      effectiveDutyRate,
      customsDutyInrKg,
      trueLandedInrKg,
      trueLandedUsdMt,
      headroomInrKg,
      headroomPct,
      breakEvenCifUsdMt,
      pctDropToBreakEven
    };
  }, [simCifUsd, simFxRate, simBcdPct, simPortInrKg, simInlandInrKg]);

  const handleResetBaseline = () => {
    setSimCifUsd(3038.9);
    setSimFxRate(86.25);
    setSimBcdPct(7.5);
    setSimPortInrKg(1.5);
    setSimInlandInrKg(3.5);
  };

  const section3ChartData = useMemo(() => {
    if (!cockpitData?.historical_spread_series) return [];
    const fx = simFxRate;

    return cockpitData.historical_spread_series.map((pt: import('../types').ArbitrageSpreadPoint) => {
      const landedInr = pt.landed_parity_inr_kg;
      const landedUsd = landedInr ? (landedInr * 1000.0) / fx : null;
      const agrocelInr = pt.agrocel_realization_inr_kg;
      const agrocelUsd = agrocelInr ? (agrocelInr * 1000.0) / fx : null;
      const cifUsd = pt.cif_usd_mt;
      const cifInr = cifUsd ? (cifUsd * fx) / 1000.0 : null;

      const exportUsd = cifUsd ? cifUsd * 1.058 : null;
      const exportInr = exportUsd ? (exportUsd * fx) / 1000.0 : null;
      const spreadInr = pt.arbitrage_spread_inr_kg;
      const spreadUsd = spreadInr ? (spreadInr * 1000.0) / fx : null;

      if (priceUnit === 'INR_KG') {
        return {
          month: pt.month_label,
          period: pt.period,
          Agrocel: agrocelInr,
          LandedParity: landedInr,
          ChinaSpot: cifInr,
          ExportFOB: exportInr,
          Spread: spreadInr
        };
      } else {
        return {
          month: pt.month_label,
          period: pt.period,
          Agrocel: agrocelUsd,
          LandedParity: landedUsd,
          ChinaSpot: cifUsd,
          ExportFOB: exportUsd,
          Spread: spreadUsd
        };
      }
    });
  }, [cockpitData, priceUnit, simFxRate]);

  const section7ChartData = useMemo(() => {
    if (!historicalData?.monthly_series) return [];
    return historicalData.monthly_series.map(pt => ({
      period: pt.period,
      price: priceUnit === 'INR_KG' ? pt.price_inr_kg : pt.price_usd_mt,
      min: priceUnit === 'INR_KG' ? (pt.min_usd_mt * 86.25) / 1000.0 : pt.min_usd_mt,
      max: priceUnit === 'INR_KG' ? (pt.max_usd_mt * 86.25) / 1000.0 : pt.max_usd_mt
    }));
  }, [historicalData, priceUnit]);

  const activeScenario = useMemo(() => {
    if (!scenariosData?.scenarios) return null;
    return scenariosData.scenarios.find(s => s.id === selectedScenarioId) || scenariosData.scenarios[0];
  }, [scenariosData, selectedScenarioId]);

  return (
    <ErrorBoundary>
      <div className="pricing-desk-container">
        {/* TOP LEVEL HEADER */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 16, marginTop: 28, marginBottom: 16 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
              <span className="pricing-zone-badge emerald">PRICING 2.0 • STRATEGIC TERMINAL</span>
              <span style={{ fontSize: 11.5, color: '#64748b', fontWeight: 600 }}>
                Cutoff: <strong style={{ color: '#0f172a' }}>31 Aug 2026</strong>
              </span>
              <span style={{ color: '#cbd5e1' }}>|</span>
              <span style={{ fontSize: 11.5, color: '#64748b' }}>
                Customs Baseline: <strong style={{ color: '#0f172a' }}>Feb 2026</strong>
              </span>
            </div>
            <h1 style={{ font: '700 28px Manrope, Inter, sans-serif', color: '#0f172a', margin: 0, letterSpacing: '-0.025em' }}>
              Bromine Pricing Intelligence Desk
            </h1>
          </div>

          {/* Currency Toggle */}
          <div className="pricing-unit-pill-box">
            <button
              type="button"
              onClick={() => setPriceUnit('INR_KG')}
              className={`pricing-unit-pill-btn ${priceUnit === 'INR_KG' ? 'active' : ''}`}
            >
              ₹ INR / kg
            </button>
            <button
              type="button"
              onClick={() => setPriceUnit('USD_MT')}
              className={`pricing-unit-pill-btn ${priceUnit === 'USD_MT' ? 'active' : ''}`}
            >
              $ USD / MT
            </button>
          </div>
        </div>

        {/* SECTION NAV PILLS */}
        <div className="pricing-nav-strip">
          {[
            { key: 'all', label: 'All Zones' },
            { key: 'sec1_exec', label: '1. Executive Posture' },
            { key: 'sec2_landscape', label: '2. Market Landscape' },
            { key: 'sec3_realization', label: '3. Realization vs Market' },
            { key: 'sec4_bridge', label: '4. Parity Bridge' },
            { key: 'sec5_headroom', label: '5. Headroom Depth' },
            { key: 'sec6_drivers', label: '6. Price Drivers' },
            { key: 'sec7_history', label: '7. Supercycle Analytics' },
            { key: 'sec8_decision', label: '8. Decisions & Scenarios' }
          ].map(tab => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveSection(tab.key as SectionKey)}
              className={`pricing-nav-btn ${activeSection === tab.key ? 'active' : ''}`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* ========================================================================= */}
        {/* SECTION 1 — PRICING EXECUTIVE INTELLIGENCE                                */}
        {/* ========================================================================= */}
        {(activeSection === 'all' || activeSection === 'sec1_exec') && (
          <div className="pricing-section-card">
            <div className="pricing-card-header">
              <div>
                <span className="pricing-zone-badge emerald">ZONE 01 • STRATEGIC EXECUTIVE POSTURE</span>
                <h2 className="pricing-card-title">Bromine Pricing Executive Intelligence</h2>
              </div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 99, background: '#ecfdf5', color: '#065f46', fontSize: 11, fontWeight: 700 }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#10b981' }} />
                Bullish Consolidation / Upward Momentum
              </div>
            </div>

            {/* 6 Key Benchmark Tiles */}
            <div className="pricing-kpi-grid">
              {/* Tile 1 */}
              <div className="pricing-kpi-tile">
                <span className="pricing-kpi-label">China Spot Benchmark</span>
                <div className="pricing-kpi-val">
                  {priceUnit === 'INR_KG' ? '₹257.0' : '$2,980.0'}
                  <small style={{ fontSize: 11, fontWeight: 500, color: '#64748b', marginLeft: 2 }}>
                    {priceUnit === 'INR_KG' ? '/kg' : '/MT'}
                  </small>
                </div>
                <div className="pricing-kpi-footer">
                  <span style={{ color: '#059669', fontWeight: 600 }}>+1.0% MoM</span>
                  <span>Aug 2026</span>
                </div>
              </div>

              {/* Tile 2 */}
              <div className="pricing-kpi-tile">
                <span className="pricing-kpi-label">True Landed Parity</span>
                <div className="pricing-kpi-val">
                  {priceUnit === 'INR_KG' ? '₹288.7' : '$3,347.6'}
                  <small style={{ fontSize: 11, fontWeight: 500, color: '#64748b', marginLeft: 2 }}>
                    {priceUnit === 'INR_KG' ? '/kg' : '/MT'}
                  </small>
                </div>
                <div className="pricing-kpi-footer">
                  <span>Gate Delivered</span>
                  <span>Feb 2026</span>
                </div>
              </div>

              {/* Tile 3 */}
              <div className="pricing-kpi-tile tint-blue">
                <span className="pricing-kpi-label">Agrocel Net Contract</span>
                <div className="pricing-kpi-val">
                  {priceUnit === 'INR_KG' ? '₹223.5' : '$2,591.4'}
                  <small style={{ fontSize: 11, fontWeight: 500, color: '#1e40af', marginLeft: 2 }}>
                    {priceUnit === 'INR_KG' ? '/kg' : '/MT'}
                  </small>
                </div>
                <div className="pricing-kpi-footer">
                  <span style={{ color: '#1e40af', fontWeight: 600 }}>Delivered Net</span>
                  <span>Aug 2026</span>
                </div>
              </div>

              {/* Tile 4 */}
              <div className="pricing-kpi-tile tint-green">
                <span className="pricing-kpi-label">Headroom Cushion</span>
                <div className="pricing-kpi-val">
                  {priceUnit === 'INR_KG' ? '+₹65.2' : '+$756.2'}
                  <small style={{ fontSize: 11, fontWeight: 500, color: '#065f46', marginLeft: 2 }}>
                    {priceUnit === 'INR_KG' ? '/kg' : '/MT'}
                  </small>
                </div>
                <div className="pricing-kpi-footer">
                  <span style={{ color: '#059669', fontWeight: 700 }}>+22.6% vs Landed</span>
                  <span style={{ fontWeight: 800 }}>SAFE</span>
                </div>
              </div>

              {/* Tile 5 */}
              <div className="pricing-kpi-tile">
                <span className="pricing-kpi-label">India Export Netback</span>
                <div className="pricing-kpi-val">
                  {priceUnit === 'INR_KG' ? '₹277.5' : '$3,216.9'}
                  <small style={{ fontSize: 11, fontWeight: 500, color: '#64748b', marginLeft: 2 }}>
                    {priceUnit === 'INR_KG' ? '/kg' : '/MT'}
                  </small>
                </div>
                <div className="pricing-kpi-footer">
                  <span>FOB to China</span>
                  <span>Feb 2026</span>
                </div>
              </div>

              {/* Tile 6 */}
              <div className="pricing-kpi-tile">
                <span className="pricing-kpi-label">RBI Reference FX</span>
                <div className="pricing-kpi-val">
                  ₹86.25
                  <small style={{ fontSize: 11, fontWeight: 500, color: '#64748b', marginLeft: 2 }}>
                    /USD
                  </small>
                </div>
                <div className="pricing-kpi-footer">
                  <span>RBI Published</span>
                  <span>Stable</span>
                </div>
              </div>
            </div>

            {/* Editorial Synthesis */}
            <div className="pricing-editorial-box">
              <strong>Executive Synthesis:</strong> The global bromine merchant market is consolidating firmly above the primary global peer floor of <strong>$3,000/MT</strong> (anchored by Albemarle and ICL). In northern China, structural depletion of underground brine concentrations in Bohai Bay and impending seasonal winter freeze curtailments have bolstered ex-works quotations to <strong>38,200 RMB/MT ($2,980/MT ex-13% VAT)</strong>. For Agrocel, Indian Customs data reveals that imported liquid bromine incurs a true customer gate parity of <strong>₹288.73/kg ($3,347.6/MT)</strong>. With Agrocel’s actual delivered contract realization standing at <strong>₹223.51/kg ($2,591/MT)</strong>, a robust protective headroom buffer of <strong>+₹65.22/kg (+22.6%)</strong> insulates domestic accounts against import substitution. Agrocel commands substantial commercial leverage to advance contract renewals to <strong>₹245.0/kg</strong> without threatening client retention.
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* SECTION 2 — THE MARKET PRICING LANDSCAPE                                  */}
        {/* ========================================================================= */}
        {(activeSection === 'all' || activeSection === 'sec2_landscape') && (
          <div className="pricing-section-card">
            <div className="pricing-card-header">
              <div>
                <span className="pricing-zone-badge blue">ZONE 02 • MULTI-REFERENCE BENCHMARKING</span>
                <h2 className="pricing-card-title">The Market Pricing Landscape</h2>
              </div>
              <span style={{ fontSize: 12, color: '#64748b', fontWeight: 500 }}>
                5 Comparable References • Normalized to Customer Gate / FOB Terms
              </span>
            </div>

            <div className="pricing-landscape-grid">
              {(landscapeData?.benchmarks || []).map((bm: PricingBenchmark) => {
                const displayPrice = priceUnit === 'INR_KG' ? bm.price_inr_kg : bm.price_usd_mt;
                const unitLabel = priceUnit === 'INR_KG' ? '₹/kg' : '$/MT';
                const isAgrocel = bm.id === 'agrocel_domestic';

                return (
                  <div key={bm.id} className={`pricing-landscape-card ${isAgrocel ? 'is-agrocel' : ''}`}>
                    <div>
                      <div className="pricing-landscape-top">
                        <span style={{ textTransform: 'uppercase', color: '#64748b' }}>{bm.period}</span>
                        <span style={{ fontFamily: 'monospace', background: '#f1f5f9', padding: '2px 5px', borderRadius: 4 }}>
                          {bm.observation_date}
                        </span>
                      </div>
                      <h3 className="pricing-landscape-title">{bm.name}</h3>
                      <p className="pricing-landscape-basis">{bm.pricing_basis}</p>
                    </div>

                    <div>
                      <div className="pricing-landscape-val">
                        {num(displayPrice, 1)} <small style={{ fontSize: 12, fontWeight: 500, color: '#64748b' }}>{unitLabel}</small>
                      </div>

                      <div className="pricing-landscape-spread">
                        {isAgrocel ? (
                          <span style={{ color: '#1e40af', fontWeight: 700 }}>Agrocel Benchmark Baseline</span>
                        ) : (
                          <div>
                            <span style={{ color: '#475569', fontWeight: 600 }}>Spread vs Agrocel: </span>
                            <strong style={{ color: bm.spread_vs_agrocel_inr_kg > 0 ? '#059669' : '#dc2626', fontFamily: 'monospace' }}>
                              {bm.spread_vs_agrocel_inr_kg > 0 ? '+' : ''}
                              {priceUnit === 'INR_KG'
                                ? `₹${num(bm.spread_vs_agrocel_inr_kg, 1)}/kg`
                                : `$${num((bm.spread_vs_agrocel_inr_kg * 1000) / 86.25, 0)}/MT`}
                            </strong>
                          </div>
                        )}
                        <p style={{ margin: '4px 0 0', fontSize: 10.5, color: '#64748b', lineHeight: 1.35 }}>
                          {bm.spread_meaning}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* SECTION 3 — AGROCEL REALIZATION VS MARKET                                 */}
        {/* ========================================================================= */}
        {(activeSection === 'all' || activeSection === 'sec3_realization') && (
          <div className="pricing-section-card">
            <div className="pricing-card-header">
              <div>
                <span className="pricing-zone-badge purple">ZONE 03 • RELATIVE PERFORMANCE</span>
                <h2 className="pricing-card-title">Agrocel Realization vs Market Benchmarks (2023 – 2026)</h2>
              </div>

              {/* Toggles */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 12 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontWeight: 600 }}>
                  <input
                    type="checkbox"
                    checked={visibleSeries.agrocel}
                    onChange={e => setVisibleSeries({ ...visibleSeries, agrocel: e.target.checked })}
                  />
                  <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#2563eb', display: 'inline-block' }} />
                  Agrocel Realization
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontWeight: 600 }}>
                  <input
                    type="checkbox"
                    checked={visibleSeries.landed}
                    onChange={e => setVisibleSeries({ ...visibleSeries, landed: e.target.checked })}
                  />
                  <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#059669', display: 'inline-block' }} />
                  True Landed Parity
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontWeight: 600 }}>
                  <input
                    type="checkbox"
                    checked={visibleSeries.china}
                    onChange={e => setVisibleSeries({ ...visibleSeries, china: e.target.checked })}
                  />
                  <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#d97706', display: 'inline-block' }} />
                  China Spot
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontWeight: 600 }}>
                  <input
                    type="checkbox"
                    checked={visibleSeries.export}
                    onChange={e => setVisibleSeries({ ...visibleSeries, export: e.target.checked })}
                  />
                  <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#7c3aed', display: 'inline-block' }} />
                  India Export FOB
                </label>
              </div>
            </div>

            <div style={{ width: '100%', height: 320 }}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={section3ChartData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} stroke="#cbd5e1" />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    stroke="#cbd5e1"
                    unit={priceUnit === 'INR_KG' ? '₹' : '$'}
                  />
                  <Tooltip
                    formatter={(value: any, name: any) => [
                      `${num(Number(value), 1)} ${priceUnit === 'INR_KG' ? '₹/kg' : '$/MT'}`,
                      name
                    ]}
                    labelFormatter={label => `Period: ${label}`}
                    contentStyle={{ backgroundColor: '#ffffff', borderRadius: 8, borderColor: '#e2e8f0', fontSize: 12 }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12, paddingTop: 10 }} />
                  {visibleSeries.landed && (
                    <Line
                      type="monotone"
                      dataKey="LandedParity"
                      stroke="#059669"
                      strokeWidth={2.5}
                      dot={{ r: 3, fill: '#059669' }}
                      name="True Landed Parity"
                    />
                  )}
                  {visibleSeries.china && (
                    <Line
                      type="monotone"
                      dataKey="ChinaSpot"
                      stroke="#d97706"
                      strokeWidth={2}
                      strokeDasharray="4 4"
                      dot={{ r: 2.5, fill: '#d97706' }}
                      name="China Spot (ex-VAT)"
                    />
                  )}
                  {visibleSeries.export && (
                    <Line
                      type="monotone"
                      dataKey="ExportFOB"
                      stroke="#7c3aed"
                      strokeWidth={1.5}
                      dot={{ r: 2, fill: '#7c3aed' }}
                      name="India Export FOB"
                    />
                  )}
                  {visibleSeries.agrocel && (
                    <Area
                      type="monotone"
                      dataKey="Agrocel"
                      stroke="#2563eb"
                      fill="#3b82f6"
                      fillOpacity={0.12}
                      strokeWidth={2.5}
                      dot={{ r: 3, fill: '#2563eb' }}
                      name="Agrocel Realization"
                    />
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* SECTION 4 — PRICING BRIDGE & IMPORT PARITY                                */}
        {/* ========================================================================= */}
        {(activeSection === 'all' || activeSection === 'sec4_bridge') && (
          <div className="pricing-section-card">
            <div className="pricing-card-header">
              <div>
                <span className="pricing-zone-badge amber">ZONE 04 • LANDED COST WATERFALL BRIDGE</span>
                <h2 className="pricing-card-title">Import Parity Bridge & Tariff Sensitivity Simulator</h2>
              </div>
              <button
                type="button"
                onClick={handleResetBaseline}
                className="btn-secondary"
                style={{ fontSize: 11.5, padding: '4px 10px', borderRadius: 6 }}
              >
                Reset to Verified Baseline
              </button>
            </div>

            <div className="pricing-waterfall-split">
              {/* Waterfall Chart */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <h3 style={{ fontSize: 13.5, fontWeight: 700, margin: 0, color: '#0f172a' }}>
                    Landed Cost Build-Up to Dahej/Ankleshwar Gate
                  </h3>
                  <strong style={{ fontFamily: 'monospace', color: '#059669', fontSize: 13 }}>
                    Total: ₹{num(landedCalculation.trueLandedInrKg, 1)}/kg (${num(landedCalculation.trueLandedUsdMt, 0)}/MT)
                  </strong>
                </div>

                <div style={{ width: '100%', height: 260 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={[
                        { name: '1. Inbound CIF', value: landedCalculation.assessedCifInrKg, fill: '#3b82f6' },
                        { name: `2. Duty (${(simBcdPct * 1.1).toFixed(2)}%)`, value: landedCalculation.customsDutyInrKg, fill: '#f59e0b' },
                        { name: '3. Port Handling', value: simPortInrKg, fill: '#8b5cf6' },
                        { name: '4. Inland Freight', value: simInlandInrKg, fill: '#ec4899' },
                        { name: '5. Total Landed', value: landedCalculation.trueLandedInrKg, fill: '#059669' }
                      ]}
                      margin={{ top: 15, right: 10, left: -10, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#64748b' }} unit="₹" />
                      <Tooltip
                        formatter={(v: any) => [`₹${num(Number(v), 2)}/kg`, 'Landed Component']}
                        contentStyle={{ backgroundColor: '#ffffff', borderRadius: 8, borderColor: '#e2e8f0', fontSize: 12 }}
                      />
                      <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                        {[
                          <Cell key="0" fill="#3b82f6" />,
                          <Cell key="1" fill="#f59e0b" />,
                          <Cell key="2" fill="#8b5cf6" />,
                          <Cell key="3" fill="#ec4899" />,
                          <Cell key="4" fill="#059669" />
                        ]}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Sliders Panel */}
              <div className="pricing-slider-panel">
                <h4 style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', color: '#334155', margin: '0 0 14px' }}>
                  Live Assumption Sliders
                </h4>

                <div className="pricing-slider-item">
                  <div className="pricing-slider-head">
                    <span>Foreign Inbound CIF:</span>
                    <strong style={{ fontFamily: 'monospace' }}>${num(simCifUsd, 0)}/MT</strong>
                  </div>
                  <input
                    type="range"
                    min="2200"
                    max="4000"
                    step="25"
                    value={simCifUsd}
                    onChange={e => setSimCifUsd(Number(e.target.value))}
                  />
                </div>

                <div className="pricing-slider-item">
                  <div className="pricing-slider-head">
                    <span>Basic Customs Duty (BCD):</span>
                    <strong style={{ fontFamily: 'monospace' }}>{simBcdPct.toFixed(1)}% (Eff: {(simBcdPct * 1.1).toFixed(2)}%)</strong>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="15"
                    step="0.5"
                    value={simBcdPct}
                    onChange={e => setSimBcdPct(Number(e.target.value))}
                  />
                </div>

                <div className="pricing-slider-item">
                  <div className="pricing-slider-head">
                    <span>USD / INR Exchange Rate:</span>
                    <strong style={{ fontFamily: 'monospace' }}>₹{simFxRate.toFixed(2)}</strong>
                  </div>
                  <input
                    type="range"
                    min="80"
                    max="92"
                    step="0.25"
                    value={simFxRate}
                    onChange={e => setSimFxRate(Number(e.target.value))}
                  />
                </div>

                <div className="pricing-slider-item">
                  <div className="pricing-slider-head">
                    <span>Port Handling & Survey:</span>
                    <strong style={{ fontFamily: 'monospace' }}>₹{simPortInrKg.toFixed(2)}/kg</strong>
                  </div>
                  <input
                    type="range"
                    min="0.5"
                    max="4.0"
                    step="0.25"
                    value={simPortInrKg}
                    onChange={e => setSimPortInrKg(Number(e.target.value))}
                  />
                </div>

                <div className="pricing-slider-item">
                  <div className="pricing-slider-head">
                    <span>Inland Tank Freight:</span>
                    <strong style={{ fontFamily: 'monospace' }}>₹{simInlandInrKg.toFixed(2)}/kg</strong>
                  </div>
                  <input
                    type="range"
                    min="1.0"
                    max="7.0"
                    step="0.25"
                    value={simInlandInrKg}
                    onChange={e => setSimInlandInrKg(Number(e.target.value))}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* SECTION 5 — PRICING HEADROOM & COMMERCIAL OPPORTUNITY                     */}
        {/* ========================================================================= */}
        {(activeSection === 'all' || activeSection === 'sec5_headroom') && (
          <div className="pricing-section-card">
            <div className="pricing-card-header">
              <div>
                <span className="pricing-zone-badge emerald">ZONE 05 • COMMERCIAL HEADROOM & INVERSION</span>
                <h2 className="pricing-card-title">Pricing Headroom & Commercial Inversion Threshold</h2>
              </div>
              <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 99, background: '#ecfdf5', color: '#065f46' }}>
                Zero Import Threat • -32.8% CIF Collapse Required to Breach
              </span>
            </div>

            <div className="pricing-headroom-grid">
              <div className="pricing-headroom-box green">
                <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: '#065f46', display: 'block' }}>
                  Domestic Headroom Cushion
                </span>
                <div style={{ font: '800 24px Manrope, Inter, sans-serif', color: '#064e3b', margin: '6px 0' }}>
                  +₹{num(landedCalculation.headroomInrKg, 1)}{' '}
                  <small style={{ fontSize: 13, fontWeight: 500, color: '#047857' }}>
                    /kg (+{num(landedCalculation.headroomPct, 1)}%)
                  </small>
                </div>
                <p style={{ margin: 0, fontSize: 12, color: '#065f46', lineHeight: 1.5 }}>
                  Agrocel delivered contracts enjoy an unassailable protective buffer against imported CIF cargo landed at customer gates.
                </p>
              </div>

              <div className="pricing-headroom-box slate">
                <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: '#475569', display: 'block' }}>
                  Foreign Break-Even CIF Threshold
                </span>
                <div style={{ font: '800 24px Manrope, Inter, sans-serif', color: '#0f172a', margin: '6px 0' }}>
                  ${num(landedCalculation.breakEvenCifUsdMt, 0)}{' '}
                  <small style={{ fontSize: 13, fontWeight: 500, color: '#64748b' }}>/MT</small>
                </div>
                <p style={{ margin: 0, fontSize: 12, color: '#475569', lineHeight: 1.5 }}>
                  Middle East/US producers would have to slash CIF quotes to ${num(landedCalculation.breakEvenCifUsdMt, 0)} before matching Agrocel's price.
                </p>
              </div>

              <div className="pricing-headroom-box blue">
                <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: '#1e40af', display: 'block' }}>
                  Defensible Margin Expansion
                </span>
                <div style={{ font: '800 24px Manrope, Inter, sans-serif', color: '#1e3a8a', margin: '6px 0' }}>
                  +₹21.5 <small style={{ fontSize: 13, fontWeight: 500, color: '#1d4ed8' }}>/kg</small>
                </div>
                <p style={{ margin: 0, fontSize: 12, color: '#1e40af', lineHeight: 1.5 }}>
                  Agrocel can raise renewal prices by +₹21.5/kg to target ₹245.0/kg while preserving a healthy ₹43.7/kg (15.1%) buffer below imports.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* SECTION 6 — SUPPLY & DEMAND PRICE DRIVERS                                 */}
        {/* ========================================================================= */}
        {(activeSection === 'all' || activeSection === 'sec6_drivers') && (
          <div className="pricing-section-card">
            <div className="pricing-card-header">
              <div>
                <span className="pricing-zone-badge slate">ZONE 06 • MACRO CATALYSTS & SUPPLY-DEMAND DRIVERS</span>
                <h2 className="pricing-card-title">Market Price Drivers & Structural Events</h2>
              </div>
              <span style={{ fontSize: 12, color: '#64748b' }}>
                {driversData?.total_drivers || 0} Grounded Intelligence Records
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
              {(driversData?.drivers || []).map(driver => (
                <div key={driver.id} style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 800,
                        padding: '2px 7px',
                        borderRadius: 4,
                        textTransform: 'uppercase',
                        background: driver.pricing_direction === 'BULLISH' ? '#ecfdf5' : '#fef2f2',
                        color: driver.pricing_direction === 'BULLISH' ? '#065f46' : '#991b1b',
                        border: `1px solid ${driver.pricing_direction === 'BULLISH' ? '#a7f3d0' : '#fecaca'}`
                      }}
                    >
                      {driver.pricing_direction} IMPACT
                    </span>
                    <span style={{ fontSize: 11, fontFamily: 'monospace', color: '#64748b' }}>{driver.event_date}</span>
                  </div>

                  <h4 style={{ fontSize: 13.5, fontWeight: 700, color: '#0f172a', margin: '0 0 6px', lineHeight: 1.35 }}>
                    {driver.title}
                  </h4>
                  <p style={{ margin: 0, fontSize: 12, color: '#475569', lineHeight: 1.55 }}>
                    {driver.summary}
                  </p>

                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12, paddingTop: 8, borderTop: '1px solid #edf2f7', fontSize: 11, color: '#64748b' }}>
                    <span>Category: <strong>{driver.category}</strong></span>
                    <span style={{ color: '#059669', fontWeight: 600 }}>{driver.verification_status}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* SECTION 7 — PRICE MOVEMENT & HISTORICAL CONTEXT                           */}
        {/* ========================================================================= */}
        {(activeSection === 'all' || activeSection === 'sec7_history') && (
          <div className="pricing-section-card">
            <div className="pricing-card-header">
              <div>
                <span className="pricing-zone-badge purple">ZONE 07 • COMMODITY SUPERCYCLE & VOLATILITY</span>
                <h2 className="pricing-card-title">5-Year Supercycle Price Context (2021 – 2026)</h2>
              </div>
              <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 99, background: '#faf5ff', color: '#6b21a8' }}>
                Cycle Phase: Disciplined Floor Recovery (+36.6% off trough)
              </span>
            </div>

            {historicalData?.cycle_statistics && (
              <div className="pricing-kpi-grid" style={{ marginBottom: 20 }}>
                <div className="pricing-kpi-tile">
                  <span className="pricing-kpi-label">All-Time Peak</span>
                  <div className="pricing-kpi-val">${num(historicalData.cycle_statistics.all_time_peak_usd_mt, 0)}</div>
                  <div className="pricing-kpi-footer"><span>Nov 2021</span></div>
                </div>
                <div className="pricing-kpi-tile">
                  <span className="pricing-kpi-label">Cycle Trough</span>
                  <div className="pricing-kpi-val">${num(historicalData.cycle_statistics.cycle_trough_usd_mt, 0)}</div>
                  <div className="pricing-kpi-footer"><span>Jul 2024</span></div>
                </div>
                <div className="pricing-kpi-tile tint-green">
                  <span className="pricing-kpi-label">Recovery off Low</span>
                  <div className="pricing-kpi-val">+{num(historicalData.cycle_statistics.recovery_from_trough_pct, 1)}%</div>
                  <div className="pricing-kpi-footer"><span>Rebound</span></div>
                </div>
                <div className="pricing-kpi-tile">
                  <span className="pricing-kpi-label">Drawdown vs Peak</span>
                  <div className="pricing-kpi-val">{num(historicalData.cycle_statistics.drawdown_from_peak_pct, 1)}%</div>
                  <div className="pricing-kpi-footer"><span>Retracement</span></div>
                </div>
                <div className="pricing-kpi-tile">
                  <span className="pricing-kpi-label">30D Volatility</span>
                  <div className="pricing-kpi-val">{num(historicalData.cycle_statistics.volatility_30d_pct, 1)}%</div>
                  <div className="pricing-kpi-footer"><span style={{ color: '#059669', fontWeight: 600 }}>Low / Stable</span></div>
                </div>
                <div className="pricing-kpi-tile">
                  <span className="pricing-kpi-label">YoY Momentum</span>
                  <div className="pricing-kpi-val">+{num(historicalData.cycle_statistics.momentum_yoy_pct, 1)}%</div>
                  <div className="pricing-kpi-footer"><span>Aug 25 - Aug 26</span></div>
                </div>
              </div>
            )}

            <div style={{ width: '100%', height: 280 }}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={section7ChartData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="period" tick={{ fontSize: 10, fill: '#64748b' }} interval={5} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} unit={priceUnit === 'INR_KG' ? '₹' : '$'} />
                  <Tooltip
                    formatter={(v: any) => [`${num(Number(v), 1)} ${priceUnit === 'INR_KG' ? '₹/kg' : '$/MT'}`, 'China Benchmark Spot']}
                    contentStyle={{ backgroundColor: '#ffffff', borderRadius: 8, borderColor: '#e2e8f0', fontSize: 12 }}
                  />
                  <Area type="monotone" dataKey="price" stroke="#4f46e5" fill="#6366f1" fillOpacity={0.15} strokeWidth={2} name="China Spot" />
                  <ReferenceLine
                    y={priceUnit === 'INR_KG' ? (10766.7 * 86.25) / 1000 : 10766.7}
                    stroke="#ef4444"
                    strokeDasharray="3 3"
                    label={{ value: '2021 Peak ($10,767)', fill: '#ef4444', fontSize: 10 }}
                  />
                  <ReferenceLine
                    y={priceUnit === 'INR_KG' ? (2182.1 * 86.25) / 1000 : 2182.1}
                    stroke="#10b981"
                    strokeDasharray="3 3"
                    label={{ value: '2024 Trough ($2,182)', fill: '#10b981', fontSize: 10 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* SECTION 8 — PRICING DECISION & MANAGEMENT ACTION                          */}
        {/* ========================================================================= */}
        {(activeSection === 'all' || activeSection === 'sec8_decision') && (
          <div className="pricing-section-card decision-highlight">
            <div className="pricing-card-header">
              <div>
                <span className="pricing-zone-badge emerald">ZONE 08 • EXECUTIVE DECISION & SCENARIO ENGINE</span>
                <h2 className="pricing-card-title">Management Pricing Action & Defensible Price Corridor</h2>
              </div>
              <span style={{ fontSize: 11.5, fontWeight: 700, padding: '4px 12px', borderRadius: 99, background: '#0f766e', color: '#ffffff' }}>
                Defensible Commercial Strategy
              </span>
            </div>

            {/* Price Corridor Meter */}
            <div className="pricing-corridor-wrapper" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 12, padding: 20, marginBottom: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
                <span style={{ fontSize: 12, fontWeight: 800, textTransform: 'uppercase', color: '#064e3b', letterSpacing: '0.04em' }}>
                  Defensible Domestic Commercial Price Corridor (Target Cutoff: August 2026)
                </span>
                <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 8px', borderRadius: 6, background: '#dcfce7', color: '#166534' }}>
                  Validated against Archean Chemical & Satyesh Domestic Sales
                </span>
              </div>

              <div className="pricing-corridor-grid four-col" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
                {/* 1. Floor */}
                <div className="pricing-corridor-tile" style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: 10, padding: 18, textAlign: 'center', boxShadow: '0 2px 6px rgba(0,0,0,0.02)' }}>
                  <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: '#64748b' }}>
                    1. Contract Floor (Defensive)
                  </span>
                  <div style={{ font: '800 24px Manrope, Inter, sans-serif', color: '#0f172a', margin: '6px 0 4px' }}>
                    {priceUnit === 'INR_KG' ? '₹220.0 – ₹223.5' : '$2,550.7 – $2,591.3'}
                    <small style={{ fontSize: 12, color: '#64748b', marginLeft: 3 }}>
                      {priceUnit === 'INR_KG' ? '/kg' : '/MT'}
                    </small>
                  </div>
                  <span style={{ fontSize: 11.5, color: '#64748b', display: 'block', lineHeight: 1.4 }}>
                    Matches Agrocel August realization (₹223.5/kg); zero margin growth.
                  </span>
                </div>

                {/* 2. Domestic Competitor Price */}
                <div className="pricing-corridor-tile" style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: 10, padding: 18, textAlign: 'center', boxShadow: '0 2px 6px rgba(0,0,0,0.02)' }}>
                  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                    <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: '#b45309' }}>
                      2. Domestic Competitors
                    </span>
                    <span style={{ fontSize: 9.5, fontWeight: 800, padding: '1px 5px', borderRadius: 3, background: '#fef3c7', color: '#92400e' }}>
                      PEER DATA
                    </span>
                  </div>
                  <div style={{ font: '800 24px Manrope, Inter, sans-serif', color: '#b45309', margin: '4px 0' }}>
                    {priceUnit === 'INR_KG' ? '₹231.8 – ₹252.7' : '$2,687.5 – $2,930.0'}
                    <small style={{ fontSize: 12, color: '#92400e', marginLeft: 3 }}>
                      {priceUnit === 'INR_KG' ? '/kg' : '/MT'}
                    </small>
                  </div>
                  <span style={{ fontSize: 11.5, color: '#78350f', display: 'block', lineHeight: 1.4 }}>
                    Archean: <strong>{priceUnit === 'INR_KG' ? '₹252.7/kg' : '$2,930/MT'}</strong> | Satyesh: <strong>{priceUnit === 'INR_KG' ? '₹210.8/kg' : '$2,444/MT'}</strong>. Agrocel currently discounts -11.6% below Archean.
                  </span>
                </div>

                {/* 3. Target Renewal */}
                <div className="pricing-corridor-tile is-target" style={{ background: '#0f766e', borderColor: '#0d6b63', color: '#ffffff', borderRadius: 10, padding: 18, textAlign: 'center', boxShadow: '0 8px 24px rgba(15, 118, 110, 0.22)' }}>
                  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                    <span style={{ fontSize: 11, fontWeight: 800, textTransform: 'uppercase', color: '#a7f3d0' }}>
                      3. Target Renewal (Recommended)
                    </span>
                    <span style={{ fontSize: 9.5, fontWeight: 800, padding: '1px 5px', borderRadius: 3, background: '#ffffff', color: '#0f766e' }}>
                      ACTION
                    </span>
                  </div>
                  <div style={{ font: '800 28px Manrope, Inter, sans-serif', color: '#ffffff', margin: '4px 0' }}>
                    {priceUnit === 'INR_KG' ? '₹245.0' : '$2,840.6'}
                    <small style={{ fontSize: 13, color: '#a7f3d0', marginLeft: 3 }}>
                      {priceUnit === 'INR_KG' ? '/kg' : '/MT'}
                    </small>
                  </div>
                  <span style={{ fontSize: 11.5, color: '#ecfdf5', display: 'block', lineHeight: 1.4 }}>
                    Captures <strong>+₹21.5/kg</strong>; stays <strong>-₹7.7/kg below Archean</strong> to completely prevent account defection.
                  </span>
                </div>

                {/* 4. Ceiling */}
                <div className="pricing-corridor-tile" style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: 10, padding: 18, textAlign: 'center', boxShadow: '0 2px 6px rgba(0,0,0,0.02)' }}>
                  <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: '#64748b' }}>
                    4. Parity Ceiling (Import Limit)
                  </span>
                  <div style={{ font: '800 24px Manrope, Inter, sans-serif', color: '#0f172a', margin: '6px 0 4px' }}>
                    {priceUnit === 'INR_KG' ? '₹273.7' : '$3,173.3'}
                    <small style={{ fontSize: 12, color: '#64748b', marginLeft: 3 }}>
                      {priceUnit === 'INR_KG' ? '/kg' : '/MT'}
                    </small>
                  </div>
                  <span style={{ fontSize: 11.5, color: '#64748b', display: 'block', lineHeight: 1.4 }}>
                    95% of True Landed Parity (₹288.7/kg); ceiling before buyers consider imports.
                  </span>
                </div>
              </div>

              {/* Domestic Peer Deep-Dive Strip */}
              <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid #bbf7d0', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 14 }}>
                <div style={{ background: '#ffffff', border: '1px solid #d1fae5', borderRadius: 8, padding: '12px 16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <strong style={{ fontSize: 12.5, color: '#0f172a' }}>Archean Chemical Industries Ltd</strong>
                    <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 6px', borderRadius: 4, background: '#f0fdf4', color: '#166534', border: '1px solid #bbf7d0' }}>
                      Primary Domestic Peer
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: '#475569', marginTop: 4 }}>
                    <span>Realized Price: <strong style={{ color: '#0f172a' }}>₹252.7/kg ($2,930/MT)</strong></span>
                    <span>Volume: <strong style={{ color: '#0f172a' }}>12,100 MT</strong></span>
                    <span>EBITDA: <strong style={{ color: '#059669' }}>36.8%</strong></span>
                  </div>
                  <p style={{ margin: '6px 0 0', fontSize: 11, color: '#64748b', lineHeight: 1.4 }}>
                    Plant: Hajipir, Kutch. Archean extracts premium domestic pricing while maintaining 36.8% EBITDA margins. Agrocel's current realization (₹223.51/kg) is priced at a ₹29.2/kg discount to Archean.
                  </p>
                </div>

                <div style={{ background: '#ffffff', border: '1px solid #d1fae5', borderRadius: 8, padding: '12px 16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <strong style={{ fontSize: 12.5, color: '#0f172a' }}>Satyesh Brinechem Pvt Ltd</strong>
                    <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 6px', borderRadius: 4, background: '#f8fafc', color: '#475569', border: '1px solid #e2e8f0' }}>
                      Secondary Domestic Peer
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: '#475569', marginTop: 4 }}>
                    <span>Realized Price: <strong style={{ color: '#0f172a' }}>₹210.8/kg ($2,444/MT)</strong></span>
                    <span>Volume: <strong style={{ color: '#0f172a' }}>2,700 MT</strong></span>
                    <span>EBITDA: <strong style={{ color: '#059669' }}>23.5%</strong></span>
                  </div>
                  <p style={{ margin: '6px 0 0', fontSize: 11, color: '#64748b', lineHeight: 1.4 }}>
                    Plant: Greater Rann of Kutch. Lower volume merchant supplier with lower purity realization. Constrained capacity limits their ability to capture enterprise accounts.
                  </p>
                </div>
              </div>
            </div>

            {/* 4 Interactive Scenario Cards */}
            <div>
              <h3 style={{ fontSize: 13, fontWeight: 700, textTransform: 'uppercase', color: '#0f172a', margin: '0 0 12px' }}>
                Strategic Scenario Simulation (Select to inspect assumptions & strategy):
              </h3>

              <div className="pricing-scenario-grid">
                {(scenariosData?.scenarios || []).map((sc: PricingScenarioItem) => {
                  const isSelected = selectedScenarioId === sc.id;
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => setSelectedScenarioId(sc.id)}
                      className={`pricing-scenario-btn ${isSelected ? 'active' : ''}`}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                        <span>Prob: {sc.probability}</span>
                        {isSelected && <span style={{ color: '#059669', background: '#d1fae5', padding: '1px 5px', borderRadius: 3 }}>ACTIVE</span>}
                      </div>
                      <h4 style={{ fontSize: 13, fontWeight: 700, color: '#0f172a', margin: '6px 0 4px', lineHeight: 1.35 }}>
                        {sc.name}
                      </h4>
                      <div style={{ font: '700 15px monospace', color: '#0f172a' }}>
                        Target: ₹{sc.target_contract_inr_kg}/kg
                      </div>
                      <span style={{ fontSize: 11, color: '#64748b', display: 'block', marginTop: 2 }}>
                        CIF Assumption: ${num(sc.cif_assumption_usd_mt, 0)}/MT
                      </span>
                    </button>
                  );
                })}
              </div>

              {activeScenario && (
                <div style={{ marginTop: 16, padding: 18, background: '#f8fafc', borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12.5 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, paddingBottom: 10, borderBottom: '1px solid #e2e8f0', marginBottom: 12 }}>
                    <strong style={{ color: '#0f172a', fontSize: 14 }}>Scenario Assessment: {activeScenario.name}</strong>
                    <span style={{ fontFamily: 'monospace', color: '#059669', fontWeight: 600 }}>
                      Landed Parity Result: ₹{num(activeScenario.true_landed_inr_kg, 1)}/kg • Preserved Buffer: ₹{num(activeScenario.cushion_preserved_inr_kg, 1)}/kg ({num(activeScenario.cushion_preserved_pct, 1)}%)
                    </span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
                    <div>
                      <strong style={{ color: '#0f172a', display: 'block', marginBottom: 4 }}>Catalysts & Triggers:</strong>
                      <p style={{ margin: 0, color: '#475569', lineHeight: 1.55 }}>{activeScenario.catalysts}</p>
                    </div>
                    <div>
                      <strong style={{ color: '#0f172a', display: 'block', marginBottom: 4 }}>Recommended Commercial Execution:</strong>
                      <p style={{ margin: 0, color: '#065f46', fontWeight: 600, lineHeight: 1.55 }}>{activeScenario.recommended_strategy}</p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Commercial Governance Rule */}
            <div className="pricing-governance-box">
              <span style={{ fontSize: 24, lineHeight: 1 }}>⚖️</span>
              <div>
                <strong style={{ color: '#5eead4', textTransform: 'uppercase', fontSize: 11, letterSpacing: '0.05em', display: 'block', marginBottom: 4 }}>
                  Executive Commercial Protocol & Governance Rule:
                </strong>
                <p style={{ margin: 0, fontSize: 12.5, color: '#f1f5f9', lineHeight: 1.6 }}>
                  Commercial sales teams are instructed to advance domestic renewal proposals to <strong>₹245,000/MT (₹245.0/kg)</strong>. Spot discounts below <strong>₹220,000/MT</strong> are strictly prohibited without written approval from the Commercial Director, as international peer floor discipline ($3,000/MT) and domestic tariff protections completely remove the need for defensive discounting.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </ErrorBoundary>
  );
}

export default PriceIntelligencePage;

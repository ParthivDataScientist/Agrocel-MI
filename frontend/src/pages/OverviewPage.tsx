import React, { useMemo } from 'react';
import type {
  DashboardData,
  DateRangeKey,
  DataGroundingItem,
  Section1PriceBenchmarks,
  Section2Supply,
  Section3Demand,
  Section4Trade,
  Section8Forecasts
} from '../types';
import type { AppRoute } from '../navigation';
import { DataGroundedText } from '../components/DataProvenance';
import { DecisionPanel, type DecisionItem } from '../components/DecisionPanel';
import { Sparkline } from '../components/Charts';
import { InteractiveSnapshotCard } from '../components/PageTransition';
import { IntelligenceStatusStrip } from '../components/PageHeader';

interface Props {
  data: DashboardData;
  range: DateRangeKey;
  onRange: (r: DateRangeKey) => void;
  onNavigate: (route: AppRoute, subTab?: string) => void;
  onSelectGrounding?: (item: DataGroundingItem) => void;
}

// Decision panel policy thresholds (Single source of truth — S10)
export const GLOBAL_CAPACITY_UTILIZATION_TIGHT_THRESHOLD_PCT = 85;
export const IMPORT_CONCENTRATION_HIGH_EXPOSURE_THRESHOLD_PCT = 50;

// Data Freshness Thresholds (PO Direction: week-by-week freshness)
export const STALE_SPOT_DAYS = 7;
export const STALE_NEWS_DAYS = 7;

const num = (n: number | null | undefined, digits: number = 0) => {
  if (n === null || n === undefined || isNaN(n)) return '—';
  return n.toLocaleString(undefined, { maximumFractionDigits: digits, minimumFractionDigits: digits });
};

/**
 * Robust date/period parser supporting:
 * 1. ISO date strings ("YYYY-MM-DD" or "YYYY-MM")
 * 2. Indian Fiscal Quarters ("2023-24 Q1")
 * 3. Indian Fiscal Years ("2023-24")
 */
function parsePeriodToComparable(period: string): number {
  if (!period) return 0;
  const p = period.trim();

  // Fiscal Quarter: e.g. "2023-24 Q1"
  const fqMatch = p.match(/^(\d{4})-\d{2}\s+Q([1-4])$/i);
  if (fqMatch) {
    const startYear = parseInt(fqMatch[1], 10);
    const quarter = parseInt(fqMatch[2], 10);
    const month = quarter === 1 ? 4 : quarter === 2 ? 7 : quarter === 3 ? 10 : 1;
    const year = quarter === 4 ? startYear + 1 : startYear;
    return new Date(year, month - 1, 1).getTime();
  }

  // Fiscal Year: e.g. "2023-24"
  const fyMatch = p.match(/^(\d{4})-\d{2}$/);
  if (fyMatch) {
    const startYear = parseInt(fyMatch[1], 10);
    return new Date(startYear, 3, 1).getTime();
  }

  // ISO Month or Date: e.g. "2024-01" or "2024-01-15"
  const isoMatch = p.match(/^(\d{4})-(\d{2})(?:-(\d{2}))?$/);
  if (isoMatch) {
    const year = parseInt(isoMatch[1], 10);
    const month = parseInt(isoMatch[2], 10);
    const day = isoMatch[3] ? parseInt(isoMatch[3], 10) : 1;
    return new Date(year, month - 1, day).getTime();
  }

  const parsed = Date.parse(p);
  return isNaN(parsed) ? 0 : parsed;
}

/**
 * Calculates days elapsed between a date string and reference date (2026-11-02)
 */
function computeDaysOld(dateStr?: string | null): number | null {
  if (!dateStr) return null;
  const parsed = Date.parse(dateStr.length === 7 ? `${dateStr}-01` : dateStr);
  if (isNaN(parsed)) return null;
  // Reference execution date: 2026-11-02
  const refDate = new Date('2026-11-02T11:53:57+05:30').getTime();
  const diffMs = refDate - parsed;
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

/**
 * Maps raw intelligence/news categories to standardized design system CSS classes
 */
function getCategoryTagClass(cat?: string): string {
  switch ((cat || '').toUpperCase()) {
    case 'PRICE':
      return 'tag-price';
    case 'CAPACITY':
      return 'tag-capacity';
    case 'SUPPLY':
      return 'tag-supply';
    case 'REGULATION':
      return 'tag-regulation';
    case 'COMPETITOR_MOVE':
      return 'tag-competitor';
    case 'TRADE':
      return 'tag-trade';
    default:
      return 'tag-neutral';
  }
}

/**
 * Shared DeltaChip Component (S1, S2)
 * Ensures neutral slate for market moves and semantic red/green only for Agrocel's own metrics
 */
interface DeltaChipProps {
  delta: number | null;
  baselineLabel?: string | null;
  isAgrocelMetric?: boolean;
  unit?: string;
}

function DeltaChip({ delta, baselineLabel, isAgrocelMetric = false, unit = '%' }: DeltaChipProps) {
  if (delta === null || !Number.isFinite(delta)) {
    return (
      <span className="delta-chip delta-na" title="No observation available at the common baseline period">
        n/a {baselineLabel ? `vs ${baselineLabel}` : ''}
      </span>
    );
  }

  const arrow = delta > 0 ? '▲' : delta < 0 ? '▼' : '—';
  const sign = delta > 0 ? '+' : '';
  let colorClass = 'delta-neutral';
  if (isAgrocelMetric) {
    colorClass = delta > 0 ? 'delta-positive' : delta < 0 ? 'delta-negative' : 'delta-neutral';
  }

  return (
    <span className={`delta-chip ${colorClass}`}>
      <span>{arrow}</span>
      <span>{sign}{delta.toFixed(1)}{unit}</span>
      {baselineLabel && <span className="text-muted">vs {baselineLabel}</span>}
    </span>
  );
}

/**
 * Shared StatusPill Component (S2)
 */
interface StatusPillProps {
  label: string;
  tone?: 'neutral' | 'positive' | 'warning' | 'risk' | 'accent';
  dot?: 'green' | 'amber' | 'blue' | 'purple' | 'red';
}

function StatusPill({ label, tone = 'neutral', dot = 'blue' }: StatusPillProps) {
  return (
    <span className={`market-signal-pill ${tone}`}>
      <span className={`signal-pulse-dot dot-${dot}`} />
      <span>{label}</span>
    </span>
  );
}

/**
 * Shared StaleChip Component (S4)
 * Shows an amber chip when data is older than maxDays
 */
function StaleChip({ dateStr, maxDays = 30 }: { dateStr?: string | null; maxDays?: number }) {
  const daysOld = computeDaysOld(dateStr);
  if (daysOld === null || daysOld <= maxDays) return null;
  return (
    <span className="stale-chip" title={`Observation is ${daysOld} days old (exceeds ${maxDays}d freshness policy)`}>
      ⚠️ {daysOld}d old
    </span>
  );
}

/**
 * Shared Provenance Footer Content (S5)
 */
interface SnapshotFooterContentProps {
  source: string;
  asOfDate?: string | null;
  status?: 'VERIFIED' | 'CALCULATED' | 'ESTIMATED';
  recordCount?: number | null;
  footnote?: string;
}

function SnapshotFooterContent({
  source,
  asOfDate,
  status = 'VERIFIED',
  recordCount,
  footnote
}: SnapshotFooterContentProps) {
  return (
    <div className="scf-source-line">
      <strong>Source:</strong> <span>{source || '—'}</span>
      {asOfDate && <span className="scf-meta-item">· As of {asOfDate}</span>}
      {status && <span className="scf-status-badge">· {status}</span>}
      {recordCount !== undefined && recordCount !== null && (
        <span className="scf-meta-item">· {recordCount.toLocaleString()} records</span>
      )}
      {footnote && <span className="scf-footnote">· {footnote}</span>}
    </div>
  );
}

export function OverviewPage({
  data,
  range,
  onNavigate,
  onSelectGrounding
}: Props) {
  const { overview, brief, prices, trade, sales, intelligence } = data;
  const execOverview = overview?.executive_overview;
  const s1: Section1PriceBenchmarks | undefined = execOverview?.section_1_price_benchmarks;
  const s2: Section2Supply | undefined = execOverview?.section_2_supply;
  const s3: Section3Demand | undefined = execOverview?.section_3_demand;
  const s4: Section4Trade | undefined = execOverview?.section_4_trade;
  const s8: Section8Forecasts | undefined = execOverview?.section_8_forecasts;

  // Chronologically sorted timeline with safe period parsing (S1)
  const benchmarkTimeline = useMemo(
    () =>
      [...(s1?.timeline ?? [])].sort((a, b) => {
        const tA = parsePeriodToComparable(a.period);
        const tB = parsePeriodToComparable(b.period);
        if (tA !== tB) return tA - tB;
        return a.period.localeCompare(b.period);
      }),
    [s1?.timeline]
  );

  // Common baseline point for all same-basis delta computations (S1)
  const baselinePoint = benchmarkTimeline.length > 1 ? benchmarkTimeline[0] : null;
  const latestTimelinePoint = benchmarkTimeline.length > 0 ? benchmarkTimeline[benchmarkTimeline.length - 1] : null;
  const baselineLabel = baselinePoint?.period || null;

  const computeDeltaAgainstBaseline = (key: keyof Section1PriceBenchmarks['timeline'][number]) => {
    if (!baselinePoint || !latestTimelinePoint) return null;
    const baseVal = baselinePoint[key];
    const latestVal = latestTimelinePoint[key];
    if (typeof baseVal !== 'number' || typeof latestVal !== 'number' || baseVal === 0) return null;
    return ((latestVal - baseVal) / baseVal) * 100;
  };

  const chinaSpotChangePct = computeDeltaAgainstBaseline('china_spot_benchmark_usd_mt');
  const landedCifChangePct = computeDeltaAgainstBaseline('cif_india_import_parity_usd_mt');
  const realizationChangePct = computeDeltaAgainstBaseline('agrocel_realization_inr_mt');

  const orderedPrices = useMemo(
    () => [...prices].sort((a, b) => a.date.localeCompare(b.date)),
    [prices]
  );
  const latestPriceDate = orderedPrices[orderedPrices.length - 1]?.date || s1?.latest_metrics?.period || null;

  const formatChange = (change: number | null, comparison = baselineLabel || 'baseline') =>
    change === null ? 'n/a' : `${change >= 0 ? '+' : ''}${change.toFixed(1)}% vs ${comparison}`;

  // Key pricing metrics (P1 - P4)
  const chinaSpotVal = s1?.latest_metrics?.china_spot_benchmark_usd_mt ?? null;
  const landedCifVal = s1?.latest_metrics?.cif_india_import_parity_usd_mt ?? null;
  const agrocelRealizationInr = s1?.domestic_pricing_headroom?.agrocel_price_inr_kg ??
    (s1?.latest_metrics?.agrocel_weighted_realization_inr_mt ? s1.latest_metrics.agrocel_weighted_realization_inr_mt / 1000 : null);
  const domesticHeadroomInr = s1?.domestic_pricing_headroom?.headroom_inr_kg ?? null;
  const domesticHeadroomPct = s1?.domestic_pricing_headroom?.headroom_pct ?? null;
  const fxRateUsed = s1?.domestic_pricing_headroom?.inr_usd_exchange_rate ?? null;
  const fxRateSource = s1?.domestic_pricing_headroom?.exchange_rate_source ?? null;

  // Key supply metrics (U1 - U5)
  const marketBalanceStatus = s2?.executive_supply_summary?.market_balance_status || s2?.global_supply_status || null;
  const nameplateCapacity = s2?.executive_supply_summary?.kpi_metrics?.total_nameplate_capacity_mt ?? s2?.total_global_capacity_mt ?? null;
  const estimatedActualOutput = s2?.executive_supply_summary?.kpi_metrics?.total_estimated_production_mt ?? null;
  const globalUtilization = s2?.executive_supply_summary?.kpi_metrics?.effective_global_utilization_pct ?? null;
  const chinaDeficit = s2?.executive_supply_summary?.kpi_metrics?.china_structural_deficit_mt ?? null;
  const supplyReportingPeriod = s2?.executive_supply_summary?.reporting_period || s2?.global_capacity_distribution?.reporting_period || null;
  const supplyRefreshDate = s2?.executive_supply_summary?.latest_refresh_date || null;
  const keySupplyDev = s2?.latest_key_supply_developments?.key_developments?.[0] || null;
  const s2StrategicImplication = s2?.agrocel_business_implications?.strategic_guidance ||
    s2?.agrocel_business_implications?.headline ||
    s2?.ai_supply_assessment || null;

  // Key trade metrics with memoization (T1 - T5)
  const totalSalesVolume = useMemo(
    () => sales.reduce((sum, s) => sum + (Number(s.quantity_mt) || 0), 0),
    [sales]
  );

  const {
    importRecords,
    totalTradeImports,
    topImportPartner,
    topImportSharePct,
    unspecifiedSharePct,
    tradeMinDate,
    tradeMaxDate
  } = useMemo(() => {
    const records = trade.filter(t => t.direction === 'IMPORT');
    const totalImports = records.reduce((sum, t) => sum + (Number(t.quantity_mt) || 0), 0);

    const byPartner: Record<string, number> = {};
    let unspecifiedVol = 0;
    let minD: string | null = null;
    let maxD: string | null = null;

    for (const r of records) {
      const q = Number(r.quantity_mt) || 0;
      const p = r.partner?.trim() || 'Unspecified';
      if (p.toLowerCase() === 'unspecified' || p.toLowerCase() === 'unknown' || !p) {
        unspecifiedVol += q;
      } else {
        byPartner[p] = (byPartner[p] || 0) + q;
      }

      if (r.date) {
        if (!minD || r.date < minD) minD = r.date;
        if (!maxD || r.date > maxD) maxD = r.date;
      }
    }

    const partnerEntries = Object.entries(byPartner).sort(([, a], [, b]) => b - a);
    const topPartner = partnerEntries[0] || null;
    const topShare = topPartner && totalImports > 0 ? (topPartner[1] / totalImports) * 100 : null;
    const unspecShare = totalImports > 0 ? (unspecifiedVol / totalImports) * 100 : 0;

    return {
      importRecords: records,
      totalTradeImports: totalImports,
      topImportPartner: topPartner,
      topImportSharePct: topShare,
      unspecifiedSharePct: unspecShare,
      tradeMinDate: minD,
      tradeMaxDate: maxD
    };
  }, [trade]);

  const salesMinMaxStr = useMemo(() => {
    if (!sales.length) return null;
    let minD = sales[0].date;
    let maxD = sales[0].date;
    for (const s of sales) {
      if (s.date && s.date < minD) minD = s.date;
      if (s.date && s.date > maxD) maxD = s.date;
    }
    return minD && maxD ? `${minD.slice(0, 7)} to ${maxD.slice(0, 7)}` : null;
  }, [sales]);

  const tradeMinMaxStr = tradeMinDate && tradeMaxDate ? `${tradeMinDate.slice(0, 7)} to ${tradeMaxDate.slice(0, 7)}` : null;

  // Market Updates List with deduplication (M1 - M8)
  const { marketUpdatesList, newestNewsDate, newsSourceSet } = useMemo(() => {
    const supplyDevId = keySupplyDev?.id;
    let rawItems: Array<{
      id: number | string;
      headline: string;
      category: string;
      category_code: string;
      region: string;
      event_date: string;
      source: string;
      summary: string;
      url?: string | null;
      reliability_grade?: string;
    }> = [];
    let sourceSetName = 'Operational Intelligence Feed';

    if (s2?.latest_key_supply_developments?.key_developments && s2.latest_key_supply_developments.key_developments.length > 0) {
      sourceSetName = 'Section 2 Supply News';
      rawItems = s2.latest_key_supply_developments.key_developments.map((dev, i) => ({
        id: dev.id || i,
        headline: dev.headline,
        category: dev.event_category || 'SUPPLY',
        category_code: dev.event_category_code || 'SUPPLY',
        region: dev.country_region || 'Global',
        event_date: dev.event_date || dev.publication_date || '—',
        source: dev.source_publisher || '',
        summary: dev.layers?.market_interpretation || dev.layers?.source_supported_facts || '',
        url: dev.original_source_url,
        reliability_grade: dev.reliability_grade
      }));
    } else {
      sourceSetName = 'Intelligence Ledger';
      rawItems = intelligence
        .filter(x => ['PRICE', 'SUPPLY', 'CAPACITY', 'REGULATION', 'COMPETITOR_MOVE', 'TRADE'].includes(x.type))
        .map(item => ({
          id: item.id,
          headline: item.title,
          category: item.type,
          category_code: item.type,
          region: 'Not specified',
          event_date: item.date || '—',
          source: item.source_url ? 'External Observation' : 'Intelligence Ledger',
          summary: item.summary || '',
          url: item.source_url,
          reliability_grade: item.reliability
        }));
    }

    // Deduplication: Exclude the item already showcased in Supply card (M7)
    if (supplyDevId != null) {
      rawItems = rawItems.filter(it => it.id !== supplyDevId);
    }

    // Sort chronologically by date descending (M2)
    rawItems.sort((a, b) => {
      const tA = parsePeriodToComparable(a.event_date);
      const tB = parsePeriodToComparable(b.event_date);
      return tB - tA;
    });

    const finalItems = rawItems.slice(0, 3);
    const newest = finalItems.length > 0 && finalItems[0].event_date !== '—' ? finalItems[0].event_date : null;

    return {
      marketUpdatesList: finalItems,
      newestNewsDate: newest,
      newsSourceSet: sourceSetName
    };
  }, [s2, intelligence, keySupplyDev]);

  const chinaSpotSeries = benchmarkTimeline
    .map(point => point.china_spot_benchmark_usd_mt)
    .filter((value): value is number => typeof value === 'number' && Number.isFinite(value));

  // Market Flow KPI Metrics: China Price -> Supply -> Demand -> Trade -> Forecast
  const indiaDemand = s3?.regional_demand?.find(r => r.region.toLowerCase().includes('india'));
  const indiaDemandConsumption = indiaDemand?.annual_consumption_mt ?? null;

  const forecastPoints = s8?.price_outlook?.points || [];
  const latestForecast = forecastPoints.length > 0 ? forecastPoints[forecastPoints.length - 1] : null;
  const forecastTargetCif = latestForecast?.predicted_cif_usd_mt ?? null;
  const forecastLabel = latestForecast?.label || latestForecast?.period || null;
  const forecastDir = s8?.price_outlook?.direction || null;

  // Decision Panel Items with named thresholds (S10)
  const decisionItems: DecisionItem[] = [
    {
      id: 'pricing',
      title: 'Protect the domestic price cushion',
      detail: domesticHeadroomInr != null
        ? `Current verified headroom is ${domesticHeadroomInr > 0 ? '+₹' : domesticHeadroomInr < 0 ? '-₹' : '₹'}${num(Math.abs(domesticHeadroomInr), 1)}/kg against landed import parity.`
        : 'Import parity or domestic realization needs a verified refresh before commercial pricing decisions are made.',
      signal: domesticHeadroomInr != null && domesticHeadroomInr > 0 ? 'Cushion available' : 'Verify pricing',
      tone: domesticHeadroomInr != null && domesticHeadroomInr > 0 ? 'positive' : 'watch',
      action: 'Review price position',
      onOpen: () => onNavigate('price-intelligence')
    },
    {
      id: 'supply',
      title: 'Confirm supply readiness',
      detail: globalUtilization != null
        ? `Verified global capacity utilisation is ${num(globalUtilization, 1)}%. Review availability against contracted demand.`
        : 'No verified global capacity utilisation is available for the current view.',
      signal: globalUtilization != null && globalUtilization >= GLOBAL_CAPACITY_UTILIZATION_TIGHT_THRESHOLD_PCT
        ? 'Tight capacity'
        : globalUtilization != null
        ? 'Monitor supply'
        : 'Data required',
      tone: globalUtilization != null && globalUtilization >= GLOBAL_CAPACITY_UTILIZATION_TIGHT_THRESHOLD_PCT
        ? 'risk'
        : globalUtilization != null
        ? 'watch'
        : 'neutral',
      action: 'Review supply',
      onOpen: () => onNavigate('supply-capacity')
    },
    {
      id: 'imports',
      title: 'Review import-source exposure',
      detail: topImportPartner && topImportSharePct != null
        ? `${topImportPartner[0]} accounts for ${num(topImportSharePct, 1)}% of loaded import volume.`
        : 'No verified import-origin concentration is available for the selected period.',
      signal: topImportSharePct != null && topImportSharePct >= IMPORT_CONCENTRATION_HIGH_EXPOSURE_THRESHOLD_PCT
        ? 'Concentrated exposure'
        : topImportSharePct != null
        ? 'Below concentration threshold'
        : 'Data required',
      tone: topImportSharePct != null && topImportSharePct >= IMPORT_CONCENTRATION_HIGH_EXPOSURE_THRESHOLD_PCT
        ? 'watch'
        : topImportSharePct != null
        ? 'positive'
        : 'neutral',
      action: 'Review trade',
      onOpen: () => onNavigate('business-trade')
    }
  ];

  // Range and context status strip
  const rangeLabelMap: Record<DateRangeKey, string> = {
    '30d': 'Past 30 Days',
    '90d': 'Past 90 Days',
    '6m': 'Past 6 Months',
    '1y': 'Past 1 Year',
    all: 'All Available History'
  };
  const activeRangeText = rangeLabelMap[range] || range;
  const briefPeriodText = brief?.period_start ? `${brief.period_start} → ${brief.period_end || 'Present'}` : null;

  return (
    <div className="page-shell executive-overview-page">
      {/* ========================================================
          1. EXECUTIVE HERO BANNER & STATUS STRIP
          ======================================================== */}
      <header className="executive-overview-hero">
        <div className="hero-top-row">
          <div>
            <h1 className="hero-main-title">Executive Market Overview</h1>
          </div>
        </div>

        {/* Slim Status Strip: As-Of Date, Selected Range & Verification Horizon */}
        <IntelligenceStatusStrip
          items={[
            {
              label: 'Data As Of',
              value: latestPriceDate || '—',
              tone: latestPriceDate ? 'positive' : 'default',
              dot: latestPriceDate ? 'green' : undefined,
              tooltip: 'Latest verified market price observation timestamp'
            },
            {
              label: 'Selected Range',
              value: activeRangeText,
              tone: 'default',
              tooltip: 'Active temporal window applied to transactional and price feeds'
            },
            ...(briefPeriodText
              ? [
                  {
                    label: 'Executive Brief Window',
                    value: briefPeriodText,
                    tone: 'accent' as const,
                    tooltip: 'Reporting horizon for the latest synthesized executive intelligence brief'
                  }
                ]
              : [])
          ]}
        />
      </header>

      {/* ========================================================
          EXECUTIVE MARKET FLOW KPI BOARD:
          CHINA PRICE -> SUPPLY -> DEMAND -> TRADE -> FORECAST
          ======================================================== */}
      <section className="executive-kpi-board" aria-label="Market Intelligence Business Flow Scorecard">
        {/* 1. CHINA PRICE — Global Spot Floor & Shandong Benchmark */}
        <button
          type="button"
          className="executive-kpi-card"
          onClick={() => onNavigate('price-intelligence')}
          title="Shandong Ex-Works Cash Cost & Spot Benchmark in USD/MT"
        >
          <span className="executive-kpi-label">China Price</span>
          <span className="executive-kpi-value-row">
            <strong>{chinaSpotVal != null ? `$${num(chinaSpotVal, 0)}` : '—'}</strong>
            <Sparkline data={chinaSpotSeries} color="#0f766e" />
          </span>
          <span className="executive-kpi-unit">USD / MT (Shandong Spot)</span>
          <span className="executive-kpi-change neutral">
            {formatChange(chinaSpotChangePct)}
          </span>
        </button>

        {/* 2. SUPPLY — Global supply position / availability */}
        <button
          type="button"
          className="executive-kpi-card"
          onClick={() => onNavigate('supply-capacity')}
          title="Global Nameplate vs Estimated Effective Production in MT/yr and Capacity Utilization %"
        >
          <span className="executive-kpi-label">Supply</span>
          <strong>{globalUtilization != null ? `${num(globalUtilization, 1)}%` : '—'}</strong>
          <span className="executive-kpi-unit">Global Capacity Util</span>
          <span className="executive-kpi-change neutral">
            {marketBalanceStatus || '—'}
          </span>
        </button>

        {/* 3. DEMAND — Current demand conditions */}
        <button
          type="button"
          className="executive-kpi-card"
          onClick={() => onNavigate('demand-intelligence')}
          title="India Annual Consumption Inflow in MT based on Regional Demand Ingestion"
        >
          <span className="executive-kpi-label">Demand</span>
          <strong>{indiaDemandConsumption != null ? `${num(indiaDemandConsumption, 0)} MT` : '—'}</strong>
          <span className="executive-kpi-unit">India Annual Inflow</span>
          <span className="executive-kpi-change neutral">
            {indiaDemand?.status || 'India Market'}
          </span>
        </button>

        {/* 4. TRADE — Import/export movement */}
        <button
          type="button"
          className="executive-kpi-card"
          onClick={() => onNavigate('business-trade')}
          title="Sum of Ingested Bill of Entry Inbound Shipments in MT"
        >
          <span className="executive-kpi-label">Trade</span>
          <strong>{totalTradeImports > 0 ? `${num(totalTradeImports, 0)} MT` : (trade.length > 0 ? '0 MT' : '—')}</strong>
          <span className="executive-kpi-unit">Import volume (loaded records)</span>
          <span className="executive-kpi-change neutral">
            {topImportPartner ? `${topImportPartner[0]} (${num(topImportSharePct, 0)}%)` : '—'}
          </span>
        </button>

        {/* 5. FORECAST — Forward-looking market outlook */}
        <button
          type="button"
          className="executive-kpi-card"
          onClick={() => onNavigate('forecasts-scenarios')}
          title="Central Predicted CIF India Import Parity from Econometric Time Series Model"
        >
          <span className="executive-kpi-label">Forecast</span>
          <strong>{forecastTargetCif != null ? `$${num(forecastTargetCif, 0)}` : '—'}</strong>
          <span className="executive-kpi-unit">
            USD / MT{forecastLabel ? ` (${forecastLabel})` : ''}
          </span>
          <span className={`executive-kpi-change ${forecastDir ? 'up' : 'neutral'}`}>
            {forecastDir ? `${forecastDir} Trajectory` : '—'}
          </span>
        </button>
      </section>

      {/* ========================================================
          2. OVERALL MARKET INTELLIGENCE (Executive Synthesis)
          ======================================================== */}
      <section className="exec-card section-container overview-synthesis-card">
        <div className="section-head-bar">
          <div>
            <span className="section-step-num">EXECUTIVE SYNTHESIS</span>
            <h2 className="section-title">Overall Market Intelligence</h2>
          </div>
          <button type="button" className="market-signal" aria-label={`Macro direction: ${brief?.overall_market_direction || '—'}`}>
            <span className="market-signal-dot" aria-hidden="true" />
            <span className="market-signal-label">Macro Direction</span>
            <strong className="market-signal-value">{brief?.overall_market_direction || '—'}</strong>
          </button>
        </div>

        <div className="synthesis-content-layout">
          <div className="synthesis-quote-block">
            <div className="sq-icon">💡</div>
            <div className="sq-text-area">
              <h3 className="sq-headline">
                {brief?.market_narrative?.headline || 'Market Intelligence Executive Briefing'}
              </h3>
              <div className="sq-body">
                <DataGroundedText
                  text={
                    brief?.executive_summary ||
                    'Executive briefing is being synthesized from verified operational database records, period-aware price benchmarks, and current global supply developments.'
                  }
                  grounding={brief?.data_grounding}
                  onSelect={onSelectGrounding}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      <DecisionPanel items={decisionItems} />

      {/* ========================================================
          3. DEDICATED INTELLIGENCE SNAPSHOTS GRID (EXACTLY 4 CORE DOMAINS)
          Price, Supply, Trade, Market Updates — S1 - S10 Standards
          ======================================================== */}
      <div className="overview-snapshots-grid">
        {/* ========================================================
            CARD 1: PRICE INTELLIGENCE (P1 - P4)
            ======================================================== */}
        <InteractiveSnapshotCard
          id="snapshot-price"
          domainTag="PRICE INTELLIGENCE"
          domainTagClass="tag-neutral"
          title="Pricing Snapshot"
          className="price-snapshot-card"
          signalBadge={
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <StatusPill
                label={landedCifChangePct != null ? (landedCifChangePct >= 0 ? 'Landed Parity Firming' : 'Landed Parity Softening') : 'Spot Benchmarks'}
                tone="neutral"
                dot="blue"
              />
              <StaleChip dateStr={latestPriceDate} maxDays={STALE_SPOT_DAYS} />
            </div>
          }
          footerSource={
            <SnapshotFooterContent
              source={s1?.benchmark_methodology?.selected_international_benchmark || 'SunSirs Spot & Inward Customs Bill of Entry'}
              asOfDate={latestPriceDate}
              status="VERIFIED"
            />
          }
          ctaText="Open Price Intelligence"
          onNavigate={() => onNavigate('price-intelligence', 'benchmarks')}
        >
          <div className="snapshot-kpis-strip">
            <div className="skpi-box">
              <span className="skpi-lbl">China Spot</span>
              <strong className="skpi-num">{chinaSpotVal != null ? `$${num(chinaSpotVal, 0)}/MT` : '—'}</strong>
              <DeltaChip delta={chinaSpotChangePct} baselineLabel={baselineLabel} isAgrocelMetric={false} />
            </div>

            <div className="skpi-box">
              <span className="skpi-lbl">Landed Import CIF</span>
              <strong className="skpi-num text-teal">{landedCifVal != null ? `$${num(landedCifVal, 0)}/MT` : '—'}</strong>
              <DeltaChip delta={landedCifChangePct} baselineLabel={baselineLabel} isAgrocelMetric={false} />
            </div>

            <div className="skpi-box">
              <span className="skpi-lbl">Agrocel Realized</span>
              <strong className="skpi-num">{agrocelRealizationInr != null ? `₹${num(agrocelRealizationInr, 1)}/kg` : '—'}</strong>
              <DeltaChip delta={realizationChangePct} baselineLabel={baselineLabel} isAgrocelMetric={true} />
            </div>

            <div
              className={`skpi-box ${domesticHeadroomInr != null && domesticHeadroomInr > 0 ? 'highlight' : ''}`}
              title={`Agrocel Cushion = Landed Import Parity (₹${num(s1?.domestic_pricing_headroom?.import_parity_inr_kg, 1)}/kg) − Agrocel Realization (₹${num(agrocelRealizationInr, 1)}/kg)${fxRateUsed ? ` [FX Rate: ₹${num(fxRateUsed, 2)}/USD via ${fxRateSource || 'statutory rate'}]` : ''}. Represents domestic margin insulation vs imported spot liquid bromine.`}
            >
              <span className="skpi-lbl">
                {domesticHeadroomInr != null && domesticHeadroomInr < 0 ? 'Headroom Deficit' : domesticHeadroomInr === 0 ? 'At Parity' : 'Agrocel Cushion'}
              </span>
              <strong className={`skpi-num ${domesticHeadroomInr != null && domesticHeadroomInr > 0 ? 'text-positive' : domesticHeadroomInr != null && domesticHeadroomInr < 0 ? 'text-negative' : ''}`}>
                {domesticHeadroomInr != null
                  ? `${domesticHeadroomInr > 0 ? '+₹' : domesticHeadroomInr < 0 ? '-₹' : '₹'}${num(Math.abs(domesticHeadroomInr), 1)}/kg`
                  : '—'}
              </strong>
              <span className="skpi-lbl">
                {domesticHeadroomPct != null ? `${domesticHeadroomPct >= 0 ? '+' : ''}${num(domesticHeadroomPct, 1)}% of parity` : 'Spread vs import'}
              </span>
            </div>
          </div>

          {domesticHeadroomInr != null && (
            <p className="snapshot-narrative-summary">
              <strong>Market Position:</strong>{' '}
              {domesticHeadroomInr > 0 ? (
                <>
                  Agrocel domestic realization holds a ₹{num(domesticHeadroomInr, 1)}/kg{' '}
                  {domesticHeadroomPct != null ? `(${num(domesticHeadroomPct, 1)}%) ` : ''}cushion below landed foreign import parity.
                </>
              ) : domesticHeadroomInr < 0 ? (
                <>
                  Agrocel domestic realization commands a ₹{num(Math.abs(domesticHeadroomInr), 1)}/kg premium above landed foreign import parity.
                </>
              ) : (
                <>Agrocel domestic realization is at direct parity with landed foreign imports.</>
              )}
            </p>
          )}
        </InteractiveSnapshotCard>

        {/* ========================================================
            CARD 2: SUPPLY INTELLIGENCE (U1 - U5)
            ======================================================== */}
        <InteractiveSnapshotCard
          id="snapshot-supply"
          domainTag="SUPPLY INTELLIGENCE"
          domainTagClass="tag-neutral"
          title="Supply Snapshot"
          className="supply-snapshot-card"
          signalBadge={
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <StatusPill
                label={marketBalanceStatus || 'Balance unavailable'}
                tone={marketBalanceStatus ? 'warning' : 'neutral'}
                dot="amber"
              />
              <StaleChip dateStr={supplyRefreshDate} maxDays={STALE_SPOT_DAYS} />
            </div>
          }
          footerSource={
            <SnapshotFooterContent
              source={s2?.global_capacity_distribution?.source_citation || 'USGS Minerals & Peer Disclosures (10-K/20-F)'}
              asOfDate={supplyRefreshDate || latestPriceDate}
              status="ESTIMATED"
            />
          }
          ctaText="Open Supply & Capacity"
          onNavigate={() => onNavigate('supply-capacity')}
        >
          <div className="snapshot-kpis-strip">
            <div className="skpi-box">
              <span className="skpi-lbl">Global Nameplate</span>
              <strong className="skpi-num">{nameplateCapacity != null ? `${num(nameplateCapacity)} MT/yr` : '—'}</strong>
              <span className="skpi-lbl">Design capacity</span>
            </div>

            <div className="skpi-box">
              <span className="skpi-lbl">Est. Actual Output</span>
              <strong className="skpi-num text-primary">{estimatedActualOutput != null ? `${num(estimatedActualOutput)} MT` : '—'}</strong>
              <span className="skpi-lbl">{supplyReportingPeriod ? `Period: ${supplyReportingPeriod}` : 'Annualized'}</span>
            </div>

            <div className={`skpi-box ${globalUtilization != null && globalUtilization >= GLOBAL_CAPACITY_UTILIZATION_TIGHT_THRESHOLD_PCT ? 'highlight text-negative' : ''}`}>
              <span className="skpi-lbl">Global Utilization</span>
              <strong className="skpi-num">{globalUtilization != null ? `${num(globalUtilization, 1)}%` : '—'}</strong>
              <span className="skpi-lbl">
                {globalUtilization != null && globalUtilization >= GLOBAL_CAPACITY_UTILIZATION_TIGHT_THRESHOLD_PCT
                  ? 'Tight capacity (≥85%)'
                  : 'Operating run-rate'}
              </span>
            </div>

            {chinaDeficit != null && (
              <div className="skpi-box">
                <span className="skpi-lbl">China Deficit</span>
                <strong className="skpi-num text-brand">{num(chinaDeficit, 0)} MT</strong>
                <span className="skpi-lbl">Structural deficit</span>
              </div>
            )}
          </div>

          {keySupplyDev && (
            <div className="snapshot-highlight-item">
              <div className="shi-meta-row">
                <span className="shi-label">Key Supply Development</span>
                <span className="shi-date">{keySupplyDev.event_date || keySupplyDev.publication_date || '—'}</span>
                <span className={`scf-status-badge grade-${(keySupplyDev.reliability_grade || 'B').toLowerCase()}`}>
                  Grade {keySupplyDev.reliability_grade || 'Not graded'}
                </span>
                {['C', 'D'].includes((keySupplyDev.reliability_grade || '').toUpperCase()) && (
                  <span className="rule01-warning">⚠️ Unverified single source</span>
                )}
              </div>
              <h4 className="shi-title">{keySupplyDev.headline}</h4>
              {keySupplyDev.layers?.market_interpretation && (
                <p className="shi-desc">{keySupplyDev.layers.market_interpretation}</p>
              )}
              <div className="shi-publisher-row">
                <span><strong>Publisher:</strong> {keySupplyDev.source_publisher || 'Trade Filing'}</span>
                {keySupplyDev.original_source_url &&
                  (keySupplyDev.original_source_url.startsWith('http://') || keySupplyDev.original_source_url.startsWith('https://')) && (
                    <a
                      href={keySupplyDev.original_source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="onl-link"
                      onClick={e => e.stopPropagation()}
                    >
                      Source Filing ↗
                    </a>
                  )}
              </div>
            </div>
          )}

          {s2StrategicImplication && (
            <p className="snapshot-narrative-summary">
              <strong>Agrocel Strategic Implication:</strong> {s2StrategicImplication}
            </p>
          )}
        </InteractiveSnapshotCard>

        {/* ========================================================
            CARD 3: BUSINESS & TRADE (T1 - T5)
            ======================================================== */}
        <InteractiveSnapshotCard
          id="snapshot-trade"
          domainTag="BUSINESS & TRADE"
          domainTagClass="tag-neutral"
          title="Trade Snapshot"
          className="trade-snapshot-card"
          signalBadge={
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <StatusPill
                label={topImportPartner ? `${topImportPartner[0]} (${num(topImportSharePct, 0)}%)` : 'Trade Inflow'}
                tone={topImportSharePct != null && topImportSharePct >= IMPORT_CONCENTRATION_HIGH_EXPOSURE_THRESHOLD_PCT ? 'warning' : 'neutral'}
                dot="blue"
              />
              <StaleChip dateStr={tradeMaxDate} maxDays={STALE_SPOT_DAYS} />
            </div>
          }
          footerSource={
            <SnapshotFooterContent
              source="Indian Customs Inward Manifests & Invoiced Sales Ledger"
              asOfDate={tradeMaxDate || latestPriceDate}
              status="VERIFIED"
              recordCount={importRecords.length}
              footnote={unspecifiedSharePct > 0 ? `Origin unspecified: ${num(unspecifiedSharePct, 1)}%` : undefined}
            />
          }
          ctaText="Open Business & Trade"
          onNavigate={() => onNavigate('business-trade')}
        >
          <div className="snapshot-kpis-strip">
            <div className="skpi-box">
              <span className="skpi-lbl">Import volume (loaded records)</span>
              <strong className="skpi-num text-teal">{totalTradeImports > 0 ? `${num(totalTradeImports, 0)} MT` : (trade.length > 0 ? '0 MT' : '—')}</strong>
              <span className="skpi-lbl">{tradeMinMaxStr ? `Scope: ${tradeMinMaxStr}` : 'Loaded records'}</span>
            </div>

            <div className="skpi-box">
              <span className="skpi-lbl">
                Agrocel Domestic Vol. <span className="confidential-pill">Internal</span>
              </span>
              <strong className="skpi-num">{totalSalesVolume > 0 ? `${num(totalSalesVolume, 0)} MT` : (sales.length > 0 ? '0 MT' : '—')}</strong>
              <span className="skpi-lbl">{salesMinMaxStr ? `Scope: ${salesMinMaxStr}` : 'Commercial ledger'}</span>
            </div>

            <div className="skpi-box">
              <span className="skpi-lbl">Leading Import Origin</span>
              <strong className="skpi-num">{topImportPartner ? `${topImportPartner[0]} (${num(topImportSharePct, 1)}%)` : '—'}</strong>
              <span className="skpi-lbl">% of import volume, MT</span>
            </div>
          </div>

          {totalTradeImports > 0 && topImportPartner && (
            <p className="snapshot-narrative-summary">
              <strong>Trade Flow Position:</strong> {topImportPartner[0]} is the leading origin supplying{' '}
              <strong>{num(topImportPartner[1], 0)} MT</strong> ({num(topImportSharePct, 1)}% of loaded imports).{' '}
              {topImportSharePct != null && topImportSharePct >= IMPORT_CONCENTRATION_HIGH_EXPOSURE_THRESHOLD_PCT
                ? 'Import concentration is elevated above the 50% threshold.'
                : 'Import origin mix is diversified below the 50% single-source threshold.'}
            </p>
          )}

          {s4?.disclosure_note && (
            <p className="snapshot-narrative-summary text-muted" style={{ fontSize: '11.5px' }}>
              <strong>Customs Disclosure:</strong> {s4.disclosure_note}
            </p>
          )}
        </InteractiveSnapshotCard>

        {/* ========================================================
            CARD 4: MARKET UPDATES (M1 - M8)
            ======================================================== */}
        <InteractiveSnapshotCard
          id="snapshot-news"
          domainTag="MARKET DEVELOPMENTS"
          domainTagClass="tag-neutral"
          title="Market Updates"
          className="news-snapshot-card"
          signalBadge={
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <StatusPill
                label={`${marketUpdatesList.length} ${marketUpdatesList.length === 1 ? 'Signal' : 'Signals'}`}
                tone="neutral"
                dot="blue"
              />
              <StaleChip dateStr={newestNewsDate} maxDays={STALE_NEWS_DAYS} />
            </div>
          }
          footerSource={
            <SnapshotFooterContent
              source={newsSourceSet}
              asOfDate={newestNewsDate || latestPriceDate}
              status="VERIFIED"
              footnote="Latest 3 by date"
            />
          }
          ctaText="Open Market Updates"
          onNavigate={() => onNavigate('news-developments')}
        >
          {marketUpdatesList.length === 0 ? (
            <div className="chart-empty-state">No market updates in the selected range.</div>
          ) : (
            <div className="overview-news-list">
              {marketUpdatesList.map((dev, idx) => (
                <div key={dev.id || idx} className="onl-item">
                  <div className="onl-top-row">
                    <span className={`category-tag ${getCategoryTagClass(dev.category_code)}`}>
                      {dev.category}
                    </span>
                    <span className={`scf-status-badge grade-${(dev.reliability_grade || 'B').toLowerCase()}`}>
                      Grade {dev.reliability_grade || 'Not graded'}
                    </span>
                    {['C', 'D'].includes((dev.reliability_grade || '').toUpperCase()) && (
                      <span className="rule01-warning">⚠️ Rumour / Unverified</span>
                    )}
                    <span className="onl-region font-semibold">{dev.region}</span>
                    <span className="onl-date text-muted">{dev.event_date}</span>
                  </div>
                  <h4 className="onl-headline font-bold">{dev.headline}</h4>
                  {dev.summary && dev.summary.trim() !== dev.headline.trim() && (
                    <p className="onl-summary">{dev.summary}</p>
                  )}
                  <div className="onl-source-meta">
                    {dev.source && dev.source !== '—' && <span><strong>Source:</strong> {dev.source}</span>}
                    {dev.url && (dev.url.startsWith('http://') || dev.url.startsWith('https://')) && (
                      <a
                        href={dev.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="onl-link"
                        onClick={e => e.stopPropagation()}
                      >
                        Source Link ↗
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </InteractiveSnapshotCard>
      </div>
    </div>
  );
}

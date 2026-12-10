import type {
  ChatResponse,
  DashboardData,
  DateRangeKey,
  ExecutiveBrief,
  IngestionRun,
  ReportResult,
  CuratedNewsResponse,
  NewsPipelineStatus,
  NewsSourceItem
} from './types';
export const API = import.meta.env.VITE_API_URL || '/api';
async function request<T>(path:string,init?:RequestInit):Promise<T>{const r=await fetch(`${API}${path}`,init);if(!r.ok)throw new Error(`${r.status} ${r.statusText}`);return r.json()}
function rangeParams(key:DateRangeKey){const p=new URLSearchParams();if(key!=='all'){const days=key==='30d'?30:key==='90d'?90:key==='6m'?183:365;const end=new Date();const start=new Date(end);start.setDate(start.getDate()-days);p.set('start',start.toISOString().slice(0,10));p.set('end',end.toISOString().slice(0,10))}return p}
export async function getDashboard(range:DateRangeKey):Promise<DashboardData>{const p=rangeParams(range);const add=(limit?:number)=>{const x=new URLSearchParams(p);if(limit)x.set('limit',String(limit));return x.size?`?${x}`:''};const [overview,prices,trade,sales,competitors,stocks,intelligence,brief]=await Promise.all([request(`/dashboard/bromine-overview${add()}`),request(`/prices${add(5000)}`),request(`/trade-records${add(10000)}`),request(`/sales-records${add(10000)}`),request('/competitors'),request(`/competitors/stocks${add()}`),request('/intelligence-items?limit=100'),request<ExecutiveBrief>('/executive-briefs/latest?product=bromine').catch(()=>null)]);return {overview,prices,trade,sales,competitors,stocks,intelligence,brief:brief||null} as DashboardData}
export const getLatestBrief=()=>request<ExecutiveBrief>('/executive-briefs/latest?product=bromine');
export const askQuestion=(question:string)=>request<ChatResponse>('/chat/query',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question})});
export const generateReport=(report_type:string)=>request<ReportResult>('/reports/generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({report_type})});
export const getIngestionStatus=()=>request<IngestionRun[]>('/ingestion/status?limit=25');
export const submitIntelligence=(payload:Record<string,string>)=>request<{id:number;status:string}>('/intelligence/manual',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});

export const getCuratedNews = (params?: { category?: string; geography?: string; impact_level?: string; limit?: number; offset?: number }) => {
  const q = new URLSearchParams();
  if (params?.category) q.set('category', params.category);
  if (params?.geography) q.set('geography', params.geography);
  if (params?.impact_level) q.set('impact_level', params.impact_level);
  if (params?.limit) q.set('limit', String(params.limit));
  if (params?.offset) q.set('offset', String(params.offset));
  const qs = q.toString() ? `?${q.toString()}` : '';
  return request<CuratedNewsResponse>(`/news/curated-feed${qs}`);
};

export const getNewsStatus = () => request<NewsPipelineStatus>('/news/status');
export const getNewsSources = () => request<NewsSourceItem[]>('/news/sources');
export const triggerNewsIngestion = () => request<{ status: string; message: string; stats: any }>('/news/ingest/trigger', { method: 'POST' });
export const getDataSourcesSummary = () => request<import('./types').DataSourcesSummary>('/data-sources/summary');

export const getCompetitorDossiers = () => request<import('./types').CompetitorDossierSummary[]>('/competitors/dossiers');
export const getCompetitorDossier = (competitorId: number) => request<import('./types').CompetitorDossierDetail>(`/competitors/${competitorId}/dossier`);
export const getCompetitorPulse = () => request<import('./types').CompetitorPulseItem[]>('/competitors/pulse');
export const getCompetitorExportRadar = (company: string = 'ARCHEAN') =>
  request<import('./types').CompetitorExportRadarData>(`/competitors/export-radar?company=${encodeURIComponent(company)}`);
export const getCompleteOverview = (frequency: 'monthly' | 'quarterly' | 'yearly' = 'monthly') =>
  request<import('./types').ExecutiveOverviewComplete>(`/dashboard/overview-complete?frequency=${frequency}`);

export const getSupplyIntelligence = () =>
  request<import('./types').Section2Supply>('/supply/intelligence');

export const refreshSupplyIntelligence = () =>
  request<import('./types').Section2Supply>('/supply/refresh', { method: 'POST' });

export const getArbitrageCockpit = (params?: {
  cif_usd_mt?: number;
  fx_rate?: number;
  bcd_pct?: number;
  port_handling_inr_kg?: number;
  inland_freight_inr_kg?: number;
}) => {
  const q = new URLSearchParams();
  if (params?.cif_usd_mt !== undefined) q.set('cif_usd_mt', String(params.cif_usd_mt));
  if (params?.fx_rate !== undefined) q.set('fx_rate', String(params.fx_rate));
  if (params?.bcd_pct !== undefined) q.set('bcd_pct', String(params.bcd_pct));
  if (params?.port_handling_inr_kg !== undefined) q.set('port_handling_inr_kg', String(params.port_handling_inr_kg));
  if (params?.inland_freight_inr_kg !== undefined) q.set('inland_freight_inr_kg', String(params.inland_freight_inr_kg));
  const qs = q.toString() ? `?${q.toString()}` : '';
  return request<import('./types').ArbitrageCockpitData>(`/pricing/arbitrage-cockpit${qs}`);
};

export const getPricingDecisionOutcome = () =>
  request<import('./types').PricingDecisionOutcome>('/pricing/decision-outcome');

export const getPricingLandscape = () =>
  request<import('./types').PricingLandscapeResponse>('/pricing/landscape');

export const getPricingHistoricalContext = () =>
  request<import('./types').PricingHistoricalContextResponse>('/pricing/historical-context');

export const getPricingDrivers = () =>
  request<import('./types').PricingDriversResponse>('/pricing/drivers');

export const getPricingScenarios = () =>
  request<import('./types').PricingScenariosResponse>('/pricing/scenarios');

export const getMarketForecast = () =>
  request<{
    status: string;
    message?: string;
    model_metadata?: {
      model_name: string;
      model_version: string;
      algorithm: string;
      training_data_cutoff: string;
      generation_timestamp: string;
      forecast_horizon_months: number;
      sample_size_months: number;
      evaluation_metrics: {
        mae_usd_mt: number;
        rmse_usd_mt: number;
        mape_pct: number;
      };
    };
    historical: Array<{
      date: string;
      month_label: string;
      avg_unit_value_usd_mt: number;
      avg_unit_value_usd_kg: number;
      volume_mt: number;
    }>;
    predictions: Array<{
      period: string;
      label: string;
      date: string;
      display_date: string;
      predicted_cif_usd_mt: number;
      predicted_price: number;
      lower_bound_usd: number;
      upper_bound_usd: number;
      lower_bound_usd_80?: number;
      upper_bound_usd_80?: number;
      confidence_level: number;
    }>;
  }>('/market/forecast');




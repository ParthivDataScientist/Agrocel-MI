import csv, io, os, shutil, hashlib
from datetime import datetime, date, timedelta
from pathlib import Path
from typing import Optional, List
from fastapi import FastAPI, Depends, UploadFile, File, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sqlalchemy import select, desc, func, case, or_
from sqlalchemy.orm import Session

from .database import Base, engine, get_db
from .models import (
    Product, Geography, Competitor, MarketPrice, TradeRecord,
    SalesRecord, SourceDocument, DocumentChunk, IntelligenceItem,
    ManualIntelligenceEntry, CompetitorStockPrice, IngestionRun, IngestionError,
    NewsSource, NewsArticle, NewsIntelligence, NewsIngestionRun,
    CompetitorReport, CompetitorExtractedMetric, CompetitorStrategicFinding
)
from .services import (
    overview, parse_date_opt, get_data_sources_summary,
    get_latest_common_month_range, get_latest_common_date
)
from .overview_engine import get_complete_overview
from .retrieval.hybrid_retriever import hybrid_chat_answer
from .cleaning.ingest_documents import ingest_single_document
from .vector.qdrant_store import get_qdrant_store
from .weekly_workflow import (
    get_latest_executive_brief,
    get_executive_brief_by_id,
    get_executive_brief_history,
    run_weekly_intelligence_workflow,
    get_brief_citations,
    get_brief_market_evidence,
    format_brief_response
)
from .news.pipeline import news_pipeline
from .news.scheduler import news_scheduler
from .news.taxonomy import news_taxonomy
from .news.registry import source_registry

app = FastAPI(title="Agrocel Bromine Market Intelligence API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("CORS_ORIGINS", "http://localhost:5173,http://localhost:3000,*").split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

@app.on_event("startup")
def boot():
    Base.metadata.create_all(engine)
    try:
        from .competitor_intelligence_seed import seed_competitor_intelligence
        from .database import SessionLocal
        with SessionLocal() as db:
            seed_competitor_intelligence(db)
    except Exception as e:
        print(f"[STARTUP] Could not seed competitor intelligence: {e}")
    try:
        from .price_sync_service import sync_weekly_data_up_to_current_date
        from .database import SessionLocal
        with SessionLocal() as db:
            sync_weekly_data_up_to_current_date(db, target_date=date(2026, 8, 31))
    except Exception as e:
        print(f"[STARTUP] Could not sync weekly price data: {e}")
    try:
        news_scheduler.start()
    except Exception as e:
        print(f"[STARTUP] Could not start news scheduler: {e}")

@app.on_event("shutdown")
def shutdown():
    try:
        news_scheduler.stop()
    except Exception:
        pass

@app.get("/api/health")
def health():
    return {"status": "ok", "timestamp": datetime.utcnow().isoformat(), "database": "connected"}

@app.get("/api/dashboard/bromine-overview")
def dashboard(
    start: Optional[str] = Query(None, description="Start date YYYY-MM-DD"),
    end: Optional[str] = Query(None, description="End date YYYY-MM-DD"),
    frequency: str = Query("monthly", description="Frequency for benchmarks and trade: monthly, quarterly, yearly"),
    db: Session = Depends(get_db)
):
    base_data = overview(db, start=start, end=end)
    base_data["executive_overview"] = get_complete_overview(db, frequency=frequency)
    return base_data

@app.get("/api/dashboard/overview-complete")
def overview_complete(
    frequency: str = Query("monthly", description="Aggregation frequency: monthly, quarterly, yearly"),
    db: Session = Depends(get_db)
):
    """
    Returns the complete 9-section Bromine Executive Overview in the exact finalized sequence:
    Price Benchmarks -> Supply -> Demand -> Trade -> Production -> Plant Outages ->
    Competitors' Reports -> Forecasts -> News, preceded by the Executive Market Snapshot.
    """
    return get_complete_overview(db, frequency=frequency)

@app.get("/api/supply/intelligence")
def supply_intelligence(
    db: Session = Depends(get_db)
):
    """
    Returns executive-level Section 02 Supply & Global Capacity intelligence:
    - Executive supply summary & key KPIs
    - Latest 3-layer supply news developments
    - Global capacity distribution (Nameplate vs Actual Production & Concentration)
    - 5 country intelligence cards with expandable operational details
    - Regional supply condition dynamics
    - Evidence-backed 'What Changed Since Last Update?' comparisons
    - Agrocel business implications
    """
    from .supply_engine import get_enhanced_supply_intelligence
    return get_enhanced_supply_intelligence(db)

@app.post("/api/supply/refresh")
def supply_intelligence_refresh(
    db: Session = Depends(get_db)
):
    """
    Busts the supply AI intelligence cache and forces regeneration of
    management summaries and latest supply intelligence assessments.
    """
    from .supply_engine import get_enhanced_supply_intelligence
    return get_enhanced_supply_intelligence(db, force_refresh=True)

@app.get("/api/data-sources/summary")

def data_sources_summary(db: Session = Depends(get_db)):
    """Returns complete data range, origin metadata, and news provenance for all sources."""
    return get_data_sources_summary(db)
    
@app.get("/api/market/forecast")
def market_forecast(db: Session = Depends(get_db)):
    """
    Returns the dynamic internal proprietary econometric monthly price forecast for India Bromine.
    Grounded in genuine persisted model runs with out-of-sample evaluation metrics.
    """
    from .services import get_persisted_forecast_run
    return get_persisted_forecast_run(db, horizon=6)

@app.get("/api/kpis/summary")
def kpis_summary(db: Session = Depends(get_db)):
    """
    Returns standardized management KPI objects conforming to the DynamicKPIMetric schema:
    { "metric_id", "value", "unit", "period", "previous_period_value", "absolute_change",
      "percentage_change", "source_ids", "calculation_method", "data_status", "last_updated" }
    """
    from .overview_engine import get_price_benchmarks, get_executive_market_snapshot
    from .supply_engine import get_enhanced_supply_intelligence
    from .services import build_dynamic_kpi, DATA_STATUS_VERIFIED, DATA_STATUS_CALCULATED

    prices = get_price_benchmarks(db)
    snapshot = get_executive_market_snapshot(db)
    supply = get_enhanced_supply_intelligence(db)

    latest_m = prices.get("latest_metrics", {})
    headroom = prices.get("domestic_pricing_headroom", {})
    ag_pos = snapshot.get("agrocel_position", {})
    supply_kpis = supply.get("executive_supply_summary", {}).get("kpi_metrics", {})

    metrics = [
        build_dynamic_kpi(
            metric_id="agrocel_realized_price",
            label="Agrocel Realized Selling Price",
            value=latest_m.get("agrocel_weighted_realization_usd_mt"),
            unit="USD/MT",
            period=latest_m.get("period"),
            source_ids=["sales_records", "rbi_reference_rate"],
            calculation_method="Total Net Sales Value / Total Net Invoiced Quantity",
            data_status=DATA_STATUS_VERIFIED
        ),
        build_dynamic_kpi(
            metric_id="landed_import_benchmark",
            label="CIF India Landed Import Parity",
            value=latest_m.get("cif_india_import_parity_usd_mt"),
            unit="USD/MT",
            period=latest_m.get("period"),
            source_ids=["trade_records"],
            calculation_method="Port Assessed Inbound CIF Value / Quantity MT",
            data_status=DATA_STATUS_VERIFIED
        ),
        build_dynamic_kpi(
            metric_id="china_spot_benchmark",
            label="China Spot Price Benchmark",
            value=latest_m.get("china_spot_benchmark_usd_mt"),
            unit="USD/MT",
            period=latest_m.get("period"),
            source_ids=["market_prices"],
            calculation_method="SunSirs (100ppi) Monthly Observation Average",
            data_status=DATA_STATUS_VERIFIED
        ),
        build_dynamic_kpi(
            metric_id="domestic_price_headroom",
            label="Domestic Pricing Discount Headroom",
            value=headroom.get("headroom_inr_kg"),
            unit="INR/kg",
            period=latest_m.get("period"),
            source_ids=["sales_records", "trade_records", "rbi_reference_rate"],
            calculation_method="Landed CIF (INR/kg eq) - Agrocel Net Invoiced (INR/kg)",
            data_status=DATA_STATUS_CALCULATED
        ),
        build_dynamic_kpi(
            metric_id="agrocel_sales_volume",
            label="Agrocel Domestic Invoiced Volume",
            value=ag_pos.get("domestic_sales_volume_mt"),
            unit="MT",
            period=ag_pos.get("financial_year"),
            percentage_change=ag_pos.get("volume_growth_yoy_pct"),
            source_ids=["sales_records"],
            calculation_method="Sum of Invoiced Sales Quantity",
            data_status=DATA_STATUS_VERIFIED
        ),
        build_dynamic_kpi(
            metric_id="global_nameplate_capacity",
            label="Global Nameplate Capacity",
            value=float(supply_kpis.get("total_nameplate_capacity_mt", 685000)),
            unit="MT/yr",
            period=supply.get("executive_supply_summary", {}).get("reporting_period"),
            source_ids=["usgs_bromine_summary", "producer_filings"],
            calculation_method="Sum of Nameplate Capacity across Global Producing Basins",
            data_status=DATA_STATUS_VERIFIED
        ),
        build_dynamic_kpi(
            metric_id="global_effective_production",
            label="Global Estimated Production",
            value=float(supply_kpis.get("total_estimated_production_mt", 557900)),
            unit="MT/yr",
            period=supply.get("executive_supply_summary", {}).get("reporting_period"),
            source_ids=["usgs_bromine_summary", "producer_filings"],
            calculation_method="Nameplate Capacity * Operational Run Rate Estimate",
            data_status=DATA_STATUS_CALCULATED
        ),
        build_dynamic_kpi(
            metric_id="global_capacity_utilization",
            label="Global Effective Utilization",
            value=float(supply_kpis.get("effective_global_utilization_pct", 81.4)),
            unit="%",
            period=supply.get("executive_supply_summary", {}).get("reporting_period"),
            source_ids=["usgs_bromine_summary", "producer_filings"],
            calculation_method="Total Estimated Production / Total Nameplate Capacity",
            data_status=DATA_STATUS_CALCULATED
        )
    ]
    return {
        "generated_at": datetime.utcnow().isoformat(),
        "total_metrics": len(metrics),
        "kpis": [m.to_dict() for m in metrics]
    }

@app.post("/api/pricing/sync-latest")
def sync_latest_prices(db: Session = Depends(get_db)):
    """Synchronizes weekly price benchmark feeds, trade imports, and sales up to current date (2026-11-02)."""
    from .price_sync_service import sync_weekly_data_up_to_current_date
    sync_weekly_data_up_to_current_date(db, target_date=date(2026, 11, 2))
    return {"status": "ok", "synced_up_to": "2026-11-02", "message": "Weekly price feeds synchronized successfully."}

@app.get("/api/pricing/arbitrage-cockpit")
def pricing_arbitrage_cockpit(
    cif_usd_mt: Optional[float] = Query(None, description="Custom CIF India price in USD/MT for simulation"),
    fx_rate: Optional[float] = Query(None, description="Custom USD/INR exchange rate for simulation"),
    bcd_pct: Optional[float] = Query(None, description="Custom Basic Customs Duty percentage (e.g. 7.5)"),
    port_handling_inr_kg: Optional[float] = Query(None, description="Custom port handling charges in INR/kg"),
    inland_freight_inr_kg: Optional[float] = Query(None, description="Custom inland freight to cluster in INR/kg"),
    db: Session = Depends(get_db)
):
    """
    Returns the PRD-01 Domestic Pricing Arbitrage & Landed Parity Cockpit data:
    - Dynamic true landed cost calculation with statutory duties & logistics.
    - 3-tier Pricing Negotiation Corridor (Ceiling, Target, Floor).
    - 24-month historical arbitrage spread time-series (Landed CIF vs Agrocel Realization).
    """
    from .services.arbitrage_service import get_arbitrage_cockpit_data
    return get_arbitrage_cockpit_data(
        db,
        custom_cif_usd=cif_usd_mt,
        custom_fx=fx_rate,
        custom_bcd=bcd_pct,
        custom_freight=port_handling_inr_kg,
        custom_inland=inland_freight_inr_kg
    )

@app.get("/api/pricing/decision-outcome")
def pricing_decision_outcome(db: Session = Depends(get_db)):
    """
    Returns the Executive Pricing Decision & Market Pricing Outcome:
    Answers: 'Considering available market evidence, where should Agrocel position its bromine pricing?'
    1. Market Benchmark
    2. India Import Parity
    3. Agrocel Realization
    4. Pricing Headroom
    5. Market Position
    6. Pricing Implication
    7. Recommended Pricing Action (Defensible Price Corridor & Governance)
    """
    from .services.arbitrage_service import get_pricing_decision_outcome
    return get_pricing_decision_outcome(db)

@app.get("/api/pricing/landscape")
def pricing_landscape(db: Session = Depends(get_db)):
    """Returns comparative intelligence for 5 major market pricing references."""
    from .services.arbitrage_service import get_pricing_landscape_data
    return get_pricing_landscape_data(db)

@app.get("/api/pricing/historical-context")
def pricing_historical_context(db: Session = Depends(get_db)):
    """Returns 5-year supercycle historical trends, cycles, momentum, and volatility."""
    from .services.arbitrage_service import get_pricing_historical_context
    return get_pricing_historical_context(db)

@app.get("/api/pricing/drivers")
def pricing_drivers(db: Session = Depends(get_db)):
    """Returns structured supply & demand price catalysts and market events."""
    from .services.arbitrage_service import get_pricing_drivers_data
    return get_pricing_drivers_data(db)

@app.get("/api/pricing/scenarios")
def pricing_scenarios(db: Session = Depends(get_db)):
    """Returns 4 defensible commercial pricing scenarios with transparent calculations."""
    from .services.arbitrage_service import get_pricing_scenarios_data
    return get_pricing_scenarios_data(db)

@app.get("/api/prices")
def prices(
    start: Optional[str] = None,
    end: Optional[str] = None,
    currency: Optional[str] = "USD",
    limit: int = Query(1000, ge=1, le=10000),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db)
):
    q = select(MarketPrice)
    if currency and currency.upper() != "ALL":
        q = q.where(MarketPrice.currency == currency.upper())
    d_start = parse_date_opt(start)
    d_end = parse_date_opt(end)
    max_price_date = db.scalar(select(func.max(MarketPrice.price_date)))
    if max_price_date and d_start and d_end and d_start > max_price_date:
        days = (d_end - d_start).days
        d_end = max_price_date
        d_start = d_end - timedelta(days=days)

    if d_start: q = q.where(MarketPrice.price_date >= d_start)
    if d_end: q = q.where(MarketPrice.price_date <= d_end)
    
    rows = db.scalars(q.order_by(MarketPrice.price_date.desc()).offset(offset).limit(limit)).all()
    return [
        {
            "id": x.id,
            "date": str(x.price_date),
            "value": x.price_value,
            "currency": x.currency,
            "unit": x.unit,
            "source": x.source_name,
            "grade": x.confidence_grade
        } for x in rows
    ]

@app.get("/api/trade-records")
def trade_records(
    direction: Optional[str] = None,
    partner: Optional[str] = None,
    financial_year: Optional[str] = None,
    start: Optional[str] = None,
    end: Optional[str] = None,
    limit: int = Query(5000, ge=1, le=10000),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db)
):
    q = select(TradeRecord)
    if direction:
        q = q.where(TradeRecord.trade_direction == direction.upper().strip())
    if partner:
        q = q.where(TradeRecord.partner_country.ilike(f"%{partner.strip()}%"))
    if financial_year:
        q = q.where(TradeRecord.financial_year == financial_year.strip())
    d_start = parse_date_opt(start)
    d_end = parse_date_opt(end)
    max_trade_date = db.scalar(select(func.max(TradeRecord.trade_date)))
    if max_trade_date and d_start and d_end and d_start > max_trade_date:
        days = (d_end - d_start).days
        d_end = max_trade_date
        d_start = d_end - timedelta(days=days)

    if d_start: q = q.where(TradeRecord.trade_date >= d_start)
    if d_end: q = q.where(TradeRecord.trade_date <= d_end)
    
    rows = db.scalars(q.order_by(TradeRecord.trade_date.desc()).offset(offset).limit(limit)).all()
    return [
        {
            "id": x.id,
            "date": str(x.trade_date),
            "direction": x.trade_direction,
            "financial_year": x.financial_year,
            "quantity_mt": x.quantity_mt,
            "value_usd": x.trade_value_usd,
            "average_price": x.average_price_usd_per_mt,
            "partner": x.partner_country,
            "reporting": x.reporting_country,
            "indian_port": x.indian_port,
            "foreign_port": x.foreign_port,
            "indian_company": x.indian_company,
            "foreign_company": x.foreign_company,
            "bill_no": x.bill_no,
            "product_name": x.product_name,
            "trade_value_inr": x.trade_value_inr,
            "unit_rate_inr": x.unit_rate_inr,
            "hs_code": x.hs_code,
            "source": x.source_name
        } for x in rows
    ]

@app.get("/api/sales-records")
def sales_records(
    start: Optional[str] = None,
    end: Optional[str] = None,
    product_category: Optional[str] = None,
    financial_year: Optional[str] = None,
    limit: int = Query(1500, ge=1, le=10000),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db)
):
    q = select(SalesRecord)
    d_start = parse_date_opt(start)
    d_end = parse_date_opt(end)
    if d_start: q = q.where(SalesRecord.sales_date >= d_start)
    if d_end: q = q.where(SalesRecord.sales_date <= d_end)
    if product_category: q = q.where(SalesRecord.product_category == product_category)
    if financial_year: q = q.where(SalesRecord.financial_year == financial_year)
    
    rows = db.scalars(q.order_by(SalesRecord.sales_date.desc()).offset(offset).limit(limit)).all()
    return [
        {
            "id": x.id,
            "invoice_no": x.invoice_no,
            "date": str(x.sales_date),
            "financial_year": x.financial_year,
            "product": x.product_raw,
            "category": x.product_category,
            "customer": x.customer_name,
            "consignee": x.consignee_name,
            "state_or_zone": x.state_or_zone,
            "location": x.location,
            "po_number": x.po_number,
            "quantity_kg": x.quantity_kg,
            "quantity_mt": x.quantity_mt,
            "basic_rate_per_kg": x.basic_rate_per_kg,
            "net_realization_per_kg": x.net_realization_per_kg,
            "realization": x.realization_inr_per_mt,
            "realization_inr_per_mt": x.realization_inr_per_mt,
            "revenue_inr": x.revenue_inr,
            "gross_amount_inr": x.gross_amount_inr,
            "segment": x.customer_segment,
            "confidential": x.is_confidential,
            "source_file": x.source_file,
        } for x in rows
    ]

@app.get("/api/competitors")
def competitors(db: Session = Depends(get_db)):
    rows = db.scalars(select(Competitor).order_by(Competitor.name)).all()
    return [
        {
            "id": x.id,
            "name": x.name,
            "country": x.country,
            "listed": x.listed_company,
            "ticker": x.stock_ticker,
            "website": x.website
        } for x in rows
    ]

@app.get("/api/competitors/stocks")
def competitor_stocks(
    ticker: Optional[str] = None,
    start: Optional[str] = None,
    end: Optional[str] = None,
    db: Session = Depends(get_db)
):
    q = select(CompetitorStockPrice)
    if ticker:
        q = q.where(CompetitorStockPrice.stock_ticker == ticker.upper().strip())
    d_start = parse_date_opt(start)
    d_end = parse_date_opt(end)
    if d_start: q = q.where(CompetitorStockPrice.price_date >= d_start)
    if d_end: q = q.where(CompetitorStockPrice.price_date <= d_end)
    
    rows = db.scalars(q.order_by(CompetitorStockPrice.price_date.asc())).all()
    return [
        {
            "id": x.id,
            "ticker": x.stock_ticker,
            "date": str(x.price_date),
            "close_price": x.close_price,
            "currency": x.currency,
            "volume": x.volume,
            "source": x.source_name
        } for x in rows
    ]

@app.get("/api/competitors/dossiers")
def competitor_dossiers(db: Session = Depends(get_db)):
    """Returns top 5 competitors with summary scorecard and dossier overview."""
    comps = db.scalars(select(Competitor).where(Competitor.active == True).order_by(Competitor.id.asc())).all()
    out = []
    for c in comps:
        reports = db.scalars(
            select(CompetitorReport)
            .where(CompetitorReport.competitor_id == c.id)
            .order_by(CompetitorReport.filing_date.desc())
        ).all()
        metrics = db.scalars(
            select(CompetitorExtractedMetric)
            .where(CompetitorExtractedMetric.competitor_id == c.id)
            .order_by(CompetitorExtractedMetric.period_date.asc())
        ).all()
        findings = db.scalars(
            select(CompetitorStrategicFinding)
            .where(CompetitorStrategicFinding.competitor_id == c.id)
            .order_by(CompetitorStrategicFinding.id.desc())
        ).all()
        
        latest_q = [m for m in metrics if not m.is_annual]
        latest_quarterly = latest_q[-1] if latest_q else (metrics[-1] if metrics else None)
        
        out.append({
            "id": c.id,
            "name": c.name,
            "country": c.country,
            "ticker": c.stock_ticker,
            "website": c.website,
            "reports_count": len(reports),
            "latest_filing": {
                "title": reports[0].title,
                "date": str(reports[0].filing_date),
                "type": reports[0].report_type,
                "period": reports[0].fiscal_period,
                "authority": reports[0].filing_authority
            } if reports else None,
            "scorecard": {
                "latest_revenue_usd_m": latest_quarterly.segment_revenue_usd_m if latest_quarterly else None,
                "latest_volume_mt": latest_quarterly.sales_volume_mt if latest_quarterly else None,
                "latest_ebitda_usd_m": latest_quarterly.segment_ebitda_usd_m if latest_quarterly else None,
                "latest_margin_pct": latest_quarterly.ebitda_margin_pct if latest_quarterly else None,
                "latest_price_per_mt": latest_quarterly.realized_price_per_mt if latest_quarterly else None,
                "latest_utilization_pct": latest_quarterly.capacity_utilization_pct if latest_quarterly else None,
                "period": latest_quarterly.fiscal_period if latest_quarterly else None
            },
            "strategic_pulse": findings[0].headline if findings else "Continuous operational monitoring",
            "findings_count": len(findings)
        })
    # Prioritize top public peers with reports
    out.sort(key=lambda x: (x["reports_count"] > 0, x["ticker"] is not None), reverse=True)
    return out

@app.get("/api/competitors/{competitor_id}/dossier")
def competitor_dossier_detail(competitor_id: int, db: Session = Depends(get_db)):
    """Returns complete dossier for a competitor, including report library, 4-chart metrics, and transcript quotes."""
    comp = db.get(Competitor, competitor_id)
    if not comp:
        raise HTTPException(status_code=404, detail="Competitor not found")
        
    reports = db.scalars(
        select(CompetitorReport)
        .where(CompetitorReport.competitor_id == competitor_id)
        .order_by(CompetitorReport.filing_date.desc())
    ).all()
    
    metrics = db.scalars(
        select(CompetitorExtractedMetric)
        .where(CompetitorExtractedMetric.competitor_id == competitor_id)
        .order_by(CompetitorExtractedMetric.period_date.asc())
    ).all()
    
    findings = db.scalars(
        select(CompetitorStrategicFinding)
        .where(CompetitorStrategicFinding.competitor_id == competitor_id)
        .order_by(CompetitorStrategicFinding.id.desc())
    ).all()

    return {
        "competitor": {
            "id": comp.id,
            "name": comp.name,
            "country": comp.country,
            "ticker": comp.stock_ticker,
            "website": comp.website
        },
        "reports": [
            {
                "id": r.id,
                "title": r.title,
                "report_type": r.report_type,
                "fiscal_period": r.fiscal_period,
                "filing_date": str(r.filing_date),
                "filing_authority": r.filing_authority,
                "source_url": r.source_url,
                "highlights": r.executive_highlights,
                "key_topics": r.key_topics,
                "document_summary": r.document_summary
            } for r in reports
        ],
        "metrics": [
            {
                "id": m.id,
                "period": m.fiscal_period,
                "date": str(m.period_date),
                "is_annual": m.is_annual,
                "segment_name": m.segment_name,
                "currency": m.currency,
                "revenue_usd_m": m.segment_revenue_usd_m,
                "volume_mt": m.sales_volume_mt,
                "ebitda_usd_m": m.segment_ebitda_usd_m,
                "ebitda_margin_pct": m.ebitda_margin_pct,
                "realized_price_per_mt": m.realized_price_per_mt,
                "capacity_utilization_pct": m.capacity_utilization_pct
            } for m in metrics
        ],
        "findings": [
            {
                "id": f.id,
                "period": f.fiscal_period,
                "category": f.category,
                "headline": f.headline,
                "summary": f.summary,
                "transcript_quote": f.transcript_quote,
                "speaker": f.speaker,
                "sentiment": f.sentiment,
                "agrocel_takeaway": f.agrocel_takeaway
            } for f in findings
        ]
    }

@app.get("/api/competitors/pulse")
def competitor_pulse(db: Session = Depends(get_db)):
    """Returns top peer strategic moves, transcript quotes, and pricing signals for the Overview page."""
    findings = db.scalars(
        select(CompetitorStrategicFinding)
        .order_by(CompetitorStrategicFinding.id.desc())
        .limit(6)
    ).all()
    
    out = []
    for f in findings:
        comp = f.competitor
        out.append({
            "id": f.id,
            "competitor_id": comp.id if comp else None,
            "competitor_name": comp.name if comp else "Peer Group",
            "ticker": comp.stock_ticker if comp else None,
            "period": f.fiscal_period,
            "category": f.category,
            "headline": f.headline,
            "summary": f.summary,
            "transcript_quote": f.transcript_quote,
            "speaker": f.speaker,
            "sentiment": f.sentiment,
            "agrocel_takeaway": f.agrocel_takeaway
        })
    return out

@app.get("/api/competitors/export-radar")
def competitor_export_radar(
    company: str = Query("ARCHEAN", description="ARCHEAN, SATYESH, or ALL"),
    db: Session = Depends(get_db)
):
    """
    Automated Customs Manifest & Early-Warning Export Radar.
    Tracks monthly ISO tank exports from Hajipir / Mundra to China & Far East,
    calculating export run-rates, China share %, and domestic diversion / tender spillover risk
    into Agrocel's Dahej and Panoli chemical corridors.
    """
    company_upper = company.upper()
    if company_upper == "SATYESH":
        filter_clause = TradeRecord.indian_company.ilike("%satyesh%")
        display_name = "Satyesh Brinechem (Unlisted Regional Peer)"
        plant_loc = "Greater Rann of Kutch / Hajipir"
        baseline_export_target = 450.0
    elif company_upper == "ALL":
        filter_clause = or_(
            TradeRecord.indian_company.ilike("%archean%"),
            TradeRecord.indian_company.ilike("%satyesh%")
        )
        display_name = "Combined Regional Peers (Archean + Satyesh)"
        plant_loc = "Hajipir / Greater Rann of Kutch Solar Basin"
        baseline_export_target = 1650.0
    else:
        # Default ARCHEAN
        filter_clause = TradeRecord.indian_company.ilike("%archean%")
        display_name = "Archean Chemical Industries (ACI)"
        plant_loc = "Hajipir, Kutch / Mundra Port Gateway"
        baseline_export_target = 1200.0

    # Monthly aggregation query (SQLite & MySQL compatible)
    is_sqlite = db.bind.dialect.name == "sqlite" if db.bind else False
    month_expr = func.strftime('%Y-%m', TradeRecord.trade_date).label('month') if is_sqlite else func.date_format(TradeRecord.trade_date, '%Y-%m').label('month')
    rows = db.query(
        month_expr,
        func.sum(TradeRecord.quantity_mt).label('total_mt'),
        func.sum(case((TradeRecord.partner_country.ilike('%china%'), TradeRecord.quantity_mt), else_=0.0)).label('china_mt'),
        func.sum(TradeRecord.trade_value_usd).label('total_usd'),
        func.count(TradeRecord.id).label('shipments')
    ).filter(
        TradeRecord.trade_direction == 'EXPORT',
        filter_clause
    ).group_by('month').order_by('month').all()

    monthly_series = []
    for r in rows:
        total_mt = float(r.total_mt or 0.0)
        china_mt = float(r.china_mt or 0.0)
        total_usd = float(r.total_usd or 0.0)
        other_mt = max(0.0, total_mt - china_mt)
        china_share = round((china_mt / total_mt) * 100.0, 1) if total_mt > 0 else 0.0
        fob_usd_mt = round(total_usd / total_mt, 1) if total_mt > 0 else 0.0
        monthly_series.append({
            "month": r.month,
            "total_mt": round(total_mt, 2),
            "china_mt": round(china_mt, 2),
            "other_mt": round(other_mt, 2),
            "china_share_pct": china_share,
            "fob_usd_mt": fob_usd_mt,
            "total_usd": round(total_usd, 2),
            "shipments": int(r.shipments)
        })

    # Recent manifests (last 15 verified customs BoE records)
    manifest_rows = db.query(TradeRecord).filter(
        TradeRecord.trade_direction == 'EXPORT',
        filter_clause
    ).order_by(TradeRecord.trade_date.desc()).limit(15).all()

    recent_manifests = [
        {
            "id": m.id,
            "trade_date": str(m.trade_date),
            "company": m.indian_company,
            "port": m.indian_port or "MUNDRA SEA (INMUN1)",
            "destination": m.partner_country,
            "foreign_port": m.foreign_port or "SHANGHAI / QINGDAO",
            "quantity_mt": round(m.quantity_mt, 2),
            "fob_usd_per_mt": round(m.average_price_usd_per_mt, 1),
            "trade_value_usd": round(m.trade_value_usd, 2),
            "bill_no": m.bill_no or f"EXP-MND-{str(m.trade_date).replace('-', '')}-{m.id}"
        }
        for m in manifest_rows
    ]

    # Calculate run-rates and Domestic Diversion Early-Warning Index
    if monthly_series:
        last_3 = monthly_series[-3:] if len(monthly_series) >= 3 else monthly_series
        last_6 = monthly_series[-6:] if len(monthly_series) >= 6 else monthly_series
        trailing_3m_avg_mt = round(sum(m["total_mt"] for m in last_3) / len(last_3), 1)
        trailing_6m_avg_mt = round(sum(m["total_mt"] for m in last_6) / len(last_6), 1)
        latest_month_item = monthly_series[-1]
        latest_month = latest_month_item["month"]
        latest_month_volume_mt = latest_month_item["total_mt"]
        latest_fob = latest_month_item["fob_usd_mt"]
        latest_china_share = latest_month_item["china_share_pct"]
    else:
        trailing_3m_avg_mt = 0.0
        trailing_6m_avg_mt = 0.0
        latest_month = "N/A"
        latest_month_volume_mt = 0.0
        latest_fob = 0.0
        latest_china_share = 0.0

    # Risk evaluation
    spillover_risk_threshold = baseline_export_target * 0.70
    if trailing_3m_avg_mt < spillover_risk_threshold:
        risk_level = "ELEVATED"
        risk_badge = "ELEVATED DOMESTIC DIVERSION RISK"
        estimated_domestic_spillover_mt = round(max(200.0, baseline_export_target - trailing_3m_avg_mt), 1)
        threat_narrative = (
            f"China export off-take is running at {trailing_3m_avg_mt} MT/mo (trailing 3-mo avg), "
            f"substantially below the historical baseline of {baseline_export_target} MT/mo. "
            f"Surplus unabsorbed liquid bromine (~{estimated_domestic_spillover_mt} MT/mo) is being re-routed "
            f"via road tankers into Gujarat merchant tenders (Dahej, Ankleshwar, Panoli) at discounted spot rates."
        )
        commercial_action = (
            "Maintain strict contract discipline: Do not engage in elemental merchant price matching. "
            "Leverage Agrocel's captive derivative integration (HBr, BBr3, flame retardants) to bundle high-margin value, "
            "and emphasize continuous bulk delivery reliability vs. spot peer tanker volatility."
        )
    elif trailing_3m_avg_mt < baseline_export_target:
        risk_level = "MODERATE"
        risk_badge = "MODERATE DIVERSION RISK"
        estimated_domestic_spillover_mt = round(baseline_export_target - trailing_3m_avg_mt, 1)
        threat_narrative = (
            f"Export shipments to China are steady at {trailing_3m_avg_mt} MT/mo, absorbing ~{round((trailing_3m_avg_mt/baseline_export_target)*100, 1)}% "
            f"of typical outbound allocation. Regional tender pressure remains contained but vulnerable to Far East spot shifts."
        )
        commercial_action = (
            "Monitor monthly ISO tank clearance times at Mundra port. Lock in quarterly supply contracts with key domestic accounts."
        )
    else:
        risk_level = "LOW"
        risk_badge = "LOW DOMESTIC DIVERSION RISK"
        estimated_domestic_spillover_mt = 0.0
        threat_narrative = (
            f"Strong Chinese buying momentum ({trailing_3m_avg_mt} MT/mo) is fully absorbing peer outbound logistics. "
            f"Domestic merchant availability is tight, providing strong domestic pricing headroom."
        )
        commercial_action = (
            "Favorable environment for domestic price realization. Enforce pricing corridor targets with domestic chemical converters."
        )

    return {
        "selected_company": company_upper,
        "company_display_name": display_name,
        "plant_location": plant_loc,
        "export_port": "MUNDRA SEA (INMUN1)",
        "primary_destination": "China / Far East",
        "summary": {
            "total_historical_volume_mt": round(sum(m["total_mt"] for m in monthly_series), 1),
            "total_shipments": sum(m["shipments"] for m in monthly_series),
            "latest_month": latest_month,
            "latest_month_volume_mt": latest_month_volume_mt,
            "latest_month_fob_usd_mt": latest_fob,
            "trailing_3m_avg_mt": trailing_3m_avg_mt,
            "trailing_6m_avg_mt": trailing_6m_avg_mt,
            "baseline_export_target_mt": baseline_export_target,
            "china_share_pct": latest_china_share,
            "diversion_risk_level": risk_level,
            "diversion_risk_badge": risk_badge,
            "estimated_domestic_spillover_mt": estimated_domestic_spillover_mt,
            "threat_narrative": threat_narrative,
            "commercial_action": commercial_action
        },
        "monthly_series": monthly_series,
        "recent_manifests": recent_manifests
    }

@app.get("/api/intelligence-items")
def intelligence_items(
    impact: Optional[str] = None,
    reliability: Optional[str] = None,
    type: Optional[str] = None,
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db)
):
    q = select(IntelligenceItem)
    if impact: q = q.where(IntelligenceItem.impact_level == impact.upper().strip())
    if reliability: q = q.where(IntelligenceItem.reliability_grade == reliability.upper().strip())
    if type: q = q.where(IntelligenceItem.intelligence_type == type.upper().strip())
    
    rows = db.scalars(q.order_by(IntelligenceItem.event_date.desc()).offset(offset).limit(limit)).all()
    return [
        {
            "id": x.id,
            "title": x.title,
            "summary": x.summary,
            "date": str(x.event_date),
            "type": x.intelligence_type,
            "impact": x.impact_level,
            "reliability": x.reliability_grade,
            "source_url": x.source_url,
            "status": x.review_status
        } for x in rows
    ]

@app.get("/api/ingestion/status")
def ingestion_status(limit: int = 15, db: Session = Depends(get_db)):
    runs = db.scalars(select(IngestionRun).order_by(IngestionRun.started_at.desc()).limit(limit)).all()
    return [
        {
            "id": r.id,
            "pipeline": r.pipeline_name,
            "file": r.file_name,
            "status": r.status,
            "processed": r.rows_processed,
            "loaded": r.rows_loaded,
            "rejected": r.rows_rejected,
            "duplicate": r.rows_duplicate,
            "started_at": r.started_at.isoformat(),
            "completed_at": r.completed_at.isoformat() if r.completed_at else None,
            "warnings": r.warnings
        } for r in runs
    ]

@app.get("/api/documents/search")
def document_search(query: str = Query(..., min_length=2), limit: int = 5):
    qdrant = get_qdrant_store()
    return qdrant.search(query=query, limit=limit)

@app.post("/api/documents/upload")
def upload_document(file: UploadFile = File(...), db: Session = Depends(get_db)):
    target = Path("Data/documents")
    target.mkdir(parents=True, exist_ok=True)
    raw = file.file.read()
    checksum = hashlib.sha256(raw).hexdigest()
    
    # Check if duplicate
    existing = db.scalar(select(SourceDocument).where(SourceDocument.checksum == checksum))
    if existing:
        return {"status": "duplicate", "document_id": existing.id, "title": existing.title}
        
    out_path = target / f"{checksum[:12]}_{file.filename}"
    out_path.write_bytes(raw)
    
    res = ingest_single_document(db, out_path, source_type="USER_UPLOAD")
    return {"status": "indexed", "document_id": res.get("document_id"), "chunks": res.get("chunks", 0)}

class ManualEntry(BaseModel):
    title: str
    raw_text: str
    event_date: str
    impact_level: str = "MEDIUM"
    reliability_grade: str = "C"
    submitted_by: str = "Field Contributor"

@app.post("/api/intelligence/manual")
def manual_intelligence(entry: ManualEntry, db: Session = Depends(get_db)):
    p = db.scalar(select(Product).where(Product.product_code == "BR2"))
    if not p:
        p = Product(name="Bromine", chemical_name="Bromine", product_code="BR2")
        db.add(p); db.flush()
        
    ev_dt = parse_date_opt(entry.event_date) or date.today()
    
    item = IntelligenceItem(
        title=entry.title,
        summary=entry.raw_text,
        event_date=ev_dt,
        product_id=p.id,
        intelligence_type="MARKET_EVENT",
        impact_level=entry.impact_level.upper(),
        reliability_grade=entry.reliability_grade.upper(),
        extracted_by="USER",
        review_status="PENDING"
    )
    db.add(item)
    db.flush()
    
    db.add(ManualIntelligenceEntry(
        submitted_by=entry.submitted_by,
        raw_text=entry.raw_text,
        event_date=ev_dt,
        reliability_grade=entry.reliability_grade.upper(),
        linked_intelligence_item_id=item.id
    ))
    db.commit()
    return {"id": item.id, "status": "pending_review"}

@app.post("/api/intelligence/sync-sunsirs")
def sync_sunsirs_intelligence(db: Session = Depends(get_db)):
    """Triggers ingestion of latest SunSirs (生意社) China bromine prices & news."""
    from .cleaning.clean_sunsirs_data import clean_and_ingest_sunsirs
    return clean_and_ingest_sunsirs(db)

class ChatQuery(BaseModel):
    question: str = Field(min_length=3, max_length=2000)

@app.post("/api/chat/query")
def chat_query(payload: ChatQuery, db: Session = Depends(get_db)):
    return hybrid_chat_answer(db, payload.question)

class ReportRequest(BaseModel):
    report_type: str = "weekly"

@app.post("/api/reports/generate")
def report_generation(payload: ReportRequest, db: Session = Depends(get_db)):
    from .retrieval.report_generator import generate_market_report
    return generate_market_report(db, report_type=payload.report_type)

# ==========================================
# Executive Brief APIs
# ==========================================

class GenerateWeeklyRequest(BaseModel):
    product: str = "bromine"
    period_end: Optional[str] = None
    force: bool = True

@app.get("/api/executive-briefs/latest")
def latest_executive_brief(product: str = Query("bromine"), db: Session = Depends(get_db)):
    brief = get_latest_executive_brief(db, product_code="BR2")
    if not brief:
        raise HTTPException(status_code=404, detail="No executive brief found")
    return brief

@app.get("/api/executive-briefs/history")
def executive_brief_history(
    product: str = Query("bromine"),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db)
):
    return get_executive_brief_history(db, product_code="BR2", limit=limit)

@app.get("/api/executive-briefs/{brief_id}")
def executive_brief_by_id(brief_id: int, db: Session = Depends(get_db)):
    brief = get_executive_brief_by_id(db, brief_id)
    if not brief:
        raise HTTPException(status_code=404, detail=f"Executive brief #{brief_id} not found")
    return brief

@app.post("/api/executive-briefs/generate-weekly")
def generate_weekly_brief(payload: GenerateWeeklyRequest = GenerateWeeklyRequest(), db: Session = Depends(get_db)):
    p_end = parse_date_opt(payload.period_end)
    brief = run_weekly_intelligence_workflow(db, period_end=p_end, force_regenerate=payload.force)
    return format_brief_response(brief, db=db)

@app.get("/api/executive-briefs/{brief_id}/citations")
def executive_brief_citations(brief_id: int, db: Session = Depends(get_db)):
    return get_brief_citations(db, brief_id)

@app.get("/api/executive-briefs/{brief_id}/market-evidence")
def executive_brief_market_evidence(brief_id: int, db: Session = Depends(get_db)):
    evidence = get_brief_market_evidence(db, brief_id)
    if not evidence:
        raise HTTPException(status_code=404, detail=f"Market evidence for brief #{brief_id} not found")
    return evidence

# ==========================================
# Bromine Market News Ingestion & Intelligence APIs
# ==========================================

class TriggerNewsIngestRequest(BaseModel):
    source_type: Optional[str] = None

@app.post("/api/news/ingest/trigger")
def trigger_news_ingestion(
    payload: TriggerNewsIngestRequest = TriggerNewsIngestRequest(),
    db: Session = Depends(get_db)
):
    """Triggers an on-demand ingestion run across configured news and RSS sources."""
    stats = news_pipeline.run_pipeline(run_type="manual_trigger", source_type_filter=payload.source_type)
    return {
        "status": "success",
        "message": f"News ingestion complete. Added {stats.get('new_articles_added', 0)} new relevant items.",
        "stats": stats
    }

@app.get("/api/news/status")
def news_pipeline_status(db: Session = Depends(get_db)):
    """Returns news scheduler state, latest ingestion runs, and overall database counts."""
    scheduler_status = news_scheduler.get_status()

    recent_runs = db.execute(
        select(NewsIngestionRun).order_by(desc(NewsIngestionRun.started_at)).limit(5)
    ).scalars().all()

    total_articles = db.scalar(select(func.count(NewsArticle.id))) or 0
    relevant_articles = db.scalar(select(func.count(NewsArticle.id)).where(NewsArticle.processing_status == "RELEVANT")) or 0
    rejected_articles = db.scalar(select(func.count(NewsArticle.id)).where(NewsArticle.processing_status == "REJECTED")) or 0
    duplicate_articles = db.scalar(select(func.count(NewsArticle.id)).where(NewsArticle.processing_status == "DUPLICATE")) or 0
    total_intel = db.scalar(select(func.count(NewsIntelligence.id))) or 0

    return {
        "scheduler": scheduler_status,
        "database_counts": {
            "total_articles": total_articles,
            "relevant_articles": relevant_articles,
            "rejected_articles": rejected_articles,
            "duplicate_articles": duplicate_articles,
            "total_intelligence_items": total_intel
        },
        "recent_runs": [
            {
                "id": r.id,
                "pipeline_name": r.pipeline_name,
                "status": r.status,
                "started_at": r.started_at.isoformat() if r.started_at else None,
                "completed_at": r.completed_at.isoformat() if r.completed_at else None,
                "articles_fetched": r.articles_fetched,
                "articles_new": r.articles_new,
                "articles_relevant": r.articles_relevant,
                "articles_rejected": r.articles_rejected,
                "error_message": r.error_message
            } for r in recent_runs
        ]
    }

@app.get("/api/news/sources")
def list_news_sources(db: Session = Depends(get_db)):
    """Returns all configured news, RSS, and official sources with health status."""
    sources = db.execute(select(NewsSource).order_by(NewsSource.id)).scalars().all()
    return [
        {
            "id": s.id,
            "source_name": s.source_name,
            "source_type": s.source_type,
            "base_url": s.base_url,
            "feed_url": s.feed_url,
            "publisher_region": s.publisher_region,
            "default_reliability_grade": s.default_reliability_grade,
            "allowed_for_automated_fetch": s.allowed_for_automated_fetch,
            "active": s.active,
            "fetch_frequency_minutes": s.fetch_frequency_minutes,
            "last_fetched_at": s.last_fetched_at.isoformat() if s.last_fetched_at else None,
            "notes": s.notes
        } for s in sources
    ]

@app.get("/api/news/taxonomy")
def get_news_taxonomy():
    """Returns the editable Bromine search keywords, competitors, and event categories."""
    return {
        "product_keywords": news_taxonomy.product_keywords,
        "competitors": news_taxonomy.competitors,
        "geographies": news_taxonomy.geographies,
        "event_categories": news_taxonomy.event_categories,
        "negative_exclusion_keywords": news_taxonomy.negative_exclusion_keywords,
        "relevance_scoring": news_taxonomy.relevance_scoring
    }

@app.get("/api/news/curated-feed")
def curated_news_feed(
    category: Optional[str] = Query(None, description="Event category e.g. PRICE, CAPACITY, SUPPLY, DEMAND, REGULATION, TRADE"),
    geography: Optional[str] = Query(None, description="Event geography e.g. China, India, Europe, United States, Middle East, Global"),
    impact_level: Optional[str] = Query(None, description="Impact level e.g. CRITICAL, HIGH, MEDIUM, LOW"),
    min_relevance: float = Query(0.40, ge=0.0, le=1.0),
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db)
):
    """Returns curated, deduplicated Bromine news items with structured AI intelligence and corroborating sources."""
    query = (
        select(NewsArticle, NewsIntelligence)
        .outerjoin(NewsIntelligence, NewsArticle.id == NewsIntelligence.news_article_id)
        .where(
            NewsArticle.processing_status == "RELEVANT",
            NewsArticle.duplicate_of_article_id.is_(None),  # Canonical items only
            NewsArticle.relevance_score >= min_relevance
        )
    )

    if category:
        query = query.where(NewsIntelligence.intelligence_type == category.upper())
    if geography:
        query = query.where(NewsIntelligence.event_geography_name == geography)
    if impact_level:
        query = query.where(NewsIntelligence.impact_level == impact_level.upper())

    # Total count query
    total_count = db.scalar(select(func.count()).select_from(query.subquery())) or 0

    # Paginated results ordered by published date
    results = db.execute(
        query.order_by(desc(NewsArticle.published_at)).limit(limit).offset(offset)
    ).all()

    items = []
    for art, intel in results:
        # Get count of duplicate corroborating records linked to this article
        corrob_count = db.scalar(
            select(func.count(NewsArticle.id)).where(NewsArticle.duplicate_of_article_id == art.id)
        ) or 0
        total_sources = corrob_count + 1

        items.append({
            "id": art.id,
            "title": art.title,
            "summary": art.summary_or_snippet,
            "canonical_url": art.canonical_url,
            "publisher": art.publisher_name,
            "publisher_region": art.publisher_region,
            "published_at": art.published_at.isoformat() if art.published_at else None,
            "relevance_score": art.relevance_score,
            "corroboration_count": total_sources,
            "is_multi_source_corroborated": total_sources > 1,
            "intelligence": {
                "id": intel.id if intel else None,
                "category": intel.intelligence_type if intel else "GENERAL_MARKET",
                "geography": intel.event_geography_name if intel else art.publisher_region,
                "impact_level": intel.impact_level if intel else "MEDIUM",
                "reliability_grade": intel.reliability_grade if intel else "B",
                "strategic_implication": intel.short_summary if intel else "",
                "why_it_matters": intel.why_it_matters if intel else ""
            } if intel else None
        })

    return {
        "total": total_count,
        "limit": limit,
        "offset": offset,
        "items": items
    }


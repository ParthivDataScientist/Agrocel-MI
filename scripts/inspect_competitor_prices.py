import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from backend.app.database import SessionLocal
from sqlalchemy import text

db = SessionLocal()

print("=== ALL METRICS IN competitor_extracted_metrics ===")
q = text("""
    SELECT DISTINCT c.name, cem.metric_name, cem.fiscal_period, cem.metric_value, cem.unit
    FROM competitor_extracted_metrics cem
    JOIN competitors c ON cem.competitor_id = c.id
    ORDER BY c.name, cem.fiscal_period DESC
    LIMIT 30
""")
for r in db.execute(q).fetchall():
    print(r)

print("\n=== ALL STRATEGIC FINDINGS ===")
q = text("""
    SELECT c.name, csf.category, csf.headline, csf.summary
    FROM competitor_strategic_findings csf
    JOIN competitors c ON csf.competitor_id = c.id
""")
for r in db.execute(q).fetchall():
    print(r)

print("\n=== DOMESTIC EXPORTER REALIZATIONS (LAST 6 MONTHS) ===")
q = text("""
    SELECT 
        indian_company, 
        ROUND(SUM(trade_value_usd) / NULLIF(SUM(quantity_mt), 0), 1) as avg_usd_mt,
        ROUND(AVG(unit_rate_inr), 1) as avg_inr_kg,
        ROUND(SUM(quantity_mt), 1) as total_mt,
        COUNT(*) as cnt
    FROM trade_records
    WHERE trade_direction = 'EXPORT' AND trade_date >= '2025-09-01'
    GROUP BY indian_company
    ORDER BY total_mt DESC
""")
for r in db.execute(q).fetchall():
    print(r)

print("\n=== OVERVIEW SECTION 7 COMPETITORS ===")
q = text("""
    SELECT title, content FROM executive_brief_sections WHERE section_type LIKE '%competitor%' OR title LIKE '%Competitor%' LIMIT 5
""")
for r in db.execute(q).fetchall():
    print(r)

db.close()

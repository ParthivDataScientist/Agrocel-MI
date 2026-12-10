import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from backend.app.database import SessionLocal
from sqlalchemy import text

db = SessionLocal()

print('=== TOP EXPORTERS (INDIAN COMPANIES) ===')
q = text("""
    SELECT indian_company, COUNT(*), ROUND(SUM(quantity_mt), 1) as total_mt, ROUND(AVG(average_price_usd_per_mt), 1) as avg_price_usd
    FROM trade_records
    WHERE trade_direction = 'EXPORT'
    GROUP BY indian_company
    ORDER BY total_mt DESC
    LIMIT 10
""")
for r in db.execute(q).fetchall():
    print(r)

print('\n=== TOP EXPORT DESTINATIONS ===')
q = text("""
    SELECT partner_country, COUNT(*), ROUND(SUM(quantity_mt), 1) as total_mt, ROUND(AVG(average_price_usd_per_mt), 1) as avg_price_usd
    FROM trade_records
    WHERE trade_direction = 'EXPORT'
    GROUP BY partner_country
    ORDER BY total_mt DESC
    LIMIT 10
""")
for r in db.execute(q).fetchall():
    print(r)

print('\n=== TOP IMPORT SUPPLIERS (PARTNER COUNTRIES) ===')
q = text("""
    SELECT partner_country, COUNT(*), ROUND(SUM(quantity_mt), 1) as total_mt, ROUND(AVG(average_price_usd_per_mt), 1) as avg_price_usd
    FROM trade_records
    WHERE trade_direction = 'IMPORT'
    GROUP BY partner_country
    ORDER BY total_mt DESC
    LIMIT 10
""")
for r in db.execute(q).fetchall():
    print(r)

print('\n=== TOP INDIAN IMPORT PORTS ===')
q = text("""
    SELECT indian_port, COUNT(*), ROUND(SUM(quantity_mt), 1) as total_mt, ROUND(AVG(average_price_usd_per_mt), 1) as avg_price_usd
    FROM trade_records
    WHERE trade_direction = 'IMPORT'
    GROUP BY indian_port
    ORDER BY total_mt DESC
    LIMIT 10
""")
for r in db.execute(q).fetchall():
    print(r)

print('\n=== RECENT MONTHLY TRADE (LAST 12 MONTHS OF TRADE DATA) ===')
q = text("""
    SELECT 
        DATE_FORMAT(trade_date, '%Y-%m') as ym,
        trade_direction,
        COUNT(*),
        ROUND(SUM(quantity_mt), 1) as total_mt,
        ROUND(SUM(trade_value_usd) / NULLIF(SUM(quantity_mt), 0), 1) as wtd_avg_price_usd
    FROM trade_records
    WHERE trade_date >= '2025-01-01'
    GROUP BY ym, trade_direction
    ORDER BY ym DESC, trade_direction
""")
for r in db.execute(q).fetchall():
    print(r)

print('\n=== RECENT SALES BY MONTH (AGROCEL INTERNAL) ===')
q = text("""
    SELECT 
        DATE_FORMAT(sales_date, '%Y-%m') as ym,
        COUNT(*),
        ROUND(SUM(quantity_mt), 1) as total_mt,
        ROUND(SUM(revenue_inr), 1) as rev_inr,
        ROUND(SUM(revenue_inr) / NULLIF(SUM(quantity_mt) * 1000, 0), 2) as wtd_realization_kg
    FROM sales_records
    WHERE sales_date >= '2025-01-01' AND sales_date <= '2026-08-31'
    GROUP BY ym
    ORDER BY ym DESC
""")
for r in db.execute(q).fetchall():
    print(r)

db.close()

print('\n=== FEB 2026 IMPORT ROWS ===')
q = text("""
    SELECT id, trade_date, partner_country, quantity_mt, trade_value_usd, average_price_usd_per_mt, trade_value_inr, unit_rate_inr, indian_port
    FROM trade_records
    WHERE trade_direction = 'IMPORT' AND trade_date >= '2026-02-01'
    ORDER BY quantity_mt DESC
""")
for r in db.execute(q).fetchall():
    print(r)

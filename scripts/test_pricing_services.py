import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from backend.app.database import SessionLocal
from sqlalchemy import text
from datetime import date

db = SessionLocal()

print("--- TESTING LANDSCAPE EXTRACTION ---")
# 1. China Spot
china_row = db.execute(text("""
    SELECT price_value, currency, unit, price_date, source_name 
    FROM market_prices 
    WHERE price_date <= '2026-08-31' 
    ORDER BY price_date DESC 
    LIMIT 1
""")).fetchone()
print("Latest China Spot:", china_row)

# 2. Indian Customs Imports
import_row = db.execute(text("""
    SELECT 
        DATE_FORMAT(trade_date, '%Y-%m') as ym,
        ROUND(SUM(trade_value_usd) / NULLIF(SUM(quantity_mt), 0), 1) as avg_cif_usd,
        ROUND(SUM(quantity_mt), 1) as total_mt,
        MAX(trade_date) as last_date
    FROM trade_records
    WHERE trade_direction = 'IMPORT' 
      AND average_price_usd_per_mt BETWEEN 500 AND 15000
      AND trade_date <= '2026-08-31'
    GROUP BY ym
    ORDER BY ym DESC
    LIMIT 1
""")).fetchone()
print("Latest Indian Import:", import_row)

# 3. Indian Customs Exports
export_row = db.execute(text("""
    SELECT 
        DATE_FORMAT(trade_date, '%Y-%m') as ym,
        ROUND(SUM(trade_value_usd) / NULLIF(SUM(quantity_mt), 0), 1) as avg_fob_usd,
        ROUND(SUM(quantity_mt), 1) as total_mt,
        MAX(trade_date) as last_date
    FROM trade_records
    WHERE trade_direction = 'EXPORT' 
      AND average_price_usd_per_mt BETWEEN 500 AND 15000
      AND trade_date <= '2026-08-31'
    GROUP BY ym
    ORDER BY ym DESC
    LIMIT 1
""")).fetchone()
print("Latest Indian Export:", export_row)

# 4. Agrocel Domestic Sales
sales_row = db.execute(text("""
    SELECT 
        DATE_FORMAT(sales_date, '%Y-%m') as ym,
        ROUND(SUM(revenue_inr) / NULLIF(SUM(quantity_mt) * 1000, 0), 2) as realization_inr_kg,
        ROUND(SUM(quantity_mt), 1) as total_mt,
        MAX(sales_date) as last_date
    FROM sales_records
    WHERE sales_date <= '2026-08-31'
    GROUP BY ym
    ORDER BY ym DESC
    LIMIT 1
""")).fetchone()
print("Latest Agrocel Sales (Aug 2026):", sales_row)

# 5. Peer Export Realization (Archean & Satyesh)
peer_row = db.execute(text("""
    SELECT 
        indian_company,
        DATE_FORMAT(trade_date, '%Y-%m') as ym,
        ROUND(SUM(trade_value_usd) / NULLIF(SUM(quantity_mt), 0), 1) as avg_fob_usd,
        ROUND(SUM(quantity_mt), 1) as total_mt
    FROM trade_records
    WHERE trade_direction = 'EXPORT'
      AND (indian_company LIKE '%ARCHEAN%' OR indian_company LIKE '%SATYESH%')
      AND average_price_usd_per_mt BETWEEN 500 AND 15000
      AND trade_date >= '2025-10-01'
    GROUP BY indian_company, ym
    ORDER BY ym DESC, total_mt DESC
    LIMIT 5
""")).fetchall()
print("Recent Peer Exports:")
for p in peer_row:
    print(" ", p)

# 6. Catalysts from intelligence_items
intel_rows = db.execute(text("""
    SELECT id, title, summary, event_date, intelligence_type, impact_level
    FROM intelligence_items
    WHERE event_date <= '2026-09-01'
    ORDER BY event_date DESC
    LIMIT 6
""")).fetchall()
print("Recent Intelligence Items:")
for it in intel_rows:
    print(" ", it)

db.close()

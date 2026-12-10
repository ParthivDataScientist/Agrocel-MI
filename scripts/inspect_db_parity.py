import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))

from app.database import engine
from sqlalchemy import text

with engine.connect() as con:
    print("Database URL:", engine.url)
    
    trade_sources = con.execute(text("SELECT source_file, min(trade_date), max(trade_date), count(*) FROM trade_records GROUP BY source_file")).fetchall()
    print("\n--- TRADE SOURCES ---")
    for r in trade_sources:
        print(r)
        
    sales_sources = con.execute(text("SELECT source_file, min(sales_date), max(sales_date), count(*) FROM sales_records GROUP BY source_file")).fetchall()
    print("\n--- SALES SOURCES ---")
    for r in sales_sources:
        print(r)
        
    price_sources = con.execute(text("SELECT source_name, min(price_date), max(price_date), count(*) FROM market_prices GROUP BY source_name")).fetchall()
    print("\n--- PRICE SOURCES ---")
    for r in price_sources:
        print(r)

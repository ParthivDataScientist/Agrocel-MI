import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))

from app.database import engine
from sqlalchemy import text

with engine.connect() as con:
    with con.begin():
        # 1. Purge synthetic trade records
        r1 = con.execute(text("DELETE FROM trade_records WHERE source_file = 'automated_customs_manifest_stream.xlsx'"))
        print(f"Purged {r1.rowcount} synthetic trade records.")
        
        # 2. Purge synthetic sales records
        r2 = con.execute(text("DELETE FROM sales_records WHERE source_file LIKE 'agrocel_sales_ledger_%'"))
        print(f"Purged {r2.rowcount} synthetic sales records.")
        
        # 3. Purge post-cutoff synthetic market prices
        r3 = con.execute(text("DELETE FROM market_prices WHERE source_name = 'SunSirs Commodity Spot Benchmark' AND price_date > '2026-08-31'"))
        print(f"Purged {r3.rowcount} post-cutoff synthetic price records.")

print("Purge completed successfully.")

import sqlite3
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))

from app.database import engine
from sqlalchemy import text

con_sqlite = sqlite3.connect("backend/market_intelligence.db")
cur_sqlite = con_sqlite.cursor()
cur_sqlite.execute("SELECT product_id, geography_id, price_date, price_value, currency, unit, source_name, source_url, source_document_id, confidence_grade, created_at FROM market_prices")
rows = cur_sqlite.fetchall()
con_sqlite.close()

with engine.connect() as con:
    with con.begin():
        con.execute(text("DELETE FROM market_prices"))
        for r in rows:
            con.execute(
                text("""
                    INSERT INTO market_prices (product_id, geography_id, price_date, price_value, currency, unit, source_name, source_url, source_document_id, confidence_grade, created_at)
                    VALUES (:product_id, :geography_id, :price_date, :price_value, :currency, :unit, :source_name, :source_url, :source_document_id, :confidence_grade, :created_at)
                """),
                {
                    "product_id": r[0],
                    "geography_id": r[1],
                    "price_date": r[2],
                    "price_value": r[3],
                    "currency": r[4],
                    "unit": r[5],
                    "source_name": r[6],
                    "source_url": r[7],
                    "source_document_id": r[8],
                    "confidence_grade": r[9],
                    "created_at": r[10]
                }
            )
print(f"Synced {len(rows)} verified market_prices records from SQLite to MySQL.")

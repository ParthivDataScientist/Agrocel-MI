import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from backend.app.database import SessionLocal
from backend.app.services.arbitrage_service import (
    calculate_landed_parity,
    get_arbitrage_cockpit_data,
    get_pricing_decision_outcome
)
from sqlalchemy import text
from datetime import date
import statistics

db = SessionLocal()

print("Verifying baseline and decision outcome...")
dec = get_pricing_decision_outcome(db)
assert dec["status"] == "success"
print("Decision outcome OK. Corridor:", dec["recommended_action"]["defensible_price_corridor"])

# Test Historical Context
q = text("""
    SELECT 
        DATE_FORMAT(price_date, '%Y-%m') as ym,
        ROUND(AVG(price_value), 1) as avg_usd,
        MIN(price_value) as min_usd,
        MAX(price_value) as max_usd,
        COUNT(*) as cnt
    FROM market_prices
    WHERE price_date <= '2026-08-31'
    GROUP BY ym
    ORDER BY ym ASC
""")
pts = db.execute(q).fetchall()
print(f"Historical points: {len(pts)}")
assert len(pts) >= 50

# Test Drivers
q_drivers = text("""
    SELECT id, title, summary, event_date, intelligence_type, impact_level
    FROM intelligence_items
    WHERE event_date <= '2026-08-31'
    ORDER BY event_date DESC
    LIMIT 10
""")
drivers = db.execute(q_drivers).fetchall()
print(f"Drivers found: {len(drivers)}")
assert len(drivers) > 0

db.close()
print("All verifications passed!")

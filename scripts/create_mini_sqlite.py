"""
Create a portable, sanitized mini SQLite database (`backend/market_intelligence_mini.db`)
for cross-machine usage and safe GitHub distribution.

- Copies all 23 tables from `backend/market_intelligence.db` (or active SQLAlchemy engine).
- Masks commercial confidentiality fields in `sales_records` per Rule 02:
  `customer_name`, `consignee_name`, `invoice_no`, `po_number`.
- Vacuums the resulting SQLite file to minimize size.
"""

import shutil
import sqlite3
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
SOURCE_DB = BASE_DIR / "backend" / "market_intelligence.db"
MINI_DB = BASE_DIR / "backend" / "market_intelligence_mini.db"


def create_mini_sqlite() -> None:
    if not SOURCE_DB.exists():
        raise FileNotFoundError(f"Source SQLite database not found at {SOURCE_DB}")

    if MINI_DB.exists():
        MINI_DB.unlink()

    shutil.copy2(SOURCE_DB, MINI_DB)

    con = sqlite3.connect(str(MINI_DB))
    try:
        cur = con.cursor()
        # Mask confidential commercial fields in sales_records per Rule 02
        cur.execute(
            """
            UPDATE sales_records
            SET
                customer_name = 'Customer [MASKED]',
                consignee_name = CASE
                    WHEN consignee_name IS NOT NULL AND consignee_name != '' THEN 'Consignee [MASKED]'
                    ELSE NULL
                END,
                invoice_no = CASE
                    WHEN invoice_no IS NOT NULL AND invoice_no != '' THEN 'INV-[MASKED]'
                    ELSE NULL
                END,
                po_number = CASE
                    WHEN po_number IS NOT NULL AND po_number != '' THEN 'PO-[MASKED]'
                    ELSE NULL
                END,
                is_confidential = 1
            """
        )
        masked_rows = cur.rowcount
        con.commit()
        cur.execute("VACUUM")
        con.commit()
    finally:
        con.close()

    size_mb = MINI_DB.stat().st_size / (1024 * 1024)
    print(f"Created {MINI_DB} ({size_mb:.2f} MB), masked {masked_rows} sales_records rows.")


if __name__ == "__main__":
    create_mini_sqlite()

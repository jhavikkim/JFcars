-- Apply only after the mirror-free release is running and a backup is verified.
-- Running both DROP statements in the same D1 batch keeps the cutover atomic.
CREATE TABLE IF NOT EXISTS marketplace_legacy_retirement_gate (
  ready INTEGER NOT NULL CHECK (ready = 1)
);
INSERT INTO marketplace_legacy_retirement_gate (ready)
SELECT CASE WHEN
  (SELECT COUNT(*) FROM data_migrations WHERE name IN (
    'marketplace_v1', 'accounts_v1', 'orders_v1',
    'sell_requests_v1', 'seller_listing_launch_v1'
  )) = 5
  AND EXISTS (SELECT 1 FROM marketplace_revision WHERE id = 1)
THEN 1 ELSE 0 END;
DROP TABLE marketplace_legacy_retirement_gate;
DROP TABLE IF EXISTS account_state;
DROP TABLE IF EXISTS marketplace_state;

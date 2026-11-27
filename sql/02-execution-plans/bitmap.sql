BEGIN;
CREATE INDEX bookings_status_diagnostic ON bookings(status);
SET LOCAL enable_seqscan = off;
SET LOCAL enable_indexscan = off;
EXPLAIN (ANALYZE, BUFFERS) SELECT total_amount FROM bookings WHERE status = 'cancelled';
ROLLBACK;

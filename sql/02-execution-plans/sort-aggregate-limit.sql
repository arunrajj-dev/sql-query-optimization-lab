EXPLAIN (ANALYZE, BUFFERS) SELECT status, count(*) AS bookings FROM bookings GROUP BY status ORDER BY bookings DESC LIMIT 2;

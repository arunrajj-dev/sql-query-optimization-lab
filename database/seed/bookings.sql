WITH draws AS (
    SELECT i, hashtextextended(i::text, $3::bigint) & 9223372036854775807 AS h,
           hashtextextended(i::text, $3::bigint # 8599) & 9223372036854775807 AS k
    FROM generate_series($1::integer, $2::integer) AS i
), assignments AS (
    SELECT i, 1 + k % $4::integer AS user_id,
           CASE WHEN h % 100 < 60 THEN 101 + k % 12 ELSE 1 + h / 100 % 250 END AS technician_id,
           k / 251 % 4 AS service_slot,
           TIMESTAMPTZ '2025-01-01 UTC' + (h / 25000 % 105120) * INTERVAL '10 minutes' AS slot,
           CASE WHEN h / 2628000000 % 100 < $5::integer THEN 'completed'
                WHEN h / 2628000000 % 100 < $5::integer + $6::integer THEN 'confirmed'
                ELSE 'cancelled' END AS status
    FROM draws
)
INSERT INTO bookings
SELECT a.i, a.user_id, a.technician_id, s.id, a.status, a.slot,
       a.slot + s.duration_minutes * INTERVAL '1 minute', s.price,
       a.slot - INTERVAL '3 days'
FROM assignments a
JOIN services s ON s.id = 1 + ((a.technician_id - 1) / 5) * 4 + a.service_slot

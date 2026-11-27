INSERT INTO users
SELECT i, 'Customer ' || i, 'customer' || i || '@example.com',
       CASE WHEN i % 11 = 0 THEN 'inactive' ELSE 'active' END,
       TIMESTAMPTZ '2024-03-01 UTC' + (i % 270) * INTERVAL '1 day'
FROM generate_series(1, $1::integer) AS i

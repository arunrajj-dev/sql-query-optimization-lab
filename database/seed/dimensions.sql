INSERT INTO service_providers
SELECT i, 'Auto Workshop ' || i,
       (ARRAY['Pune', 'Bengaluru', 'Chennai', 'Hyderabad', 'Mumbai'])[1 + i % 5],
       CASE WHEN i % 20 = 0 THEN 'inactive' ELSE 'active' END,
       TIMESTAMPTZ '2024-01-01 UTC'
FROM generate_series(1, 50) AS i;

INSERT INTO technicians
SELECT i, 1 + (i - 1) / 5, 'Technician ' || i,
       CASE WHEN i % 23 = 0 THEN 'inactive' ELSE 'active' END,
       TIMESTAMPTZ '2024-02-01 UTC'
FROM generate_series(1, 250) AS i;

INSERT INTO services
SELECT i, 1 + (i - 1) / 4,
       (ARRAY['Oil change', 'Brake inspection', 'Wheel alignment', 'Diagnostics'])[1 + (i - 1) % 4],
       (ARRAY[1800, 950, 1400, 2100])[1 + (i - 1) % 4],
       (ARRAY[45, 30, 60, 90])[1 + (i - 1) % 4],
       TIMESTAMPTZ '2024-02-01 UTC'
FROM generate_series(1, 200) AS i;

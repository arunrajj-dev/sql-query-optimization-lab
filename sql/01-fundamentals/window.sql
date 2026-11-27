SELECT id, provider_id, row_number() OVER (PARTITION BY provider_id ORDER BY id) AS position FROM services ORDER BY id LIMIT 5;

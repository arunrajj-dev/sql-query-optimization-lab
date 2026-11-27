WITH totals AS (SELECT provider_id, count(*) AS total FROM services GROUP BY provider_id) SELECT provider_id, total FROM totals ORDER BY provider_id LIMIT 5;

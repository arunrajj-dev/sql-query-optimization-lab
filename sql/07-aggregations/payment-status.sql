SELECT status, count(*) AS total, sum(amount) AS amount, avg(amount) AS average FROM payments GROUP BY status ORDER BY status;

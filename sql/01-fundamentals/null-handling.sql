SELECT count(*) FILTER (WHERE paid_at IS NULL) AS unpaid, count(paid_at) AS paid FROM payments;

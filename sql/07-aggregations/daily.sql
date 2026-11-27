SELECT date_trunc('day', start_time) AS day, count(*) AS total, count(*) FILTER (WHERE status = 'cancelled') AS cancelled FROM bookings GROUP BY day ORDER BY day;

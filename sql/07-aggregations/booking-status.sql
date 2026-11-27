SELECT status, count(*) AS total FROM bookings GROUP BY status ORDER BY status;

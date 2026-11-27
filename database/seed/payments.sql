INSERT INTO payments
SELECT id, id, total_amount,
       CASE WHEN status = 'completed' THEN 'paid'
            WHEN status = 'cancelled' THEN 'failed' ELSE 'pending' END,
       CASE WHEN status = 'completed' THEN end_time END, created_at
FROM bookings
WHERE id BETWEEN $1 AND $2 AND (status = 'completed' OR id % 3 = 0)

INSERT INTO bookings
SELECT -id, user_id, technician_id, service_id, status, start_time, end_time, total_amount, created_at
FROM bookings WHERE id BETWEEN 1 AND 100 RETURNING id

UPDATE bookings SET status = CASE WHEN status = 'cancelled' THEN 'confirmed' ELSE 'cancelled' END
WHERE id BETWEEN 1 AND 100 RETURNING id

SELECT u.id FROM users u LEFT JOIN bookings b ON b.user_id = u.id WHERE b.id IS NULL ORDER BY u.id LIMIT 5;

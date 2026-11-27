SELECT u.id FROM users u WHERE NOT EXISTS (SELECT 1 FROM bookings b WHERE b.user_id = u.id) ORDER BY u.id;

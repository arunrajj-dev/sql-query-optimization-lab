SELECT b.id, b.user_id, u.full_name FROM bookings b JOIN users u ON u.id = b.user_id ORDER BY b.id LIMIT $1;

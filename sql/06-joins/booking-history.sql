SELECT b.id, u.full_name, b.start_time FROM bookings b JOIN users u ON u.id = b.user_id WHERE u.id = 12 ORDER BY b.start_time DESC, b.id DESC;

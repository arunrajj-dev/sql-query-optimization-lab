SELECT id, start_time::text AS cursor_time FROM bookings ORDER BY start_time DESC, id DESC LIMIT $1 OFFSET $2;

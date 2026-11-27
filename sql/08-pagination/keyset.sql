SELECT id, start_time::text AS cursor_time FROM bookings WHERE (start_time, id) < ($1::timestamptz, $2::integer) ORDER BY start_time DESC, id DESC LIMIT $3;

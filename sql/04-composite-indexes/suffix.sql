SELECT id, start_time FROM bookings WHERE start_time >= TIMESTAMPTZ '2026-12-31 UTC' ORDER BY start_time, id;

SELECT id, technician_id, start_time FROM bookings WHERE technician_id = 101 AND start_time >= TIMESTAMPTZ '2026-01-01 UTC' ORDER BY start_time, id LIMIT 20;

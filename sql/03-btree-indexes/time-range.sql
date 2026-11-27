SELECT id, start_time FROM bookings WHERE start_time >= TIMESTAMPTZ '2026-06-01 UTC' AND start_time < TIMESTAMPTZ '2026-06-02 UTC' ORDER BY start_time, id;

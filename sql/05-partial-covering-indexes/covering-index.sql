CREATE INDEX bookings_confirmed_cover_idx ON bookings(technician_id, start_time, id) INCLUDE (total_amount) WHERE status = 'confirmed';

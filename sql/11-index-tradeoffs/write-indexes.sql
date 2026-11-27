CREATE INDEX bookings_write_status_idx ON bookings(status);
CREATE INDEX bookings_write_cursor_idx ON bookings(start_time DESC, id DESC);
CREATE INDEX bookings_write_tech_idx ON bookings(technician_id, start_time);

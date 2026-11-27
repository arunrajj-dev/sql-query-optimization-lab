CREATE INDEX bookings_user_history_idx ON bookings(user_id, start_time DESC, id DESC);
CREATE INDEX payments_booking_idx ON payments(booking_id);

CREATE INDEX payments_paid_date_idx ON payments(paid_at) INCLUDE (booking_id, amount) WHERE status = 'paid';

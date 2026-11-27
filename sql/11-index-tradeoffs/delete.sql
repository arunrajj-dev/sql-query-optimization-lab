WITH removed_payments AS (
    DELETE FROM payments WHERE booking_id BETWEEN 1 AND 100 RETURNING id
)
SELECT count(*) FROM removed_payments

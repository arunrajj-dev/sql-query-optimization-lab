SELECT b.id AS booking_id, p.id AS payment_id, p.status FROM bookings b LEFT JOIN payments p ON p.booking_id = b.id WHERE b.id BETWEEN 100 AND 125 ORDER BY b.id, p.id;

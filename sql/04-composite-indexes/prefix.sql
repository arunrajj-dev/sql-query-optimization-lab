SELECT technician_id, count(*) FROM bookings WHERE technician_id BETWEEN 100 AND 110 GROUP BY technician_id ORDER BY technician_id;

SELECT b.id, t.full_name, s.name FROM bookings b JOIN technicians t ON t.id = b.technician_id JOIN services s ON s.id = b.service_id WHERE t.id = 101 ORDER BY b.id;

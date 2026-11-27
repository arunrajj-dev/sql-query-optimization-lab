SELECT t.id, p.business_name FROM technicians t JOIN service_providers p ON p.id = t.provider_id ORDER BY t.id LIMIT 5;

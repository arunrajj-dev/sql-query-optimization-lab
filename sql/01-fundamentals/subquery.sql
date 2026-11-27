SELECT id FROM services WHERE price > (SELECT avg(price) FROM services) ORDER BY id LIMIT 5;

SELECT city, count(*) AS total FROM service_providers GROUP BY city HAVING count(*) >= 10 ORDER BY city;

SELECT id, full_name FROM users WHERE id = ANY($1::integer[]);

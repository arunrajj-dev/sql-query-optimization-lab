CREATE TABLE IF NOT EXISTS users (
    id integer PRIMARY KEY,
    full_name text NOT NULL,
    email text NOT NULL UNIQUE,
    status text NOT NULL CHECK (status IN ('active', 'inactive')),
    created_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS service_providers (
    id integer PRIMARY KEY,
    business_name text NOT NULL,
    city text NOT NULL,
    status text NOT NULL CHECK (status IN ('active', 'inactive')),
    created_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS technicians (
    id integer PRIMARY KEY,
    provider_id integer NOT NULL REFERENCES service_providers,
    full_name text NOT NULL,
    status text NOT NULL CHECK (status IN ('active', 'inactive')),
    created_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS services (
    id integer PRIMARY KEY,
    provider_id integer NOT NULL REFERENCES service_providers,
    name text NOT NULL,
    price numeric(10,2) NOT NULL CHECK (price > 0),
    duration_minutes integer NOT NULL CHECK (duration_minutes > 0),
    created_at timestamptz NOT NULL,
    UNIQUE (provider_id, name)
);

CREATE TABLE IF NOT EXISTS bookings (
    id integer PRIMARY KEY,
    user_id integer NOT NULL REFERENCES users,
    technician_id integer NOT NULL REFERENCES technicians,
    service_id integer NOT NULL REFERENCES services,
    status text NOT NULL CHECK (status IN ('confirmed', 'completed', 'cancelled')),
    start_time timestamptz NOT NULL,
    end_time timestamptz NOT NULL CHECK (end_time > start_time),
    total_amount numeric(10,2) NOT NULL CHECK (total_amount > 0),
    created_at timestamptz NOT NULL CHECK (created_at <= start_time)
);

CREATE TABLE IF NOT EXISTS payments (
    id integer PRIMARY KEY,
    booking_id integer NOT NULL REFERENCES bookings,
    amount numeric(10,2) NOT NULL CHECK (amount > 0),
    status text NOT NULL CHECK (status IN ('paid', 'failed', 'pending')),
    paid_at timestamptz,
    created_at timestamptz NOT NULL,
    CHECK ((status = 'paid') = (paid_at IS NOT NULL)),
    CHECK (paid_at >= created_at)
);

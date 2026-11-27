# SQL Query Optimization Lab

Investigate how PostgreSQL executes queries for a synthetic automotive service booking platform. The lab starts with only primary-key and uniqueness indexes, then measures how individual indexes and query rewrites affect plans, latency, and write cost. Each experiment runs through raw SQL and a small TypeScript CLI.

## Start the lab

Use Docker with Compose, Node.js 24.13.0, and npm. PostgreSQL runs on the pinned 19.0 image.

```sh
npm ci
cp .env.example .env
docker compose up -d --wait
npm run db:migrate
npm run db:seed -- small
npm test
```

On PowerShell, use `Copy-Item .env.example .env`. Set `LAB_PASSWORD` in `.env` before the first Compose start. The port defaults to `55432` on loopback. Compose initializes two marked databases, `optimization_lab` and `optimization_lab_test`. The CLI uses only those fixed database names, the local endpoint, and an instance marker. The test suite recreates its own fixture and runs independently of the lab dataset.

`npm run db:seed -- medium` loads 100,000 bookings, `large` loads 1,000,000, and an integer argument sets a custom booking count. `LAB_SEED`, `LAB_COMPLETED`, and `LAB_CONFIRMED` configure the seed and booking-status percentages. The remainder is cancelled. Seeding replaces the entire lab schema atomically and refreshes statistics. Start with 10,000 bookings. A million generates substantial table data, WAL, and temporary index usage. `npm run db:reset` rebuilds an empty schema and removes optional indexes.

## Data model

```mermaid
erDiagram
    USERS ||--o{ BOOKINGS : makes
    SERVICE_PROVIDERS ||--o{ TECHNICIANS : employs
    SERVICE_PROVIDERS ||--o{ SERVICES : offers
    TECHNICIANS ||--o{ BOOKINGS : handles
    SERVICES ||--o{ BOOKINGS : defines
    BOOKINGS ||--o{ PAYMENTS : receives
```

Bookings preserve the price charged at booking time. Payments record each attempt and may be absent. See [architecture](docs/architecture.md) for keys, types, and invariants.

## Run the exercises

```sh
npm run exercise -- list
npm run exercise -- 01-fundamentals/window
npm run exercise -- 02-execution-plans/actual-email
npm run exercise -- 02-execution-plans/join-algorithms
npm run exercise -- 10-planner-statistics/skew
npm run exercise -- 08-pagination/offset 20 9000
npm run benchmark -- list
npm run benchmark -- all 15 3
npm run typecheck
npm run lint
npm run format:check
```

The plan examples print estimates, actual row counts, loops, costs and buffer activity. `EXPLAIN (ANALYZE, BUFFERS)` executes the statement. The benchmark runner captures JSON plans and uses rollbacks for its writes and index changes. Standalone index exercises install the named index. Reseed before running benchmarks if you installed optional indexes.

See the [module guide](docs/modules.md), [planner guide](docs/query-planner-guide.md), [indexing guide](docs/indexing-guide.md), and [benchmark methodology](docs/benchmarking-methodology.md).

## Case studies and measured results

- [User email lookup](case-studies/user-email-lookup.md)
- [Technician booking lookup](case-studies/technician-bookings.md)
- [Provider revenue dashboard](case-studies/revenue-dashboard.md)
- [Deep pagination](case-studies/pagination-performance.md)
- [N+1 booking details](case-studies/n-plus-one.md)

See [measured results and plans](benchmarks/evidence/README.md) for the captured runs. Local timings depend on cache state, hardware, dataset size, distribution, and runtime settings. Tests assert correctness and equivalence. They do not use speed thresholds.

Use the [interview questions](docs/interview-questions.md) and [revision guide](docs/revision-cheatsheet.md) to practice explaining query plans, index write costs, cardinality estimates, and the application-level effect of database round trips.

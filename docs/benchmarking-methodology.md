# Benchmarking methodology

```mermaid
flowchart LR
    Seed[Seed and analyze] --> Guard[Validate lab and baseline]
    Guard --> Setup[Prepare variant]
    Setup --> Verify[Compare result rows]
    Verify --> Samples[Warm up and collect samples]
    Samples --> Plans[Collect JSON execution plans]
    Plans --> Undo[Roll back variant]
    Undo --> Export[Export JSON and CSV]
```

Run `npm run benchmark -- all 15 3` for 15 observations per variant after three explicit warm-ups. The first application-visible sample is saved separately. Data and preflight VACUUM may already have primed storage and shared buffers. This is a warm-oriented protocol. A cold-cache experiment requires a separately controlled host and database restart with documented cache state. A shared-read block count alone cannot establish a physical read.

Each single-statement variant separately samples `EXPLAIN (ANALYZE, BUFFERS, TIMING OFF, FORMAT JSON)`. Client timings measure the raw Node query round trip and decoding, with multiple statements for N+1 and payment cleanup in the DELETE test. Plan timing measures planning and executor time for the explained SQL. In DELETE, the server execution metric excludes payment cleanup. N+1 has representative component plans and a client elapsed distribution for the workflow. Each report records PostgreSQL version, index definitions and bytes, row counts, CPU, client memory, relevant PostgreSQL settings, and sample counts. Median averages the two middle values for even counts. p95 uses nearest rank. Fifteen observations give a coarse tail estimate.

Benchmarks acquire the same advisory lock as migration, seed, and exercises. They require the base index inventory and create optional indexes in rolled-back transactions. Writes target the same first 100 rows or insert 100 copies with distinct IDs. Each write uses a rolled-back savepoint. DELETE removes dependent payments inside that savepoint before deleting the bookings. Rollback time and commit durability are outside the measured interval. Physical state and WAL may still change during measurements even though rows roll back. Baseline and alternative runs are sequential. Index builds can warm the table and repeated writes can leave dead tuples within the transaction. For a controlled comparison, alternate run order across fresh instances and report multiple runs.

Pagination measures page retrieval given a known cursor. Cursor acquisition is outside the timed region. The same page is compared at approximately 90% depth using all variants. Reports compare full returned rows before reporting timings. All times are local observations tied to the exported configuration.

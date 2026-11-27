# E. N+1 booking details

**Problem.** The client loads a booking page, then waits for a separate customer lookup for each booking. Server-side index use does little to reduce the sequential round trips.

**Run.** `npm run benchmark -- n-plus-one 15 3`. All strategies hydrate the same first 100 of 10,000 bookings with customer names. The baseline runs the [page query](../sql/09-n-plus-one/bookings.sql) and [one user lookup per booking](../sql/09-n-plus-one/user.sql). Alternatives are a [JOIN](../sql/09-n-plus-one/join.sql) and a [batch lookup](../sql/09-n-plus-one/batch.sql) over distinct IDs.

| Strategy | Representative plan                                     | Statements | Client median / p95 (ms) |
| -------- | ------------------------------------------------------- | ---------: | -----------------------: |
| Naive    | Booking primary-key scan, then user primary-key probes  |        101 |        166.917 / 252.102 |
| JOIN     | Limit → Nested Loop, Memoize on user lookup             |          1 |            2.974 / 3.674 |
| Batch    | Booking primary-key scan, then user index scan with ANY |          2 |            5.118 / 5.940 |

Case results include representative component plans. Client time measures sequential statements, row decoding and result assembly. A join is effective for this many-to-one relation. Joining several one-to-many collections can multiply rows and repeat parent payload. A bounded batch keeps parent-row count stable but requires a client-side map and a snapshot strategy if reads must agree under concurrent writes.

**Interview explanation.** Measure database calls and client time together. Preserve result order and semantics when batching. Evaluate join fan-out and use a single statement if statement-level snapshot consistency matters.

[Full benchmark data and component plans](../benchmarks/evidence/all-10000.json).

# B. Technician booking lookup

**Problem.** A schedule query filters on technician and start time, orders by time and ID, and returns 20 rows. The initial scan reads all 10,000 bookings and sorts matching rows even though the caller needs one page.

**Run.** `npm run benchmark -- technician 15 3` compares the exact same [schedule query](../sql/04-composite-indexes/technician-range.sql) using [separate keys](../sql/04-composite-indexes/separate-keys.sql), [two keys](../sql/04-composite-indexes/two-keys.sql), and [three keys](../sql/04-composite-indexes/three-keys.sql). Technician 101 is part of the seed's deliberately active group.

| Variant    | Key operations under Limit                    | Client median / p95 (ms) | Executor median (ms) |
| ---------- | --------------------------------------------- | -----------------------: | -------------------: |
| Baseline   | Sort → Seq Scan                               |            2.208 / 2.944 |                0.558 |
| Separate   | Incremental Sort → start-time Index Scan      |            1.647 / 1.747 |                0.180 |
| Two keys   | Incremental Sort → technician/time Index Scan |            1.403 / 1.523 |                0.056 |
| Three keys | technician/time/ID Index Only Scan            |            2.222 / 2.864 |                0.044 |

The two-key index narrows search to one technician and preserves time order. The third key removes the residual sort and extends coverage, but the lower executor median did not translate into lower client latency in this run. A separate [confirmed-only variant](../sql/05-partial-covering-indexes/covering-index.sql) includes amount under a matching status predicate. It moved from sequential scan and sort to index-only access, with client medians of 2.246 and 2.072 ms.

**Interview explanation.** Start with the equality predicate, then the range key and the unique tie-breaker. Compare the plan, index cost and client timing. Use the partial index only if the confirmed-only query is an important access path.

[Full benchmark data and plans](../benchmarks/evidence/all-10000.json).

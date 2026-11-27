# C. Provider revenue dashboard

**Problem.** Revenue for January 2026 traverses payment attempts, bookings and technicians. The baseline filters a sequential payment scan before joining and aggregating. January paid attempts are a selective subset of 7,890 payments across 10,000 bookings.

**Run.** `npm run benchmark -- revenue 15 3`. Compare the [baseline](../sql/06-joins/provider-revenue.sql), a [date index on paid attempts](../sql/06-joins/revenue-index.sql), and [preaggregation by booking and month](../sql/06-joins/provider-revenue-preaggregate.sql). All three return the same 49 provider/month rows and exact decimal sums.

| Variant                | Access and join plan                                 | Client median / p95 (ms) | Executor median (ms) |
| ---------------------- | ---------------------------------------------------- | -----------------------: | -------------------: |
| Baseline               | Payment Seq Scan, Hash Joins, Sort, Aggregate        |            2.997 / 3.740 |                1.324 |
| Paid-date index        | Payment Index Only Scan, Hash Joins, Sort, Aggregate |            2.676 / 2.858 |                0.940 |
| Indexed, preaggregated | Index Only Scan plus early Aggregate and Hash Joins  |            3.791 / 4.569 |                1.689 |

The index pruned payment input. Other joins retained their baseline algorithms. Preaggregation retained semantics but added work with little opportunity to collapse rows in the synthetic dataset, which generates at most one payment per booking. It could behave differently with many attempts or a wider time range. The paid-only index also adds write cost when a payment becomes paid.

**Interview explanation.** Define the grain first, preserve the date window and exact sums, then use actual row counts to judge whether pruning or early grouping helps.

[Full benchmark data and plans](../benchmarks/evidence/all-10000.json).

# A. User lookup by email

**Problem.** A case-insensitive lookup scans the customer table as it grows. Standard equality already has the essential unique B-tree. Applying `lower(email)` changes the search expression.

**Run.** `npm run benchmark -- email 15 3`. The baseline and indexed variants use the same [lowercased lookup](../sql/05-partial-covering-indexes/email.sql) on the small dataset with 2,200 customers and 10,000 bookings. Both return one row. The optimized variant adds a [B-tree on lower(email)](../sql/05-partial-covering-indexes/expression-index.sql). See the separate [exact-equality plan](../sql/02-execution-plans/actual-email.sql).

| Variant          | Plan                                                | Client median / p95 (ms) | Executor median (ms) |
| ---------------- | --------------------------------------------------- | -----------------------: | -------------------: |
| Baseline         | Seq Scan, 25 shared hits                            |            1.653 / 2.011 |                0.265 |
| Expression index | Bitmap Heap Scan → Bitmap Index Scan, 3 shared hits |            1.321 / 1.970 |                0.032 |

The scan applied the expression to the table. The index stored the expression and narrowed heap access. It added 122,880 bytes in this run. It does not enforce case-folded uniqueness. A data model requiring that invariant would need a unique expression index or canonicalization, with existing duplicates handled before migration.

**Interview explanation.** Identify exact equality and case-folded equality as separate access patterns. Keep the identity constraint, then decide whether the case-folded path is common enough to maintain a matching index.

[Full benchmark data and plans](../benchmarks/evidence/all-10000.json).

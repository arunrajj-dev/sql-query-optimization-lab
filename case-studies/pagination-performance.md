# D. Deep pagination

**Problem.** A page near the end of a descending booking timeline must skip a large prefix. Timestamps alone can repeat.

**Run.** `npm run benchmark -- pagination 15 3`. In the 10,000-booking fixture the two [offset requests](../sql/08-pagination/offset.sql) skip 9,000 rows. The [keyset request](../sql/08-pagination/keyset.sql) seeks after row 9,000 using the [time/ID index](../sql/08-pagination/index.sql). All three return exactly the same 20 rows. Cursor acquisition is outside the measured request.

| Variant         | Plan below Limit                | Client median / p95 (ms) | Executor median (ms) |
| --------------- | ------------------------------- | -----------------------: | -------------------: |
| Baseline offset | Sort → Seq Scan                 |            5.488 / 6.102 |                3.941 |
| Indexed offset  | Index Only Scan, 37 shared hits |            3.781 / 4.808 |                1.967 |
| Indexed keyset  | Index Only Scan, 3 shared hits  |            1.679 / 2.281 |                0.043 |

```mermaid
flowchart LR
    O[Offset request] --> Walk[Walk or sort skipped prefix]
    Walk --> A[Return next 20]
    K[Cursor request] --> Seek[Seek at timestamp and ID]
    Seek --> B[Return next 20]
```

OFFSET supports direct page-number navigation. Keyset works well with forward/back controls. For a previous page, invert both comparison and sort, take a page, then return it in display order. Keep timestamp precision when encoding cursor values. Inserts, deletes, and sort-key updates between requests can affect pagination. A snapshot or explicit feed contract is needed for repeatable browsing across changes.

**Interview explanation.** Show what the child scan actually consumed. The same index can serve both queries, but only the cursor tells PostgreSQL where to start.

[Full benchmark data and plans](../benchmarks/evidence/all-10000.json).

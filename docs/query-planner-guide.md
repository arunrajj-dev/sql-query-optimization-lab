# Reading PostgreSQL plans

Use plain `EXPLAIN` for estimates and `EXPLAIN (ANALYZE, BUFFERS)` for runtime observations. The latter executes the statement. Limit mutating diagnostics to a disposable database with rollback when appropriate. Plans display startup and total costs in planner units. Estimated rows are the rows emitted per plan invocation. Actual rows and node times are per-loop averages where timing is enabled. Multiply rows by loops to estimate total output. Parent timings and buffers include descendants, so adding all node counters double-counts work. Planning Time covers plan creation. Execution Time covers executor work and can differ from a client round trip.

| Node                     | What to inspect                                                                                         |
| ------------------------ | ------------------------------------------------------------------------------------------------------- |
| Sequential Scan          | Read volume, filter selectivity, rows removed. A broad filter can benefit from scanning the table once. |
| Index Scan               | Index condition versus residual filter, heap access, output ordering.                                   |
| Index Only Scan          | Heap Fetches and visibility. The executor skips heap visits when the relevant pages are all-visible.    |
| Bitmap Index / Heap Scan | Index produces locations. Heap scan visits pages in block order and may recheck lossy pages.            |
| Sort                     | Sort key, memory, and spill to disk. An ordered index or incremental sort can change this work.         |
| Aggregate                | Group count, hash batches, spill and memory.                                                            |
| Nested Loop              | Inner loops and cost per lookup. Frequently good for a small outer input and indexed inner lookup.      |
| Hash Join                | Build-side size, batches, and spill. Often useful for substantial equijoins.                            |
| Merge Join               | Ordered inputs, sort cost, and the benefit of reusing sorted streams.                                   |
| Limit                    | How much of the child plan is actually consumed.                                                        |
| Gather / Gather Merge    | Planned and launched workers. The leader may participate.                                               |

Shared hits indicate PostgreSQL found blocks in shared buffers. Shared reads mean loading into shared buffers, potentially via the OS page cache. Compare estimated and actual rows at the earliest large divergence. Common causes are stale stats, skew, or correlated predicates. `ANALYZE` samples distributions, most-common values, histograms, and distinct counts. Extended statistics can model some column dependencies. Use session-local planner controls to study alternatives. Planner settings in the demonstrations have no intended permanent tuning effect.

See the [PostgreSQL EXPLAIN documentation](https://www.postgresql.org/docs/19/using-explain.html).

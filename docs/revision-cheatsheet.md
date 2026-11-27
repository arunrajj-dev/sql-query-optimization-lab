# Revision guide

1. Start from a concrete query, its real parameters and expected rows. Capture a baseline plan and timing on a representative dataset.
2. Compare estimates with actuals and account for loops. A wrong estimate can alter scan choice, join order, or hash size.
3. Keep equality keys, range and ordering keys, and tie-breakers in mind when designing composite indexes. Test with both selective and broad predicates.
4. Examine execution plans after an index change. Check heap fetches, buffers and sort work in addition to timing.
5. Verify baseline and optimized rows, including NULLs, ties and aggregation grain.
6. For paging, use a unique ordering and retain cursor precision. For N+1, measure round trips as well as SQL time.
7. Measure storage, WAL-related work and write cost alongside read latency. Scope conclusions to the workload and environment.

Hands-on route: run the [fundamentals](modules.md#01-sql-fundamentals), compare [execution plans](modules.md#02-execution-plans), then explain the evidence from [all five cases](../README.md#case-studies-and-measured-results).

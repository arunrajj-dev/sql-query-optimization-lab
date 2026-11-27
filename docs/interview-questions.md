# PostgreSQL interview questions

Use the SQL snippets in the disposable lab. Run `npm run db:seed -- small` to restore the baseline after trying index examples.

## 1. What is a database index?

**30-second answer.** An index is a searchable structure of keys and row references that can reduce the pages a query visits.

**Technical explanation.** PostgreSQL maintains indexes as rows change. The planner weighs index traversal, candidate rows, and heap access against a table scan. An index can also supply order, and a unique index can enforce an invariant.

```sql
CREATE INDEX ON bookings (user_id);
```

**Use case.** Find one customer's booking history.

**Trade-offs.** Extra writes and storage buy faster selective reads.

**Common misconception.** Creating an index does not force the planner to use it.

**Follow-up.** What changes if almost every row matches?

## 2. How does a B-tree index work?

**30-second answer.** An ordered tree descends through internal pages to a leaf and can walk adjacent leaf entries for a range.

**Technical explanation.** Internal separator keys direct traversal. Equality probes seek to a key, and range scans continue in leaf order until a bound. Postgres may follow entries to the heap for row visibility or values.

```sql
CREATE INDEX ON bookings (start_time);
```

**Use case.** Find all bookings in one day.

**Trade-offs.** Page splits, write amplification and cache pressure grow with workload.

**Common misconception.** A range scan can still visit many leaf and heap pages.

**Follow-up.** How can an index also satisfy ORDER BY?

## 3. Why can a SQL query become slow?

**30-second answer.** Identify which plan node does more work and why demand, data or the plan changed.

**Technical explanation.** Separate database execution, client latency and lock waits. Compare estimated and actual rows, buffers, result sizes, sort spills and loop counts. Increasing data volume can make a once-cheap scan or nested loop expensive.

```sql
EXPLAIN (ANALYZE, BUFFERS) SELECT count(*) FROM bookings WHERE status = 'completed';
```

**Use case.** A reporting query grows slower as bookings accumulate.

**Trade-offs.** Instrumentation adds overhead and timing varies with cache state.

**Common misconception.** A new index is only one possible response.

**Follow-up.** How would you identify a blocking transaction?

## 4. What is a sequential scan?

**30-second answer.** A sequential scan visits heap pages and applies the filter to candidate tuples.

**Technical explanation.** For a query matching much of a table, scanning can be cheaper than fetching many rows through an index. PostgreSQL can divide eligible scans between workers. Look at the filter, matching counts and shared buffers.

```sql
EXPLAIN SELECT id FROM bookings WHERE status = 'completed';
```

**Use case.** Count completed bookings across the full dataset.

**Trade-offs.** Broad page coverage can be efficient but wasteful for a handful of matches.

**Common misconception.** A sequential scan is often a good plan.

**Follow-up.** How do workers change the plan?

## 5. What is an index scan?

**30-second answer.** An index scan navigates the index, then fetches table rows as needed.

**Technical explanation.** Distinguish the Index Cond, which finds candidates, from a Filter, which can reject already fetched tuples. A B-tree scan can also emit rows in key order and stop early for a LIMIT.

```sql
EXPLAIN SELECT full_name FROM users WHERE id = 10;
```

**Use case.** Retrieve one customer's name by primary key.

**Trade-offs.** Scattered heap fetches can dominate when many rows match.

**Common misconception.** An index scan can still apply a residual filter.

**Follow-up.** Which conditions appear in Index Cond?

## 6. What is an index-only scan?

**30-second answer.** The index supplies the values and the visibility map determines whether the heap can be skipped.

**Technical explanation.** PostgreSQL still needs to check whether tuples are visible. If the referenced page is marked all-visible, it can avoid heap access. Otherwise, Heap Fetches show that the visibility check visited the heap.

```sql
EXPLAIN (ANALYZE, BUFFERS) SELECT id FROM users WHERE id = 10;
```

**Use case.** Read a narrow key from a mostly static table.

**Trade-offs.** Frequent writes clear visibility bits and wider indexes take more space.

**Common misconception.** An Index Only Scan node can have nonzero heap fetches.

**Follow-up.** How does VACUUM help?

## 7. What is a composite index?

**30-second answer.** It indexes more than one key in a defined order.

**Technical explanation.** The combined ordering lets PostgreSQL seek by leading equality keys and walk a following range. Further keys can provide stable sorting or extra filtering within the scanned region.

```sql
CREATE INDEX ON bookings (technician_id, start_time, id);
```

**Use case.** Load a technician's next 20 appointments.

**Trade-offs.** A wider key costs space and may serve fewer unrelated filters.

**Common misconception.** An index on two columns has different ordering from two single-column indexes.

**Follow-up.** Which columns would you choose for a technician cursor?

## 8. How does column order affect composite indexes?

**30-second answer.** Key order controls which predicates bound the scan and which ORDER BY can use the stored order.

**Technical explanation.** An equality on the first key followed by a time range often gives tight bounds. A query on the suffix may still use the index when skipping prefixes is cheap. Confirm this with actual plans under representative distributions.

```sql
EXPLAIN SELECT id FROM bookings WHERE technician_id = 101 ORDER BY start_time, id LIMIT 20;
```

**Use case.** Compare the separate, two-key and three-key variants.

**Trade-offs.** Putting time first may help cross-technician ranges but weakens per-technician locality.

**Common misconception.** PostgreSQL can sometimes use a suffix condition without a leading equality.

**Follow-up.** When does incremental sort help?

## 9. What is index selectivity?

**30-second answer.** It describes how much a predicate narrows the dataset. Highly selective predicates return few rows.

**Technical explanation.** The planner estimates selectivity from statistics and converts it to cardinality using table size. A unique email usually returns at most one row, while a popular status can cover most heap pages.

```sql
EXPLAIN SELECT id FROM bookings WHERE status = 'completed';
```

**Use case.** Decide whether a status-only index helps.

**Trade-offs.** A rare value can make the same index valuable when a common one does not.

**Common misconception.** Few distinct values can still include highly selective rare values.

**Follow-up.** How does skew appear in pg_stats?

## 10. What is a partial index?

**30-second answer.** It contains rows that satisfy a predicate.

**Technical explanation.** The planner must prove the query implies the index predicate. A literal status works naturally. A generic plan for an unknown parameter may fail to establish that implication.

```sql
CREATE INDEX ON bookings (technician_id, start_time) WHERE status = 'confirmed';
```

**Use case.** Schedule view of confirmed appointments only.

**Trade-offs.** Reduces size but helps only qualifying predicates and still has update cost.

**Common misconception.** Logical implication must be recognizable at planning time.

**Follow-up.** What happens when a booking transitions out of confirmed?

## 11. What is a covering index?

**30-second answer.** A covering index stores the values a query needs, including optional INCLUDE payload.

**Technical explanation.** INCLUDE supplies projected attributes without putting them into the B-tree search order. An index-only plan is possible when filters and projected values can be satisfied. The visibility map governs heap visits.

```sql
CREATE INDEX ON bookings (technician_id, start_time) INCLUDE (total_amount);
```

**Use case.** Return amounts along a technician's schedule.

**Trade-offs.** Payload widens pages and can increase write cost.

**Common misconception.** Included columns do not act as searchable key columns.

**Follow-up.** When would the heap still be accessed?

## 12. What is the difference between an index scan and a bitmap heap scan?

**30-second answer.** An index scan follows key order. A bitmap plan groups candidates by heap block.

**Technical explanation.** A Bitmap Index Scan collects tuple locations, potentially combining indexes. Bitmap Heap Scan visits relevant blocks in block order. With a lossy bitmap, it rechecks candidate rows on whole pages.

```sql
EXPLAIN SELECT total_amount FROM bookings WHERE status = 'cancelled';
```

**Use case.** Fetch a moderate fraction of a booking table.

**Trade-offs.** Bitmap access reduces scattered visits but loses index output ordering.

**Common misconception.** Bitmap Index Scan and Bitmap Heap Scan play different roles in one plan.

**Follow-up.** Why would SELECT with ORDER BY prefer a plain index scan?

## 13. How do you identify slow queries?

**30-second answer.** Find high total cost or outlier latency in workload telemetry and investigate representative parameters.

**Technical explanation.** Use PostgreSQL statement statistics where configured and combine them with application traces and wait events. Check frequency as well as mean time. Reproduce with safe EXPLAIN options on a representative clone.

```sql
SELECT pid, wait_event_type, wait_event FROM pg_stat_activity WHERE state = 'active';
```

**Use case.** Separate lock waits from long-running query work.

**Trade-offs.** Sampling can miss brief calls and query text may contain sensitive values.

**Common misconception.** The slowest individual query may contribute little to aggregate load.

**Follow-up.** How would you separate pool wait from server work?

## 14. What is EXPLAIN?

**30-second answer.** It shows the planned operators, estimated rows and costs.

**Technical explanation.** Read the plan from input producers through joins, sorts and aggregates. Cost is relative to the planner's model. Estimates can be wrong, so compare with actual execution when safe.

```sql
EXPLAIN SELECT * FROM users WHERE email = 'example@example.com';
```

**Use case.** Check whether exact email uses its unique index.

**Trade-offs.** Estimates are cheap to inspect but depend on modeled assumptions.

**Common misconception.** Total cost is not milliseconds.

**Follow-up.** How do startup and total cost differ?

## 15. What is the difference between EXPLAIN and EXPLAIN ANALYZE?

**30-second answer.** Plain EXPLAIN plans. EXPLAIN ANALYZE also executes the statement.

**Technical explanation.** ANALYZE reports observed rows, loops and runtime. BUFFERS reports PostgreSQL buffer activity. Use rollback and isolation for write statements, which can take locks and generate WAL even when rolled back.

```sql
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM users WHERE email = 'example@example.com';
```

**Use case.** Check whether an email lookup touches any heap blocks.

**Trade-offs.** Runtime instrumentation can add overhead.

**Common misconception.** EXPLAIN ANALYZE on DELETE performs the delete unless transaction handling reverses it.

**Follow-up.** How would you reduce per-node timing overhead?

## 16. What are estimated costs and actual execution times?

**30-second answer.** Costs are relative planner values. Actual times are observed milliseconds.

**Technical explanation.** Startup cost models work before output. Total cost assumes full consumption. Actual per-node timing represents a per-loop average, and parent times include child work. Planning Time and Execution Time are reported separately.

```sql
EXPLAIN (ANALYZE, BUFFERS) SELECT id FROM bookings ORDER BY id LIMIT 20;
```

**Use case.** Understand why the planner picks an early-return path.

**Trade-offs.** Instrumentation and repeated runs can change observations.

**Common misconception.** Summing every displayed node time double counts descendants.

**Follow-up.** What does rows times loops tell you?

## 17. Why might PostgreSQL ignore an index?

**30-second answer.** The cost model may favor scanning or another index, or the predicate may not match.

**Technical explanation.** Check fraction returned, heap correlation, cache assumptions, ordering, and whether the planner can match an expression or prove a partial predicate. Validate estimates and inspect actual buffers.

```sql
EXPLAIN SELECT id FROM users WHERE lower(email) = 'customer100@example.com';
```

**Use case.** Explain why the stored-email index alone does not serve a lowercased lookup.

**Trade-offs.** A matching expression index helps reads but adds maintenance.

**Common misconception.** An unused index can be correct for a specific query.

**Follow-up.** How does a generic plan affect partial-index eligibility?

## 18. What are PostgreSQL query planner statistics?

**30-second answer.** Statistics describe approximate value distributions and table sizes.

**Technical explanation.** ANALYZE samples rows to estimate distinct values, null fraction, common values and histograms. Correlation and extended statistics can improve certain estimates. Bulk loads can leave stats temporarily stale.

```sql
SELECT attname, most_common_freqs FROM pg_stats WHERE schemaname = 'lab' AND tablename = 'bookings';
```

**Use case.** Find why technician 101 has more rows than a uniform estimate.

**Trade-offs.** Analyze consumes resources and estimates still have sampling error.

**Common misconception.** Planner statistics do not store exact counts per value.

**Follow-up.** When might extended statistics help?

## 19. How do indexes affect INSERT and UPDATE performance?

**30-second answer.** Writes must maintain applicable indexes and can generate extra WAL.

**Technical explanation.** An insert adds entries to each eligible index. An update may avoid new index entries through HOT when indexed attributes stay unaffected and the heap page has enough room. Index keys and predicates can change this eligibility.

```sql
UPDATE bookings SET status = 'confirmed' WHERE id = 10;
```

**Use case.** Explain a slower write path after adding a status index.

**Trade-offs.** Covering indexes buy reads at validation, storage and write cost.

**Common misconception.** Read plans alone cannot justify maintaining an index.

**Follow-up.** How would you measure write overhead with equivalent input rows?

## 20. What is the difference between INNER JOIN and LEFT JOIN?

**30-second answer.** INNER JOIN returns matches. LEFT JOIN also produces NULL-extended rows for unmatched left rows.

**Technical explanation.** The ON clause determines whether there is a match. A WHERE filter rejecting NULL right-side values after a left join can remove unmatched rows. Joins can multiply rows when the relationship is one-to-many.

```sql
SELECT b.id, p.status FROM bookings b LEFT JOIN payments p ON p.booking_id = b.id;
```

**Use case.** Display bookings while payment attempts are pending or absent.

**Trade-offs.** Preserving unmatched rows affects cardinality and permissible rewrites.

**Common misconception.** Putting a right-side predicate in WHERE can change left-join results.

**Follow-up.** How do you find rows with no matching payment attempt?

## 21. How does PostgreSQL choose join algorithms?

**30-second answer.** It compares costs for available join paths using row estimates and indexes.

**Technical explanation.** The planner considers input sizes, join operator, ordering, memory and qualifying access paths. A wrong row estimate can cause poor join order or algorithm choice. Eligible joins may be reordered.

```sql
EXPLAIN SELECT b.id, u.full_name FROM bookings b JOIN users u ON u.id = b.user_id;
```

**Use case.** Compare joins in booking history and whole-table reports.

**Trade-offs.** Alternative algorithms can win at different cardinalities.

**Common misconception.** The textual order of inner joins does not prescribe physical order.

**Follow-up.** Where would you look for the earliest estimate error?

## 22. What is a nested loop join?

**30-second answer.** For each outer row PostgreSQL probes or scans the inner side.

**Technical explanation.** An indexed inner lookup works well with a small outer input. Repeated parameters can sometimes be memoized. If the outer input is larger than expected, repeated inner work can dominate.

```sql
EXPLAIN SELECT b.id, u.full_name FROM bookings b JOIN users u ON u.id = b.user_id WHERE b.id < 30;
```

**Use case.** Enrich a handful of bookings.

**Trade-offs.** Efficient incremental output can trade off against many repeated probes.

**Common misconception.** A nested loop is not inherently slow.

**Follow-up.** Which node counters reveal repeated work?

## 23. What is a hash join?

**30-second answer.** It hashes one input by join key and probes it with the other.

**Technical explanation.** Equijoins can avoid repeated inner lookups by building a hash table. Work memory and input cardinality affect batches and spills. The plan identifies the build-side Hash node.

```sql
EXPLAIN SELECT b.id, u.full_name FROM bookings b JOIN users u ON b.user_id = u.id;
```

**Use case.** Join large booking and customer subsets.

**Trade-offs.** Building consumes memory and delays first output.

**Common misconception.** A hash join does not preserve useful result ordering as a contract.

**Follow-up.** What does the Batches field mean?

## 24. What is a merge join?

**30-second answer.** It advances through two ordered streams and joins matching keys.

**Technical explanation.** The inputs may already be ordered from indexes or may require sorts. Equal key groups can produce multiple matches and may need to be revisited or buffered.

```sql
EXPLAIN SELECT b.id, p.id FROM bookings b JOIN payments p ON p.booking_id = b.id;
```

**Use case.** Compare merge with hash when inputs can be read in key order.

**Trade-offs.** Sorting both inputs can eliminate any advantage.

**Common misconception.** ORDER BY is still required to guarantee user-facing order.

**Follow-up.** What happens when either side has many duplicate keys?

## 25. What is the N+1 query problem?

**30-second answer.** One query fetches a list, then each list item triggers a separate related-record query.

**Technical explanation.** Round trips and per-statement work grow with page size. Join to one related row or batch distinct IDs and map results back. With to-many joins, watch result fan-out and duplicated parent payload.

```sql
SELECT id, full_name FROM users WHERE id = ANY(ARRAY[1,2,3]);
```

**Use case.** Hydrate customer names for 100 bookings.

**Trade-offs.** Batching uses a client map. A join can return redundant fields with one-to-many relationships.

**Common misconception.** A fast primary-key probe does not make 100 sequential round trips free.

**Follow-up.** How do you preserve output order when batching?

## 26. What is the difference between OFFSET and keyset pagination?

**30-second answer.** OFFSET skips an ordered prefix. Keyset seeks after the previous page's last key.

**Technical explanation.** Use a deterministic total order and include every sort key in the cursor. A matching index can start close to the key without walking the skipped prefix. OFFSET remains useful for arbitrary numbered pages.

```sql
SELECT id FROM bookings WHERE (start_time, id) < (TIMESTAMPTZ '2026-06-01 UTC', 100) ORDER BY start_time DESC, id DESC LIMIT 20;
```

**Use case.** Browse deep booking history.

**Trade-offs.** Cursor management and reverse traversal are more complex, and separate snapshots allow changes between requests.

**Common misconception.** Ordering by an ordinary timestamp alone leaves ties unresolved.

**Follow-up.** How would you implement a previous-page cursor?

## 27. How do you optimize GROUP BY queries?

**30-second answer.** Reduce input early, preserve grouping semantics and look for spills.

**Technical explanation.** Inspect join fan-out, filter selectivity and sort versus hash aggregation. A suitable index may prune matching records or deliver order. Aggregate early only when the later joins and measures preserve the original grain.

```sql
SELECT technician_id, count(*) FROM bookings WHERE status = 'completed' GROUP BY technician_id;
```

**Use case.** Build a technician utilization summary.

**Trade-offs.** Rollups trade query cost for storage, write work and freshness.

**Common misconception.** Indexing every grouping column rarely makes a broad aggregate cheap.

**Follow-up.** When does SUM stay equivalent after preaggregation?

## 28. What are window functions?

**30-second answer.** They calculate over partitions and frames while retaining row detail.

**Technical explanation.** PARTITION BY groups peers, ORDER BY defines sequence, and the frame controls which rows feed each aggregate. A ROWS frame makes running-total behavior explicit. Large partitions can require sorting or buffering.

```sql
SELECT id, row_number() OVER (PARTITION BY technician_id ORDER BY start_time, id) FROM bookings;
```

**Use case.** Number upcoming appointments by technician.

**Trade-offs.** Stable order may require a tie-breaker and expensive sorts.

**Common misconception.** GROUP BY reduces row count while a window expression preserves it.

**Follow-up.** When would you choose dense_rank over row_number?

## 29. What is a query-performance regression?

**30-second answer.** A comparable workload uses materially more time or resources than its baseline.

**Technical explanation.** Control inputs and environment, preserve the result set, and compare multiple observations. Diagnose changes in plan, row estimates, spills, heap fetches or write amplification. Validate across a range of parameters.

```sql
EXPLAIN (ANALYZE, BUFFERS) SELECT count(*) FROM bookings WHERE technician_id = 101;
```

**Use case.** Check a release that adds indexes and changes report latency.

**Trade-offs.** Rigorous tail comparisons require enough samples and repeatable loads.

**Common misconception.** One noisy run is insufficient evidence of a regression.

**Follow-up.** How would you detect a read gain that harms overall writes?

## 30. How would you optimize a booking-history endpoint with one million records?

**30-second answer.** Constrain work by customer and page cursor, and measure a representative path end to end.

**Technical explanation.** Measure query frequency, result size, customer skew, waits and query counts. Try an index on user ID, descending start time and descending ID. Use a cursor and fetch the required customer fields with a join or bounded batch. Recheck writes and estimates.

```sql
SELECT id, start_time FROM bookings WHERE user_id = 12 ORDER BY start_time DESC, id DESC LIMIT 20;
```

**Use case.** Serve a consistent newest-first customer history.

**Trade-offs.** A larger index increases write cost, and cursors complicate page-number navigation.

**Common misconception.** Table size alone does not determine latency when a query reads a small indexed slice.

**Follow-up.** How would you verify correctness with duplicate timestamps and concurrent inserts?

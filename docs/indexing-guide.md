# Indexing guide

A B-tree keeps keys ordered. Equality, scalar ranges, and suitable ORDER BY clauses can use it. A unique constraint creates an index that enforces a data invariant as well as serving reads. Indexes on referencing foreign-key columns can speed joins and parent delete checks. PostgreSQL creates indexes for primary and unique constraints. Choose other indexes based on access patterns.

For `WHERE technician_id = ... AND start_time >= ... ORDER BY start_time, id`, start with a technician equality key, then the range and tie-breaker. The first equality and next range often bound the work. A suffix-only predicate can still use an index if estimated cost supports it, including skip scans where advantageous. Two independent indexes can be combined as a bitmap but lose order. A two-key index may still allow incremental sort on the tie-breaker. Compare actual work before adding a longer key or deciding a shorter one is redundant.

A partial index stores rows meeting a predicate. To use it, the planner needs to prove the query implies that predicate. A generic prepared plan with an unknown status may lack that proof. `INCLUDE` stores projected values as payload without supporting searches by those payload columns. An index-only scan still consults visibility information and can fetch heap tuples. An expression index supports a matching expression, such as `lower(email)`.

Index writes, page splits, WAL, storage, vacuum work and lost HOT update opportunities can outweigh marginal read gains. Use catalog sizes and workload observations. Review exact duplicate definitions, prefix overlap, sort options, predicates, and constraint dependencies. Reindex when investigation points to a rebuild. Regular vacuum and analyze serve distinct cleanup and estimation goals. Improve cardinality estimates, project fewer rows, reduce repeated trips, or rethink expensive reports where indexing has little effect.

See the [PostgreSQL index documentation](https://www.postgresql.org/docs/19/indexes.html).

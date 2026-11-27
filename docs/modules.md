# Lab modules

Run scripts with `npm run exercise -- MODULE/FILE`. Parameterized scripts accept positional arguments. Index scripts are intended for fresh baselines and may overlap. Reseed before changing the index configuration. The benchmark owns isolated variants and rolls those changes back automatically.

## 01 SQL fundamentals

Each exercise below has a correctness assertion in the integration suite.

| Exercise      | Logical operation and expected result                                                                                             |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| select        | Project IDs and names, ordered by ID. Returns five synthetic customers.                                                           |
| where         | Filter inactive customers before projection. Returns the first five inactive IDs.                                                 |
| order-by      | Sort services by price descending, using ID to break ties. Returns five most expensive services.                                  |
| limit         | Order bookings by ID and keep three. Returns IDs 1–3.                                                                             |
| offset        | Skip three ordered rows and keep the next three. Returns IDs 4–6.                                                                 |
| distinct      | Deduplicate the projected city column. Returns five cities.                                                                       |
| group-by      | Group customers by status and count each bucket. Returns one row per status.                                                      |
| having        | Count workshops by city, then filter city groups of at least 10. Returns five groups in the default fixture.                      |
| inner-join    | Match technician provider IDs to workshops. Returns five technician and workshop pairs.                                           |
| left-join     | Preserve every customer, then select unmatched bookings with a NULL-extended booking ID. Returns five customers with no bookings. |
| subquery      | Calculate the catalog-wide average and filter higher-priced services. Returns five service IDs.                                   |
| cte           | Group services per workshop, then select the first five groups. Each holds four services.                                         |
| window        | Number services within each workshop while preserving service detail. The first five positions are 1, 2, 3, 4, 1.                 |
| aggregate     | Compute min, max, sum, average and count over the catalog. Returns one row.                                                       |
| null-handling | Count rows with missing payment timestamps and rows with a known timestamp. Returns one row with two counts.                      |

A useful logical model is FROM/JOIN → WHERE → GROUP BY and aggregates → HAVING → window evaluation and SELECT → DISTINCT → ORDER BY → OFFSET/LIMIT. The executor can push filters down, reorder eligible joins, and obtain stored order from an index while preserving SQL semantics.

## 02 Execution plans

Use `estimated-email` and `actual-email` to compare estimated and observed nodes for the same statement. Run `visibility` before `index-only` to update the visibility map. Run `seq-scan`, `index-scan`, `bitmap`, `sort-aggregate-limit`, `join-algorithms`, and `parallel` for additional operators. Bitmap diagnostics discourage competing paths and roll back the created index. Join and parallel controls apply within their transactions. Worker availability and table visibility can vary.

## 03–05 B-tree, composite, partial and covering indexes

Run `rare-status`, `common-status`, and `time-range` with the benchmark CLI to compare selective and broad filters. `ordered-times` demonstrates ordering with ties. `technician` measures separate keys against two- and three-column alternatives. Run `prefix` and `suffix` after installing `three-keys` to inspect key-order effects. `confirmed` adds a partial index with an included amount and tests a literal matching the predicate. `email` measures a functional predicate on `lower(email)`. Ordinary email equality can already use the essential unique index.

## 06 Joins

Booking history joins users and bookings. Technician bookings joins bookings, technicians, and the service catalog. The revenue report joins payment attempts to bookings and technicians, then groups paid amounts by provider and month. The rewritten version preserves month and booking grain during early aggregation. Compare `revenue`, `history`, and `payments` benchmarks. The left join preserves bookings without payments. The anti-join finds customers without bookings. Move filters across outer joins only if the resulting NULL-extension semantics are intentional.

## 07 Aggregation

Use `daily`, `ranking`, `running-total`, `payment-status`, and `booking-status`. Daily totals use UTC date boundaries and conditional counts. Dense ranks preserve ties. The running total explicitly uses a row frame over one row per day. See the [revenue case](../case-studies/revenue-dashboard.md) for a measured reporting rewrite.

## 08 Pagination

Offset and cursor queries sort newest first by `(start_time, id)`. Preserve the timestamp text verbatim, including any microseconds. Keyset parameters are `cursor_time id limit`. The correctness test walks increasing offsets and includes tied timestamps and the end of the dataset. See [pagination results](../case-studies/pagination-performance.md) for the indexing and navigation trade-offs.

## 09 N+1

The Node.js benchmark loads 100 booking rows and compares one lookup per booking, a JOIN, and a second bulk lookup using `ANY`. It records SQL statement counts and checks ordered result equivalence for each measurement.

## 10 Planner statistics

Run `distribution` to examine frequent values and estimated distinct counts. `skew` analyzes a temporary table before loading a batch that includes technician 101, measures the stale estimate, analyzes again, and reruns the query. `maintenance` runs standalone VACUUM ANALYZE; VACUUM also updates visibility information for index-only scans.

## 11 Benchmarking

Use `npm run benchmark -- list` for named experiments. The runner records repeated warm observations, median, nearest-rank p95, planning and execution time, client elapsed time, indexes, and environment metadata. See [methodology](benchmarking-methodology.md).

## 12 Index and query trade-offs

Run benchmarks `insert`, `update`, and `delete` to compare matching writes on 100 booking rows across two index configurations. The SQL folder is `11-index-tradeoffs`. `inventory` shows usage and bytes. `duplicates` matches catalog properties for comparable definitions. Scan counts are cumulative and can be reset. Examine the workload window and constraint dependencies before removing any index.

## 13 Case studies

The five [case studies](../README.md#case-studies-and-measured-results) connect the runnable queries, baseline and optimized plans, measured evidence, and interview explanations.

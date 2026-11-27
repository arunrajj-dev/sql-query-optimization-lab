# Recorded measurements

Captured on PostgreSQL 19.0 in Docker, with Node.js 24.13.0 on Windows and a Ryzen 5 4600H client. All runs used seed 42 and configured completed/confirmed percentages of 70/20, with cancellation as the remainder. JSON includes index definitions, query plans, row counts, database settings, samples, and time in UTC. CSV gives one row per variant.

|  Bookings | Coverage                                 | Samples and warm-ups per variant | Artifacts                                                                                                                                                                                                       |
| --------: | ---------------------------------------- | -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|    10,000 | All 33 variants                          | 15 and 3                         | [CSV](all-10000.csv), [JSON](all-10000.json), [plan diagnostics](plan-diagnostics-10000.txt)                                                                                                                    |
|   100,000 | All 33 variants                          | 8 and 2                          | [CSV](all-100000.csv), [JSON](all-100000.json)                                                                                                                                                                  |
| 1,000,000 | All five cases plus the confirmed lookup | 10 and 2                         | [Email](email-1000000.json), [technician](technician-1000000.json), [confirmed](confirmed-1000000.json), [revenue](revenue-1000000.json), [pagination](pagination-1000000.json), [N+1](n-plus-one-1000000.json) |

## Million-booking case studies

Client median and p95 in milliseconds. Each row compares equivalent results within its experiment.

| Experiment             | Baseline median / p95 |                                       Alternative median / p95 |
| ---------------------- | --------------------: | -------------------------------------------------------------: |
| Case-insensitive email |       23.748 / 28.696 |                            1.369 / 1.680 with expression index |
| Technician schedule    |       52.083 / 59.785 |                          1.380 / 1.483 with three-column index |
| Confirmed appointments |       46.527 / 72.202 |                      2.133 / 2.346 with partial covering index |
| Provider revenue       |     105.184 / 155.461 |                          73.772 / 104.466 with paid-date index |
| Deep pagination        |     375.637 / 401.163 | 177.466 / 203.490 indexed offset, 1.735 / 2.040 indexed keyset |
| N+1                    |     175.331 / 224.987 |                        3.243 / 4.137 join, 6.750 / 9.335 batch |

Indexed preaggregation took 156.626 ms client median at one million bookings, compared with 73.772 ms for indexed reporting at the original aggregation grain. The extra grouping added work with this dataset. The cursor benchmark measured a single page with an existing cursor at 90% depth.

## 10,000-booking write workload and statistics

The three optional booking indexes occupied 770,048 bytes combined at the start of the indexed INSERT variant. The median client time for 100 inserts went from 2.783 to 3.430 ms, and 100 status updates went from 2.253 to 3.459 ms. DELETE used two statements including payment cleanup. The measured executor median for the booking DELETE was 33.344 ms baseline and 33.256 ms indexed. The plan reported foreign-key trigger work. Treat the short write runs as local observations because rollbacks and index cleanup change page-level state, and p95 is coarse.

In the skew diagnostic, the estimate after a bulk insert was one row for technician 101 while 484 rows matched. After ANALYZE, the estimate matched 484 and the access path changed from an Index Scan to a Bitmap Heap Scan. The updated estimate did not guarantee a lower runtime. The parallel diagnostic also launched both planned workers. [Raw plan diagnostics](plan-diagnostics-10000.txt).

The runs used primed or uncontrolled caches and sequential variant order. Use the [methodology](../../docs/benchmarking-methodology.md) to reproduce them and interpret differences across sizes.

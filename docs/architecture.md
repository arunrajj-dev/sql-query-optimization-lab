# Architecture

The lab models customers, workshops, their technicians and offerings, appointments, and payment attempts. A relational model lets PostgreSQL enforce identity, uniqueness, and references while queries traverse consistent links. Every table has an integer primary key. User email is unique by stored value. Service names are unique per provider. Foreign keys protect booking and payment references. The generator assigns technicians and services from the same provider. The normalized schema leaves that cross-table business rule to the data writer. Money is exact decimal and all event times are `timestamptz`, displayed in UTC by the lab client. Booking total is a snapshot of the agreed price, which can differ from the current catalog price.

[Entity relationships](../README.md#data-model)

## Query execution

```mermaid
flowchart LR
    SQL[SQL and parameters] --> Parse[Parse and rewrite]
    Parse --> Planner[Cost-based planner]
    Stats[Statistics and index metadata] --> Planner
    Planner --> Executor[Execute selected plan]
    Executor --> Results[Rows and optional plan metrics]
```

The workload includes user lookups, customer history, technician schedules, revenue aggregation, and high-offset browsing. An index covering an equality predicate and ordered time range can serve an interactive lookup. Reporting may still scan a large fraction of the data. Each additional index consumes storage and DML effort. Evaluate row estimates, buffers, sort spills, visibility, and timing before deciding whether a workload warrants one.

```mermaid
flowchart LR
    Query[Filter by technician] --> Seq[Visit table pages and apply filter]
    Query --> Tree[Descend B-tree and walk matching entries]
    Tree --> Heap[Fetch heap tuples when needed]
    Seq --> Output[Return matching rows]
    Heap --> Output
```

The CLIs keep one connection for predictable measurement and same-session locks, transactions, and planner settings. A web application would use a bounded pool, budget connections across replicas, and hold a single checked-out connection for each transaction. A pool does not eliminate sequential network round trips. Track query time, pool wait, and connection lifetime independently.

```mermaid
sequenceDiagram
    participant App
    participant PostgreSQL
    App->>PostgreSQL: Load booking page
    loop One request per booking
        App->>PostgreSQL: Fetch customer
    end
    Note over App,PostgreSQL: Batched alternative
    App->>PostgreSQL: Load booking page
    App->>PostgreSQL: Fetch all distinct customer IDs
```

Scale using measured bottlenecks. Connection pressure, disk I/O, working-set size, and query frequency point to different solutions. Consider query changes, retention, or rollups before adding partitioning or read replicas. A replica can introduce lag and a rollup needs a freshness contract.

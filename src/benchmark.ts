import assert from 'node:assert/strict';
import { arch, cpus, platform, totalmem } from 'node:os';
import { connect, lock, transaction } from './db.ts';
import { exerciseSql, experiments } from './experiments.ts';
import { exportResults } from './export.ts';
import { explain, summarize } from './metrics.ts';
import type { Explain } from './metrics.ts';
import { loadNPlusOne } from './n-plus-one.ts';

const [
  selection = 'all',
  repetitions = '15',
  warmups = '3',
  output = 'benchmarks/results',
] = process.argv.slice(2);
const runs = Number(repetitions);
const warmup = Number(warmups);
const available = [...Object.keys(experiments), 'n-plus-one'];
if (selection === 'list') {
  console.log(available.join('\n'));
  process.exit(0);
}
if (
  (selection !== 'all' && !available.includes(selection)) ||
  !Number.isInteger(runs) ||
  runs < 1 ||
  runs > 1000 ||
  !Number.isInteger(warmup) ||
  warmup < 0 ||
  warmup > 1000
) {
  throw new Error(
    'Usage: npm run benchmark -- [all|list|experiment] [runs:1..1000] [warmups:0..1000] [output]',
  );
}

const client = await connect();
try {
  await lock(client);
  const counts = (
    await client.query(`
    SELECT (SELECT count(*)::int FROM bookings) AS bookings,
           (SELECT count(*)::int FROM users) AS users,
           (SELECT count(*)::int FROM payments) AS payments
  `)
  ).rows[0];
  const { bookings } = counts;
  if (bookings < 100)
    throw new Error('Seed at least 100 bookings before benchmarking');

  const expectedIndexes = [
    'bookings_pkey',
    'payments_pkey',
    'service_providers_pkey',
    'services_pkey',
    'services_provider_id_name_key',
    'technicians_pkey',
    'users_email_key',
    'users_pkey',
  ];
  const inventory = async () =>
    (
      await client.query(`
    SELECT indexname, indexdef, pg_relation_size(format('%I.%I', schemaname, indexname)::regclass)::int8 AS bytes
    FROM pg_indexes WHERE schemaname = 'lab' ORDER BY indexname
  `)
    ).rows;
  assert.deepEqual(
    (await inventory()).map((row) => row.indexname),
    expectedIndexes,
    'Benchmark requires the baseline indexes. Reseed the disposable lab database.',
  );

  await client.query(
    'VACUUM (ANALYZE) users, service_providers, technicians, services, bookings, payments',
  );
  const meta = {
    recordedAt: new Date().toISOString(),
    postgres: (await client.query('SELECT version()')).rows[0].version,
    settings: (
      await client.query(`
      SELECT name, setting, unit FROM pg_settings
      WHERE name IN ('shared_buffers', 'work_mem', 'effective_cache_size', 'max_parallel_workers_per_gather', 'jit')
      ORDER BY name
    `)
    ).rows,
    counts,
    runs,
    warmup,
    cache:
      'warm-oriented, no cache flush; first client sample recorded separately',
    node: process.version,
    platform: platform(),
    arch: arch(),
    cpu: cpus()[0]?.model,
    logicalCores: cpus().length,
    clientMemoryBytes: totalmem(),
  };
  const results = [];
  const targets = selection === 'all' ? available : [selection];

  for (const name of targets) {
    if (name === 'n-plus-one') {
      const run = await loadNPlusOne();
      const pageSize = 100;
      const expected = (await run(client, 'join', pageSize)).rows;
      const statements = await Promise.all(
        ['bookings', 'user', 'batch', 'join'].map((file) =>
          exerciseSql('09-n-plus-one/' + file),
        ),
      );
      for (const strategy of ['naive', 'join', 'batch'] as const) {
        const samples = [];
        let queries = 0;
        const indexes = await inventory();
        for (let i = 0; i <= runs + warmup; i++) {
          const start = performance.now();
          const data = await run(client, strategy, pageSize);
          const elapsed = performance.now() - start;
          assert.deepEqual(data.rows, expected);
          queries = data.queries;
          if (i === 0 || i > warmup) samples.push(elapsed);
        }
        const ids = [...new Set(expected.map((row) => row.user_id))];
        const [parents, user, batch, joinStatement] = statements;
        const plans =
          strategy === 'join'
            ? [await explain(client, joinStatement, [pageSize])]
            : [
                await explain(client, parents, [pageSize]),
                strategy === 'batch'
                  ? await explain(client, batch, [ids])
                  : await explain(client, user, [ids[0]]),
              ];
        results.push({
          name,
          variant: strategy,
          rows: expected.length,
          queries,
          indexes,
          firstClientMs: samples[0],
          clientMs: summarize(samples.slice(1)),
          samplesMs: samples.slice(1),
          representativePlans: plans,
        });
      }
      continue;
    }

    const offset = Math.floor(bookings * 0.9);
    const cursor =
      name === 'pagination'
        ? (
            await client.query(await exerciseSql('08-pagination/offset'), [
              1,
              offset - 1,
            ])
          ).rows[0]
        : undefined;

    let expected: unknown;
    for (const variant of experiments[name]) {
      const statement = await exerciseSql(variant.statement);
      const setup = variant.setup
        ? await exerciseSql(variant.setup)
        : undefined;
      const before = variant.before
        ? await exerciseSql(variant.before)
        : undefined;
      const params =
        name === 'pagination'
          ? variant.label === 'indexed-keyset'
            ? [cursor.cursor_time, cursor.id, 20]
            : [20, offset]
          : [];

      const indexesAndSamples = await transaction(
        client,
        async () => {
          if (setup) await client.query(setup);
          const indexes = await inventory();

          async function execute(plan = false) {
            if (variant.write) await client.query('SAVEPOINT workload');
            try {
              const start = performance.now();
              if (before) await client.query(before);
              const value = plan
                ? await explain(client, statement, params)
                : (await client.query(statement, params)).rows;
              return { value, ms: performance.now() - start };
            } finally {
              if (variant.write)
                await client.query(
                  'ROLLBACK TO SAVEPOINT workload; RELEASE SAVEPOINT workload',
                );
            }
          }
          const samples = [];
          let rowCount = 0;
          for (let i = 0; i <= runs + warmup; i++) {
            const { value, ms } = await execute();
            const rows = value as Record<string, unknown>[];
            if (variant.write) rows.sort((a, b) => Number(a.id) - Number(b.id));
            expected ??= rows;
            assert.deepEqual(
              rows,
              expected,
              name + ' / ' + variant.label + ' changed results',
            );
            rowCount = rows.length;
            if (i === 0 || i > warmup) samples.push(ms);
          }
          const plans = [];
          for (let i = 0; i < runs; i++)
            plans.push((await execute(true)).value as Explain);
          return {
            rows: rowCount,
            indexes,
            queries: before ? 2 : 1,
            firstClientMs: samples[0],
            clientMs: summarize(samples.slice(1)),
            samplesMs: samples.slice(1),
            planningMs: summarize(plans.map((plan) => plan['Planning Time'])),
            executionMs: summarize(plans.map((plan) => plan['Execution Time'])),
            plan: plans[0],
          };
        },
        true,
      );
      results.push({ name, variant: variant.label, ...indexesAndSamples });
      console.log(name + ' / ' + variant.label + ' completed');
    }
  }

  const rows = results.map((result) => ({
    experiment: result.name,
    variant: result.variant,
    bookings,
    runs,
    postgres: meta.postgres,
    result_rows: result.rows,
    statements: result.queries,
    first_client_ms: result.firstClientMs.toFixed(3),
    client_median_ms: result.clientMs.median.toFixed(3),
    client_p95_ms: result.clientMs.p95.toFixed(3),
    execution_median_ms:
      'executionMs' in result
        ? result.executionMs.median.toFixed(3)
        : undefined,
    execution_p95_ms:
      'executionMs' in result ? result.executionMs.p95.toFixed(3) : undefined,
    planning_median_ms:
      'planningMs' in result ? result.planningMs.median.toFixed(3) : undefined,
    planning_p95_ms:
      'planningMs' in result ? result.planningMs.p95.toFixed(3) : undefined,
    index_bytes: result.indexes.reduce(
      (sum, index) => sum + Number(index.bytes),
      0,
    ),
    indexes: result.indexes.map((index) => index.indexname).join(' '),
  }));
  const prefix = selection + '-' + bookings;
  await exportResults(output, prefix, { meta, results }, rows);
  console.table(
    rows.map(
      ({
        experiment,
        variant,
        client_median_ms,
        client_p95_ms,
        statements,
      }) => ({
        experiment,
        variant,
        client_median_ms,
        client_p95_ms,
        statements,
      }),
    ),
  );
} finally {
  await client.end();
}

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Client } from 'pg';
import { connect, init, transaction } from '../src/db.ts';
import { experiments, exerciseSql } from '../src/experiments.ts';
import { explain } from '../src/metrics.ts';
import { loadNPlusOne } from '../src/n-plus-one.ts';
import { seed } from '../src/seed.ts';

let client: Client;
const options = { bookings: 10_000, seed: 42, completed: 70, confirmed: 20 };

async function query(name: string, values: unknown[] = []) {
  return (await client.query(await exerciseSql(name), values)).rows;
}

beforeAll(async () => {
  client = await connect(true);
  await seed(client, options, () => {});
}, 60_000);

afterAll(async () => {
  await client?.end();
});

describe('schema and seeding', () => {
  it('creates the six related tables and loads the requested volume', async () => {
    const { rows } = await client.query(
      "SELECT tablename FROM pg_tables WHERE schemaname = 'lab' ORDER BY tablename",
    );
    expect(rows.map((r) => r.tablename)).toEqual([
      'bookings',
      'payments',
      'service_providers',
      'services',
      'technicians',
      'users',
    ]);
    expect(
      (await client.query('SELECT count(*)::int AS total FROM bookings'))
        .rows[0].total,
    ).toBe(options.bookings);
    expect(
      (
        await client.query(`
      SELECT count(*)::int AS mismatches FROM bookings b
      JOIN technicians t ON t.id = b.technician_id JOIN services s ON s.id = b.service_id
      WHERE s.provider_id <> t.provider_id OR b.end_time - b.start_time <> s.duration_minutes * interval '1 minute'
    `)
      ).rows[0].mismatches,
    ).toBe(0);
  });

  it.each([
    [
      'unique email',
      "UPDATE users SET email = 'customer1@example.com' WHERE id = 2",
      '23505',
    ],
    [
      'service name per provider',
      "UPDATE services SET name = 'Oil change' WHERE id = 2",
      '23505',
    ],
    ['foreign key', 'UPDATE bookings SET user_id = -1 WHERE id = 1', '23503'],
    [
      'positive amount',
      'UPDATE bookings SET total_amount = 0 WHERE id = 1',
      '23514',
    ],
    [
      'matching payment status and paid_at',
      "UPDATE payments SET status = 'paid', paid_at = NULL",
      '23514',
    ],
    ['required email', 'UPDATE users SET email = NULL WHERE id = 1', '23502'],
  ])('enforces %s', async (_, statement, code) => {
    await expect(
      transaction(client, () => client.query(statement), true),
    ).rejects.toMatchObject({ code });
  });

  it('recreates the same data, and responds to a different seed and status profile', async () => {
    const signature = async () =>
      (
        await client.query(
          "SELECT md5(string_agg(b::text, ',' ORDER BY id)) AS digest FROM bookings b",
        )
      ).rows[0].digest;
    const first = await signature();
    await seed(client, options, () => {});
    expect(await signature()).toBe(first);
    await seed(
      client,
      { ...options, seed: 7, completed: 0, confirmed: 100 },
      () => {},
    );
    expect(await signature()).not.toBe(first);
    expect(await query('07-aggregations/booking-status')).toEqual([
      { status: 'confirmed', total: '10000' },
    ]);
    await seed(client, options, () => {});
  }, 60_000);
});

describe('SQL fundamentals', () => {
  const ids = (rows: Record<string, unknown>[]) => rows.map(({ id }) => id);
  const checks: [
    string,
    (rows: Record<string, unknown>[]) => unknown,
    unknown,
  ][] = [
    ['select', (rows) => rows[0], { id: 1, full_name: 'Customer 1' }],
    ['where', ids, [11, 22, 33, 44, 55]],
    ['order-by', ids, [4, 8, 12, 16, 20]],
    ['limit', ids, [1, 2, 3]],
    ['offset', ids, [4, 5, 6]],
    [
      'distinct',
      (rows) => rows.map(({ city }) => city),
      ['Bengaluru', 'Chennai', 'Hyderabad', 'Mumbai', 'Pune'],
    ],
    ['group-by', (rows) => rows.map(({ total }) => total), ['2000', '200']],
    ['having', (rows) => rows.map(({ total }) => total), Array(5).fill('10')],
    [
      'inner-join',
      (rows) => rows[4],
      { id: 5, business_name: 'Auto Workshop 1' },
    ],
    ['left-join', (rows) => rows.length, 5],
    ['subquery', ids, [1, 4, 5, 8, 9]],
    ['cte', (rows) => rows[4], { provider_id: 5, total: '4' }],
    [
      'window',
      (rows) => rows.map(({ position }) => position),
      ['1', '2', '3', '4', '1'],
    ],
    ['aggregate', (rows) => rows[0].sum, '312500.00'],
    ['null-handling', (rows) => Object.keys(rows[0]), ['unpaid', 'paid']],
  ];
  it.each(checks)(
    '%s returns the expected projection',
    async (name, project, expected) => {
      expect(project(await query('01-fundamentals/' + name))).toEqual(expected);
    },
  );

  it('matches anti-join and nullable payment results against independent checks', async () => {
    const missing = await query('06-joins/no-bookings');
    expect(missing.length).toBeGreaterThanOrEqual(200);
    expect(await query('01-fundamentals/left-join')).toEqual(
      missing.slice(0, 5),
    );
    const matching = await client.query(
      "SELECT count(*) AS paid FROM payments WHERE status = 'paid'",
    );
    const status = await query('01-fundamentals/null-handling');
    expect(status[0].paid).toBe(matching.rows[0].paid);
    expect(Number(status[0].unpaid)).toBeGreaterThan(0);
  });
});

describe('index and join equivalence', () => {
  const readExperiments = Object.entries(experiments).filter(
    ([name, variants]) => name !== 'pagination' && !variants[0].write,
  );
  it.each(readExperiments)(
    '%s preserves results and collects plans',
    async (_, variants) => {
      const baseline = await query(variants[0].statement);
      for (const variant of variants.slice(1)) {
        await transaction(
          client,
          async () => {
            const indexes = () =>
              client.query(
                "SELECT indexname FROM pg_indexes WHERE schemaname = 'lab'",
              );
            const count = (await indexes()).rowCount;
            await client.query(await exerciseSql(variant.setup!));
            expect((await indexes()).rowCount).toBeGreaterThan(count!);
            expect(await query(variant.statement)).toEqual(baseline);
            const plan = await explain(
              client,
              await exerciseSql(variant.statement),
              [],
            );
            expect(plan.Plan['Node Type']).toBeTruthy();
            expect(plan['Execution Time']).toBeGreaterThanOrEqual(0);
          },
          true,
        );
      }
    },
  );

  it('resets optional indexes with a rolled-back reset fixture', async () => {
    await transaction(
      client,
      async () => {
        await client.query(await exerciseSql('08-pagination/index'));
        expect(
          (
            await client.query(
              "SELECT to_regclass('lab.bookings_cursor_idx') AS name",
            )
          ).rows[0].name,
        ).toBeTruthy();
        await init(client, true);
        expect(
          (
            await client.query(
              "SELECT to_regclass('lab.bookings_cursor_idx') AS name",
            )
          ).rows[0].name,
        ).toBeNull();
        expect((await client.query('SELECT id FROM bookings')).rows).toEqual(
          [],
        );
      },
      true,
    );
  });

  it('joins the booking to the correct technician and service', async () => {
    const rows = await query('06-joins/technician-bookings');
    expect(rows.length).toBeGreaterThan(0);
    expect(
      rows.every(
        (row) =>
          row.full_name === 'Technician 101' && typeof row.name === 'string',
      ),
    ).toBe(true);
    const payments = await query('06-joins/payments');
    expect(new Set(payments.map((row) => row.booking_id)).size).toBe(26);
  });
});

describe('reporting and pagination', () => {
  it('reconciles aggregate totals and ranking', async () => {
    const daily = await query('07-aggregations/daily');
    expect(daily.reduce((n, row) => n + Number(row.total), 0)).toBe(
      options.bookings,
    );
    const running = await query('07-aggregations/running-total');
    const paid = (await query('07-aggregations/payment-status')).find(
      (row) => row.status === 'paid',
    );
    expect(running.at(-1)?.running_total).toBe(paid?.amount);
    const ranks = await query('07-aggregations/ranking');
    expect(ranks[0].rank).toBe('1');
    expect(
      ranks.every(
        (row, i) => i === 0 || Number(row.total) <= Number(ranks[i - 1].total),
      ),
    ).toBe(true);
  });

  it('matches keyset to increasing offsets, including deliberate timestamp ties', async () => {
    await transaction(
      client,
      async () => {
        await client.query(`
        UPDATE bookings SET start_time = TIMESTAMPTZ '2030-01-01 00:00:00.123456 UTC',
          end_time = TIMESTAMPTZ '2030-01-02 UTC' WHERE id BETWEEN 1 AND 25
      `);
        await client.query(await exerciseSql('08-pagination/index'));
        const size = 19;
        const expected = await query('08-pagination/offset', [size * 3, 0]);
        const walked = [];
        let page = await query('08-pagination/offset', [size, 0]);
        for (let offset = 0; offset <= size * 2; offset += size) {
          expect(page).toEqual(
            await query('08-pagination/offset', [size, offset]),
          );
          walked.push(...page);
          const cursor = page.at(-1)!;
          page = await query('08-pagination/keyset', [
            cursor.cursor_time,
            cursor.id,
            size,
          ]);
        }
        expect(walked).toEqual(expected);
        for (const offset of [100, 1000, 9000, 9990, options.bookings]) {
          const [cursor] = await query('08-pagination/offset', [1, offset - 1]);
          expect(
            await query('08-pagination/keyset', [
              cursor.cursor_time,
              cursor.id,
              size,
            ]),
          ).toEqual(await query('08-pagination/offset', [size, offset]));
        }
      },
      true,
    );
  });
});

describe('N+1', () => {
  it('produces identical results with 101, one and two statements', async () => {
    const run = await loadNPlusOne();
    const naive = await run(client, 'naive', 100);
    expect(naive.queries).toBe(101);
    expect(await run(client, 'join', 100)).toEqual({
      rows: naive.rows,
      queries: 1,
    });
    expect(await run(client, 'batch', 100)).toEqual({
      rows: naive.rows,
      queries: 2,
    });
    expect(await run(client, 'batch', 0)).toEqual({ rows: [], queries: 1 });
  });
});

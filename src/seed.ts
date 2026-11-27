import type { Client } from 'pg';
import { init, lock, sql, transaction } from './db.ts';

export interface SeedOptions {
  bookings: number;
  seed: number;
  completed: number;
  confirmed: number;
}

export async function seed(
  client: Client,
  options: SeedOptions,
  progress = console.log,
) {
  const { bookings, seed, completed, confirmed } = options;
  if (
    !Number.isSafeInteger(bookings) ||
    bookings < 1 ||
    bookings > 10_000_000 ||
    !Number.isSafeInteger(seed) ||
    !Number.isInteger(completed) ||
    !Number.isInteger(confirmed) ||
    completed < 0 ||
    confirmed < 0 ||
    completed + confirmed > 100
  ) {
    throw new Error('Invalid seed options');
  }
  const [dimensions, users, bookingsSql, payments] = await Promise.all(
    ['dimensions', 'users', 'bookings', 'payments'].map((name) =>
      sql('database/seed/' + name + '.sql'),
    ),
  );
  const activeUsers = Math.max(1, Math.ceil(bookings / 5));
  await lock(client);
  try {
    await transaction(client, async () => {
      await init(client, true);
      await client.query(dimensions);
      await client.query(users, [activeUsers + Math.ceil(activeUsers / 10)]);
      for (let from = 1; from <= bookings; from += 50_000) {
        const to = Math.min(from + 49_999, bookings);
        await client.query(bookingsSql, [
          from,
          to,
          seed,
          activeUsers,
          completed,
          confirmed,
        ]);
        await client.query(payments, [from, to]);
        progress('Loaded ' + to + '/' + bookings + ' bookings');
      }
      for (const table of [
        'users',
        'service_providers',
        'technicians',
        'services',
        'bookings',
        'payments',
      ]) {
        await client.query('ANALYZE lab.' + table);
      }
    });
  } finally {
    await client.query('SELECT pg_advisory_unlock(4815320)');
  }
}

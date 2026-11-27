import type { Client } from 'pg';
import { sql } from './db.ts';

export type Strategy = 'naive' | 'batch' | 'join';

export async function loadNPlusOne() {
  const statements = await Promise.all(
    ['bookings', 'user', 'batch', 'join'].map((name) =>
      sql('sql/09-n-plus-one/' + name + '.sql'),
    ),
  );
  const [bookings, user, batch, join] = statements;
  return async (client: Client, strategy: Strategy, limit: number) => {
    let queries = 0;
    async function run<T extends Record<string, unknown>>(
      statement: string,
      values: unknown[],
    ) {
      queries++;
      return (await client.query<T>(statement, values)).rows;
    }
    type Booking = { id: number; user_id: number };
    type User = { id: number; full_name: string };
    if (strategy === 'join') {
      const rows = await run<Booking & Pick<User, 'full_name'>>(join, [limit]);
      return { rows, queries };
    }

    const parents = await run<Booking>(bookings, [limit]);
    const rows: (Booking & Pick<User, 'full_name'>)[] = [];
    if (strategy === 'batch' && parents.length) {
      const ids = [...new Set(parents.map(({ user_id }) => user_id))];
      const users = new Map(
        (await run<User>(batch, [ids])).map((row) => [row.id, row.full_name]),
      );
      for (const booking of parents)
        rows.push({ ...booking, full_name: users.get(booking.user_id)! });
    } else {
      for (const booking of parents) {
        const [related] = await run<User>(user, [booking.user_id]);
        rows.push({ ...booking, full_name: related.full_name });
      }
    }
    return { rows, queries };
  };
}

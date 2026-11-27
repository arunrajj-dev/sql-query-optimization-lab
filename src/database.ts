import { connect, init, lock, sql, transaction } from './db.ts';
import { seed } from './seed.ts';

const [command, selection = process.env.LAB_DATASET ?? 'small'] =
  process.argv.slice(2);
if (!['migrate', 'reset', 'seed'].includes(command))
  throw new Error('Use migrate, reset or seed');
const client = await connect();
try {
  if (command === 'seed') {
    const config = JSON.parse(await sql('database/seed/seed-config.json'));
    await seed(client, {
      bookings: Object.hasOwn(config.sizes, selection)
        ? config.sizes[selection]
        : Number(selection),
      seed: Number(process.env.LAB_SEED ?? config.seed),
      completed: Number(process.env.LAB_COMPLETED ?? config.completed),
      confirmed: Number(process.env.LAB_CONFIRMED ?? config.confirmed),
    });
  } else {
    await lock(client);
    await transaction(client, () => init(client, command === 'reset'));
  }
} finally {
  await client.end();
}

import { readdir } from 'node:fs/promises';
import { connect, lock, sql, transaction } from './db.ts';

const [name, ...args] = process.argv.slice(2);
const root = new URL('../sql/', import.meta.url);
const modules = await readdir(root);
const paths = (
  await Promise.all(
    modules.map(async (module) =>
      (await readdir(new URL(module + '/', root))).map(
        (file) => module + '/' + file,
      ),
    ),
  )
)
  .flat()
  .filter((path) => path.endsWith('.sql'))
  .sort();
if (!name || name === 'list') {
  console.log(paths.join('\n'));
} else {
  const file = name + (name.endsWith('.sql') ? '' : '.sql');
  if (!paths.includes(file))
    throw new Error('Unknown exercise. Run npm run exercise -- list');
  const client = await connect();
  try {
    await lock(client);
    const statement = await sql('sql/' + file);
    const query = () =>
      args.length ? client.query(statement, args) : client.query(statement);
    const isWriteDemo =
      /^11-index-tradeoffs\/(insert|update|delete|delete-bookings)\.sql$/.test(
        file,
      );
    const result = isWriteDemo
      ? await transaction(
          client,
          async () => {
            if (file.endsWith('/delete-bookings.sql')) {
              await client.query(
                await sql('sql/11-index-tradeoffs/delete.sql'),
              );
            }
            return query();
          },
          true,
        )
      : await query();
    for (const entry of Array.isArray(result) ? result : [result]) {
      if (entry.fields[0]?.name === 'QUERY PLAN') {
        console.log(
          entry.rows
            .map((row: { 'QUERY PLAN': string }) => row['QUERY PLAN'])
            .join('\n'),
        );
      } else {
        console.log(entry.command + ': ' + (entry.rowCount ?? 0));
        console.table(entry.rows.slice(0, 20));
      }
    }
  } finally {
    await client.end();
  }
}

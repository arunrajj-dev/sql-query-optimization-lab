import { readFile } from 'node:fs/promises';
import pg from 'pg';
import type { Client } from 'pg';

export function sql(path: string) {
  return readFile(new URL('../' + path, import.meta.url), 'utf8');
}

export async function connect(test = false) {
  const database = test ? 'optimization_lab_test' : 'optimization_lab';
  const port = Number(process.env.LAB_PORT ?? 55432);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) {
    throw new Error('LAB_PORT must be an integer between 1024 and 65535');
  }
  const client = new pg.Client({
    host: '127.0.0.1',
    user: 'lab',
    database,
    port,
    password: process.env.LAB_PASSWORD,
    connectionTimeoutMillis: 4000,
    statement_timeout: 120000,
  });
  try {
    await client.connect();
    const { rows } = await client.query(
      "SELECT current_database() AS db, purpose FROM lab_guard.instance WHERE purpose = 'sql-query-optimization-lab-v1'",
    );
    if (rows.length !== 1 || rows[0].db !== database)
      throw new Error('Lab marker mismatch');
    await client.query(
      "SET search_path = lab, pg_catalog; SET TIME ZONE 'UTC'",
    );
    return client;
  } catch (error) {
    await client.end();
    throw error;
  }
}

export async function transaction<T>(
  client: Client,
  work: () => Promise<T>,
  rollback = false,
) {
  await client.query('BEGIN');
  try {
    const result = await work();
    await client.query(rollback ? 'ROLLBACK' : 'COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
}

export async function init(client: Client, reset = false) {
  if (reset) await client.query(await sql('database/reset/reset.sql'));
  else await client.query('CREATE SCHEMA IF NOT EXISTS lab');
  await client.query(await sql('database/migrations/001_initial_schema.sql'));
}

export async function lock(client: Client) {
  await client.query('SELECT pg_advisory_lock(4815320)');
}

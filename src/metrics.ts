import type { Client } from 'pg';

export function summarize(values: number[]) {
  if (!values.length) throw new Error('At least one sample is required');
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  return { median, p95: sorted[Math.ceil(sorted.length * 0.95) - 1] };
}

export interface PlanNode {
  'Node Type': string;
  'Plan Rows': number;
  'Actual Rows': number;
  'Actual Loops': number;
  'Shared Hit Blocks': number;
  'Shared Read Blocks': number;
  Plans?: PlanNode[];
}

export interface Explain {
  Plan: PlanNode;
  'Planning Time': number;
  'Execution Time': number;
}

export async function explain(
  client: Client,
  statement: string,
  params: unknown[],
) {
  const result = await client.query<{ 'QUERY PLAN': Explain[] }>(
    'EXPLAIN (ANALYZE, BUFFERS, TIMING OFF, FORMAT JSON) ' + statement,
    params,
  );
  return result.rows[0]['QUERY PLAN'][0];
}

export function toCsv(rows: Record<string, unknown>[]) {
  if (!rows.length) throw new Error('At least one result is required');
  const columns = Object.keys(rows[0]);
  const lines = rows.map((row) =>
    columns
      .map(
        (column) => '"' + String(row[column] ?? '').replaceAll('"', '""') + '"',
      )
      .join(','),
  );
  return [columns.join(','), ...lines].join('\n') + '\n';
}

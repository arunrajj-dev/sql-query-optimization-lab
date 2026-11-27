import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { toCsv } from './metrics.ts';

export async function exportResults(
  output: string,
  prefix: string,
  report: object,
  rows: Record<string, unknown>[],
) {
  await mkdir(output, { recursive: true });
  await Promise.all([
    writeFile(
      join(output, prefix + '.json'),
      JSON.stringify(report, null, 2) + '\n',
    ),
    writeFile(join(output, prefix + '.csv'), toCsv(rows)),
  ]);
}

import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { exportResults } from '../src/export.ts';
import { summarize, toCsv } from '../src/metrics.ts';

it('calculates median and nearest-rank p95 without changing the samples', () => {
  const samples = [21, 1, 3, 2];
  expect(summarize(samples)).toEqual({ median: 2.5, p95: 21 });
  expect(samples).toEqual([21, 1, 3, 2]);
  expect(summarize(Array.from({ length: 20 }, (_, i) => i + 1))).toEqual({
    median: 10.5,
    p95: 19,
  });
  expect(() => summarize([])).toThrow();
});

it('exports a JSON report and a matching CSV summary', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'sql-lab-export-'));
  try {
    const rows = [{ variant: 'baseline', client_median_ms: 2.25 }];
    const report = { meta: { runs: 4 }, results: rows };
    await exportResults(directory, 'demo', report, rows);
    expect(
      JSON.parse(await readFile(join(directory, 'demo.json'), 'utf8')),
    ).toEqual(report);
    expect(await readFile(join(directory, 'demo.csv'), 'utf8')).toBe(
      'variant,client_median_ms\n"baseline","2.25"\n',
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

it('preserves quoted commas, newlines and empty metrics in CSV', () => {
  expect(
    toCsv([
      { name: 'two,"words"\n', ms: undefined },
      { name: 'single', ms: 3 },
    ]),
  ).toBe('name,ms\n"two,""words""\n",""\n"single","3"\n');
});

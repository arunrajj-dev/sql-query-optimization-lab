import { sql } from './db.ts';

const technician = '04-composite-indexes/technician-range';
const active = '05-partial-covering-indexes/confirmed';
const revenue = '06-joins/provider-revenue';
const btree = '03-btree-indexes/indexes';
const writeIndexes = '11-index-tradeoffs/write-indexes';

export interface Variant {
  label: string;
  statement: string;
  setup?: string;
  before?: string;
  write?: boolean;
}

function pair(statement: string, setup: string): Variant[] {
  return [
    { label: 'baseline', statement },
    { label: 'indexed', statement, setup },
  ];
}

export const experiments: Record<string, Variant[]> = {
  email: pair(
    '05-partial-covering-indexes/email',
    '05-partial-covering-indexes/expression-index',
  ),
  technician: [
    { label: 'baseline', statement: technician },
    {
      label: 'separate',
      statement: technician,
      setup: '04-composite-indexes/separate-keys',
    },
    {
      label: 'two-columns',
      statement: technician,
      setup: '04-composite-indexes/two-keys',
    },
    {
      label: 'three-columns',
      statement: technician,
      setup: '04-composite-indexes/three-keys',
    },
  ],
  confirmed: pair(active, '05-partial-covering-indexes/covering-index'),
  revenue: [
    ...pair(revenue, '06-joins/revenue-index'),
    {
      label: 'preaggregated',
      statement: revenue + '-preaggregate',
      setup: '06-joins/revenue-index',
    },
  ],
  history: pair('06-joins/booking-history', '06-joins/indexes'),
  payments: pair('06-joins/payments', '06-joins/indexes'),
  'rare-status': pair('03-btree-indexes/rare-status', btree),
  'common-status': pair('03-btree-indexes/common-status', btree),
  'time-range': pair('03-btree-indexes/time-range', btree),
  pagination: [
    { label: 'baseline-offset', statement: '08-pagination/offset' },
    {
      label: 'indexed-offset',
      statement: '08-pagination/offset',
      setup: '08-pagination/index',
    },
    {
      label: 'indexed-keyset',
      statement: '08-pagination/keyset',
      setup: '08-pagination/index',
    },
  ],
  insert: pair('11-index-tradeoffs/insert', writeIndexes).map((variant) => ({
    ...variant,
    write: true,
  })),
  update: pair('11-index-tradeoffs/update', writeIndexes).map((variant) => ({
    ...variant,
    write: true,
  })),
  delete: pair('11-index-tradeoffs/delete-bookings', writeIndexes).map(
    (variant) => ({
      ...variant,
      write: true,
      before: '11-index-tradeoffs/delete',
    }),
  ),
};

export function exerciseSql(name: string) {
  return sql('sql/' + name + '.sql');
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resorts, tourHref } from '../src/lib/egypt-search.ts';
import { readTourFilters } from '../src/lib/tour-filters.ts';

test('both article links preserve the exact family, resort, seven nights, plan and budget', () => {
  for (const [index, resort] of resorts.entries()) {
    const meal = index ? 'HB' : 'AI';
    const url = new URL(tourHref('2027-01-30', resort, 125000, meal), 'https://motrip.ru');
    assert.equal(url.origin + url.pathname, 'https://motrip.ru/tours');
    assert.deepEqual(Object.fromEntries(url.searchParams), {
      fromCity: 'Moscow',
      toCity: index ? 'Sharm el-Sheikh' : 'Hurghada',
      toCountry: 'EG',
      startDateFrom: '30.01.2027',
      startDateTill: '30.01.2027',
      endDateFrom: '06.02.2027',
      endDateTill: '06.02.2027',
      adults: '2',
      kids: '1',
      kidsAges: '8',
      searchType: 'package',
      priceMax: '125000',
      meal,
    });
    assert.deepEqual(readTourFilters(url.searchParams), { priceMax: 125000, meals: [meal] });
  }
});

test('the published CSV reproduces the chart and the family budget comparison', () => {
  const csv = readFileSync(new URL('../public/research/egypt-2026-12-16.csv', import.meta.url), 'utf8');
  const rows = csv
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((row) => row.split(';'));
  assert.equal(rows.length, 119);
  for (const row of rows) {
    assert.equal(row.length, 5);
    assert.equal(+row[3] - Number(row[2]), +row[4]);
  }
  const median = (values) => {
    const v = values.sort((a, b) => a - b);
    return Math.round((v[Math.floor((v.length - 1) / 2)] + v[Math.floor(v.length / 2)]) / 2);
  };
  const summary = resorts.map(({ name }) => {
    const group = rows.filter((r) => r[0] === name);
    return [
      group.length,
      group.filter((r) => +r[3] <= 150000).length,
      ...[2, 3, 4].map((i) => median(group.map((r) => +r[i]))),
    ];
  });
  assert.deepEqual(summary, [
    [68, 38, 113954, 146065, 31398],
    [51, 6, 133622, 172156, 38535],
  ]);
});

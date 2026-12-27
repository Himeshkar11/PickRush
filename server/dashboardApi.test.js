import test from 'node:test';
import assert from 'node:assert/strict';
import { dashboardDateRange, dashboardMonthRange } from './dashboardApi.js';

test('dashboard date ranges use inclusive Asia/Kolkata calendar days', () => {
  const { start, end } = dashboardDateRange('2026-04-01', '2026-04-01');
  assert.equal(start.toISOString(), '2026-03-31T18:30:00.000Z');
  assert.equal(end.toISOString(), '2026-04-01T18:30:00.000Z');
});

test('dashboard date ranges reject invalid and reversed dates', () => {
  assert.throws(() => dashboardDateRange('2026-02-30', '2026-03-01'), /valid from and to dates/);
  assert.throws(() => dashboardDateRange('2026-04-02', '2026-04-01'), /must not be after/);
});

test('calendar month range spans the requested month in Asia/Kolkata', () => {
  const { start, end } = dashboardMonthRange('2026-02');
  assert.equal(start.toISOString(), '2026-01-31T18:30:00.000Z');
  assert.equal(end.toISOString(), '2026-02-28T18:30:00.000Z');
  assert.throws(() => dashboardMonthRange('2026-13'), /month in YYYY-MM/);
});

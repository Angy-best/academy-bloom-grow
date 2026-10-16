import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

function databaseScalar(sql: string) {
  const output = execFileSync('lovable', ['supabase', 'query', `SELECT (${sql})::text AS actual`, '--json'], { encoding: 'utf8' });
  const match = output.match(/"actual"\s*:\s*"([^"]+)"/);
  if (!match) throw new Error(`No scalar result: ${output}`);
  return match[1];
}

describe('47 automatic / 3 manual examination marking (database)', () => {
  it('scales exactly 40 one-mark answers over 47 to 74.89%', () => {
    expect(databaseScalar('public.scaled_47_score(40,0)')).toBe('74.89');
  });
  it('caps the automatic section at exactly 88%', () => {
    expect(databaseScalar('public.scaled_47_score(47,0)')).toBe('88.00');
  });
  it.each([48, 49, 50])('question %i awards 4 percentage points for its 2 manual marks', () => {
    expect(databaseScalar('public.scaled_47_score(0,2)')).toBe('4.00');
  });
  it('six manual marks make the maximum exactly 100%', () => {
    expect(databaseScalar('public.scaled_47_score(47,6)')).toBe('100.00');
  });
  it('does not permit scores above 100%', () => {
    expect(databaseScalar('public.scaled_47_score(48,7)')).toBe('100.00');
  });
  it('gives each of the first 47 questions only one raw mark in snapshot scoring', () => {
    expect(databaseScalar(`public.score_47_snapshot(
      (SELECT jsonb_agg(CASE WHEN i<=47 THEN jsonb_build_object('qtype','single','correct_index',0) ELSE jsonb_build_object('qtype','open') END ORDER BY i) FROM generate_series(1,50) i),
      ARRAY(SELECT CASE WHEN i<=40 THEN 0 ELSE -1 END FROM generate_series(1,50) i),array_fill(''::text,ARRAY[50]),0)`)).toBe('74.89');
  });
  it('keeps partial multi-select marks as exact fractions until final rounding', () => {
    expect(databaseScalar(`public.score_47_snapshot(
      (SELECT jsonb_agg(CASE WHEN i=1 THEN jsonb_build_object('qtype','multiple','options',jsonb_build_array('a','b','c'),'correct_mask',7) WHEN i<=47 THEN jsonb_build_object('qtype','single','correct_index',0) ELSE jsonb_build_object('qtype','open') END ORDER BY i) FROM generate_series(1,50) i),
      ARRAY(SELECT CASE WHEN i=1 THEN 3 WHEN i<=47 THEN 0 ELSE -1 END FROM generate_series(1,50) i),array_fill(''::text,ARRAY[50]),0)`)).toBe('87.38');
  });
});
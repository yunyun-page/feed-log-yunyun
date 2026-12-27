import { describe, expect, it } from 'vitest';
import {
  estimateReadingMinutes,
  formatCompactCount,
  formatDotDate,
  formatFullDateTime,
} from '../src/utils/format.ts';

describe('formatCompactCount', () => {
  it('compacts thousands and ten-thousands', () => {
    expect(formatCompactCount(0)).toBe('0');
    expect(formatCompactCount(999)).toBe('999');
    expect(formatCompactCount(1000)).toBe('1K');
    expect(formatCompactCount(1500)).toBe('1.5K');
    expect(formatCompactCount(10000)).toBe('1만');
    expect(formatCompactCount(12345)).toBe('1.2만');
  });
});

describe('formatDotDate / estimateReadingMinutes', () => {
  it('renders dot-separated dates and empty string for invalid input', () => {
    expect(formatDotDate('2026-12-14T09:00:00.000Z')).toMatch(/^2026\.12\.(13|14)$/);
    expect(formatDotDate('not-a-date')).toBe('');
  });

  it('estimates at least one minute and scales with body length', () => {
    expect(estimateReadingMinutes('짧은 메모')).toBe(1);
    expect(estimateReadingMinutes('가'.repeat(400))).toBe(1);
    expect(estimateReadingMinutes('가'.repeat(401))).toBe(2);
    expect(estimateReadingMinutes('가 '.repeat(500))).toBe(2);
  });
});

describe('formatFullDateTime', () => {
  it('falls back to raw input for invalid dates', () => {
    expect(formatFullDateTime('invalid')).toBe('invalid');
    const formatted = formatFullDateTime('2026-11-25T12:00:00.000Z');
    expect(formatted).toMatch(/2026년\s*11월/);
    expect(formatted).not.toBe('2026-11-25T12:00:00.000Z');
  });
});

import { describe, expect, it } from 'vitest';
import { formatHours } from '../../src/core/duration';

describe('formatHours', () => {
  it.each([
    [11 + 14 / 60, '11h 14m'],
    [3, '3h'],
    [0.5, '30m'],
    [0.001, '< 1m'],
    [1.9999, '2h'],
    [-1, '–'],
    [Number.NaN, '–'],
  ])('formats %f as %s', (input, expected) => {
    expect(formatHours(input)).toBe(expected);
  });
});

import { describe, expect, it } from 'vitest';
import { meetsMinimum, minimumFromRange } from './requirements.ts';

describe('minimumFromRange', () => {
  it('reads a >= range', () => {
    expect(minimumFromRange('>=24.15.0')).toBe('24.15.0');
  });

  it('rejects other ranges', () => {
    expect(() => minimumFromRange('^24.0.0')).toThrow(/Unsupported/);
  });
});

describe('meetsMinimum', () => {
  it('accepts equal and newer', () => {
    expect(meetsMinimum('24.15.0', '24.15.0')).toBe(true);
    expect(meetsMinimum('v26.1.0', '24.15.0')).toBe(true);
  });

  it('rejects older', () => {
    expect(meetsMinimum('24.14.9', '24.15.0')).toBe(false);
  });
});

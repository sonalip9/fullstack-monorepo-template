import { describe, expect, it } from 'vitest';
import { compareVersions, parseVersion } from './version.ts';

describe('parseVersion', () => {
  it('reads major, minor and patch', () => {
    expect(parseVersion('0.7.12')).toEqual([0, 7, 12]);
  });

  it.each(['1.2', 'v1.2.3', '1.2.3-beta.1', ''])('rejects %j', (text) => {
    expect(() => parseVersion(text)).toThrow(/not a version/);
  });
});

describe('compareVersions', () => {
  it('orders numerically, not as text', () => {
    expect(compareVersions('0.10.0', '0.9.0')).toBeGreaterThan(0);
    expect(compareVersions('0.9.0', '0.10.0')).toBeLessThan(0);
    expect(compareVersions('1.0.0', '1.0.0')).toBe(0);
  });
});

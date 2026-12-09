import { describe, expect, it } from 'vitest';
import { parseState, serializeState } from './state.ts';

const state = { version: '0.7.0', scope: '@acme', applied: ['a'] };

describe('state', () => {
  it('round-trips', () => {
    expect(parseState(serializeState(state))).toEqual(state);
  });

  it('ends with a newline', () => {
    expect(serializeState(state).endsWith('}\n')).toBe(true);
  });

  it.each([
    ['not json', /valid JSON/],
    ['{}', /"version"/],
    ['{"version":"x","scope":"@a","applied":[]}', /not a version/],
    ['{"version":"1.0.0","applied":[]}', /"scope"/],
    ['{"version":"1.0.0","scope":"@a","applied":[1]}', /"applied"/],
  ])('rejects %s', (text, message) => {
    expect(() => parseState(text)).toThrow(message);
  });
});

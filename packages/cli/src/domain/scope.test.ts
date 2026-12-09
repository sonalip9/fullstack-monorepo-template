import { describe, expect, it } from 'vitest';
import { isValidScope, replaceScope } from './scope.ts';

describe('isValidScope', () => {
  it.each(['@acme', '@my-org', '@a.b_c1'])('accepts %s', (scope) => {
    expect(isValidScope(scope)).toBe(true);
  });

  it.each(['acme', '@', '@Acme', '@acme/', '@-x'])('rejects %s', (scope) => {
    expect(isValidScope(scope)).toBe(false);
  });
});

describe('replaceScope', () => {
  it('replaces every package reference', () => {
    const text = '"@template/api" and @template/ui';
    expect(replaceScope(text, '@template', '@acme')).toBe('"@acme/api" and @acme/ui');
  });

  it('leaves text without a slash alone', () => {
    expect(replaceScope('the @template name', '@template', '@acme')).toBe('the @template name');
  });
});

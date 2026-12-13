import { describe, expect, it } from 'vitest';
import { resolveCommand } from './command.ts';

describe('resolveCommand', () => {
  it('reads a known command and its folder', () => {
    expect(resolveCommand(['init', 'my-app'], false)).toEqual({
      command: 'init',
      target: 'my-app',
    });
    expect(resolveCommand(['status'], true)).toEqual({ command: 'status', target: undefined });
  });

  it('treats a lone folder as init when run as `npm create` (published)', () => {
    expect(resolveCommand(['my-app'], true)).toEqual({ command: 'init', target: 'my-app' });
  });

  it('does not guess inside a repository: an unknown word stays unknown', () => {
    expect(resolveCommand(['my-app'], false)).toEqual({ command: 'my-app', target: undefined });
  });

  it('has no command when nothing was given', () => {
    expect(resolveCommand([], true)).toEqual({ command: undefined, target: undefined });
  });
});

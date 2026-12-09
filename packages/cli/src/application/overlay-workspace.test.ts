import { expect, it } from 'vitest';
import { MemoryWorkspace } from '../testing/fakes.ts';
import { OverlayWorkspace } from './overlay-workspace.ts';

it('keeps writes in memory and leaves the real workspace alone', async () => {
  const real = new MemoryWorkspace({ 'a.txt': 'one' });
  const overlay = new OverlayWorkspace(real);

  await overlay.write('a.txt', 'two');
  await overlay.write('b.txt', 'new');

  expect(await overlay.read('a.txt')).toBe('two');
  expect(await overlay.exists('b.txt')).toBe(true);
  expect(await overlay.listTextFiles()).toEqual(['a.txt', 'b.txt']);
  expect(overlay.changedPaths).toEqual(['a.txt', 'b.txt']);
  expect(real.files.get('a.txt')).toBe('one');
  expect(real.files.has('b.txt')).toBe(false);
});

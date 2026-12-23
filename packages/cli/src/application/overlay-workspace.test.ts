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

it('hides removed files without removing them from the real workspace', async () => {
  const real = new MemoryWorkspace({ 'a.txt': 'one', 'b.txt': 'two' });
  const overlay = new OverlayWorkspace(real);

  await overlay.remove('a.txt');

  expect(await overlay.exists('a.txt')).toBe(false);
  await expect(overlay.read('a.txt')).rejects.toThrow('a.txt');
  expect(await overlay.listTextFiles()).toEqual(['b.txt']);
  expect(overlay.changedPaths).toEqual(['a.txt']);
  expect(real.files.has('a.txt')).toBe(true);

  await overlay.write('a.txt', 'again');
  expect(await overlay.read('a.txt')).toBe('again');
});

import { describe, expect, it } from 'vitest';
import { planUpgrade, UNRELEASED, type Migration } from './migration.ts';

const migration = (id: string, version: string): Migration => ({
  id,
  version,
  description: id,
  run: () => Promise.resolve(),
});

const all = [
  migration('c-late', '0.9.0'),
  migration('a-old', '0.7.0'),
  migration('b-mid', '0.8.0'),
  migration('b2-mid', '0.8.0'),
];

const ids = (plan: Migration[]) => plan.map((m) => m.id);

describe('planUpgrade', () => {
  it('takes migrations newer than current, up to target, oldest first', () => {
    const plan = planUpgrade(all, { current: '0.7.0', target: '0.8.0', applied: [] });
    expect(ids(plan)).toEqual(['b-mid', 'b2-mid']);
  });

  it('skips migrations already applied', () => {
    const plan = planUpgrade(all, { current: '0.7.0', target: '0.9.0', applied: ['b-mid'] });
    expect(ids(plan)).toEqual(['b2-mid', 'c-late']);
  });

  it('is empty when already at the target', () => {
    expect(planUpgrade(all, { current: '0.9.0', target: '0.9.0', applied: [] })).toEqual([]);
  });

  it('refuses to downgrade', () => {
    expect(() => planUpgrade(all, { current: '0.9.0', target: '0.8.0', applied: [] })).toThrow(
      /downgrade/,
    );
  });

  it('refuses duplicate ids', () => {
    const dupes = [migration('x', '0.8.0'), migration('x', '0.9.0')];
    expect(() => planUpgrade(dupes, { current: '0.7.0', target: '0.9.0', applied: [] })).toThrow(
      /Duplicate/,
    );
  });
});

describe('unreleased migrations', () => {
  it('are never planned, because their release is not known yet', () => {
    const wip = migration('wip', UNRELEASED);
    const plan = planUpgrade([wip, migration('a-old', '0.8.0')], {
      current: '0.7.0',
      target: '9.9.9',
      applied: [],
    });
    expect(ids(plan)).toEqual(['a-old']);
  });
});

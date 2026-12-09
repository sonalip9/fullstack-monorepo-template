import { compareVersions } from './version.ts';

/** Reads the minimum from an `engines` range such as ">=24.15.0". */
export function minimumFromRange(range: string): string {
  const match = /^>=\s*(\d+\.\d+\.\d+)$/.exec(range.trim());
  if (!match) throw new Error(`Unsupported engines range "${range}". Use ">=x.y.z".`);
  return match[1] as string;
}

export function meetsMinimum(actual: string, minimum: string): boolean {
  return compareVersions(actual.replace(/^v/, ''), minimum) >= 0;
}

const VERSION = /^(\d+)\.(\d+)\.(\d+)$/;

export function parseVersion(text: string): [number, number, number] {
  const match = VERSION.exec(text);
  if (!match) throw new Error(`"${text}" is not a version like 1.2.3`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

/** Negative when a < b, zero when equal, positive when a > b. */
export function compareVersions(a: string, b: string): number {
  const left = parseVersion(a);
  const right = parseVersion(b);
  for (let i = 0; i < 3; i += 1) {
    const diff = (left[i] as number) - (right[i] as number);
    if (diff !== 0) return diff;
  }
  return 0;
}

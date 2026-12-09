const SCOPE = /^@[a-z0-9][a-z0-9._-]*$/;

export function isValidScope(scope: string): boolean {
  return SCOPE.test(scope);
}

/** Replaces `from/` with `to/`. The trailing slash keeps "@template" prose alone. */
export function replaceScope(text: string, from: string, to: string): string {
  return text.replaceAll(`${from}/`, `${to}/`);
}

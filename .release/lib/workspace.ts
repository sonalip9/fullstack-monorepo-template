import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** The `packages:` globs of pnpm-workspace.yaml. Handles the flat `dir/*` shape this repository uses. */
export function workspacePatterns(yaml: string): string[] {
  const patterns: string[] = [];
  let inPackages = false;
  for (const line of yaml.split('\n')) {
    if (/^packages:\s*$/.test(line)) inPackages = true;
    else if (/^\S/.test(line)) inPackages = false;
    else if (inPackages) {
      const match = /^\s*-\s*['"]?([^'"\s]+)['"]?\s*$/.exec(line);
      if (match) patterns.push(match[1] as string);
    }
  }
  return patterns;
}

/** Root-relative paths of the root package.json and every workspace package.json. */
export function manifestPaths(root: string): string[] {
  const found = ['package.json'];
  const yaml = readFileSync(join(root, 'pnpm-workspace.yaml'), 'utf8');
  for (const pattern of workspacePatterns(yaml)) {
    if (!pattern.endsWith('/*'))
      throw new Error(`Unsupported workspace pattern "${pattern}". Use "dir/*".`);
    const parent = pattern.slice(0, -2);
    const dirs = existsSync(join(root, parent)) ? readdirSync(join(root, parent)).sort() : [];
    for (const dir of dirs) {
      const manifest = `${parent}/${dir}/package.json`;
      if (existsSync(join(root, manifest))) found.push(manifest);
    }
  }
  return found;
}

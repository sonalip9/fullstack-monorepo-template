import type { Shell, Workspace } from '../ports.ts';

/**
 * The files that only serve the template repository: `export-ignore` in .gitattributes keeps them
 * out of `git archive`, so `init` never copies them, but GitHub's "Use this template" button does.
 * A file is matched by its content too, so a file of yours with the same name is left alone.
 */

const TEMPLATE = 'sonalip9/fullstack-monorepo-template';

/** The template's name under any owner, because a contributor's fork keeps it. */
const TEMPLATE_ORIGIN = /[:/]fullstack-monorepo-template(\.git)?\/?$/i;

const FILES: Readonly<Record<string, (text: string) => boolean>> = {
  '.github/workflows/release.yml': (text) => text.includes('.release/run.ts'),
  '.github/workflows/release-tooling.yml': (text) => text.includes('.release'),
  'docs/publishing.md': (text) => text.includes('@sonalip9/create-fullstack-monorepo'),
  // Only while every GitHub link is the template's: your own releases make it your changelog.
  'CHANGELOG.md': (text) => {
    const repositories = [...text.matchAll(/github\.com\/([\w.-]+\/[\w.-]+)/g)].map((m) => m[1]);
    return repositories.length > 0 && repositories.every((name) => name === TEMPLATE);
  },
};

const ATTRIBUTES = [
  '.release',
  '.gitattributes',
  'CHANGELOG.md',
  '.github/workflows/release.yml',
  '.github/workflows/release-tooling.yml',
  'docs/publishing.md',
].map((path) => `${path} export-ignore`);

/**
 * True when `origin` is the template repository or a fork of it. Other remotes do not count:
 * a repository made from the template adds it as a remote to take updates.
 */
export async function isTemplateRepository(shell: Shell): Promise<boolean> {
  // Prints nothing without an origin, where `git remote get-url` would print an error.
  const { stdout } = await shell.run('git', ['config', '--get', 'remote.origin.url'], {
    capture: true,
  });
  return TEMPLATE_ORIGIN.test(stdout.trim());
}

/** The template-only files that are still there, sorted. */
export async function findTemplateOnlyFiles(workspace: Workspace): Promise<string[]> {
  const found: string[] = [];
  const all = await workspace.listTextFiles();
  const manifest = '.release/package.json';
  if (all.includes(manifest) && (await workspace.read(manifest)).includes('"release-tooling"')) {
    found.push(...all.filter((path) => path.startsWith('.release/')));
  }
  for (const [path, isTemplates] of Object.entries(FILES)) {
    if (all.includes(path) && isTemplates(await workspace.read(path))) found.push(path);
  }
  if (all.includes('.gitattributes')) {
    const lines = (await workspace.read('.gitattributes')).split('\n');
    if (lines.some((line) => ATTRIBUTES.includes(line))) found.push('.gitattributes');
  }
  return found.sort();
}

/** Removes them, and returns what it touched. Safe to run again. */
export async function removeTemplateOnlyFiles(workspace: Workspace): Promise<string[]> {
  const found = await findTemplateOnlyFiles(workspace);
  for (const path of found) {
    if (path !== '.gitattributes') {
      await workspace.remove(path);
      continue;
    }
    // Keep any attribute of your own.
    const kept = (await workspace.read(path))
      .split('\n')
      .filter((line) => !ATTRIBUTES.includes(line))
      .join('\n');
    if (kept.trim()) await workspace.write(path, kept);
    else await workspace.remove(path);
  }
  return found;
}

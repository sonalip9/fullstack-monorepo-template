import type { Shell, Workspace } from '../ports.ts';

/**
 * The files that only serve the template repository: `export-ignore` in .gitattributes keeps them
 * out of `git archive`, so `init` never copies them, but GitHub's "Use this template" button does.
 * A file is matched by its content too, so a file of yours with the same name is left alone.
 */

const TEMPLATE = 'sonalip9/fullstack-monorepo-template';

/** `git@host:owner/name` or `https://host/owner/name`, whatever the SSH host alias is. */
const TEMPLATE_REMOTE = new RegExp(`[:/]${TEMPLATE}(\\.git)?/?$`, 'i');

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

/** True in the template repository itself, or in a fork that tracks it as `upstream`. */
export async function isTemplateRepository(shell: Shell): Promise<boolean> {
  // One listing: asking for a missing remote by name prints an error.
  const { stdout } = await shell.run('git', ['remote', '-v'], { capture: true });
  return stdout.split('\n').some((line) => {
    const [name = '', url = ''] = line.split(/\s+/);
    return ['origin', 'upstream'].includes(name) && TEMPLATE_REMOTE.test(url);
  });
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

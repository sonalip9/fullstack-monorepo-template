import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { MemoryWorkspace, RecordingShell } from '../testing/fakes.ts';
import { templateOnlyRepo } from '../testing/template-only-repo.ts';
import { isTemplateRepository, removeTemplateOnlyFiles } from './template-only.ts';

const remaining = (workspace: MemoryWorkspace) => [...workspace.files.keys()].sort();

describe('removeTemplateOnlyFiles', () => {
  it('removes the release tooling and keeps everything else', async () => {
    const workspace = new MemoryWorkspace({
      ...templateOnlyRepo(),
      'README.md': 'mine',
      '.github/workflows/ci.yml': 'ci',
    });

    const removed = await removeTemplateOnlyFiles(workspace);

    expect(removed).toEqual(Object.keys(templateOnlyRepo()).sort());
    expect(remaining(workspace)).toEqual(['.github/workflows/ci.yml', 'README.md']);
  });

  it('does nothing on a second run', async () => {
    const workspace = new MemoryWorkspace(templateOnlyRepo());
    await removeTemplateOnlyFiles(workspace);
    expect(await removeTemplateOnlyFiles(workspace)).toEqual([]);
  });

  it('keeps files of the same name that are not the template’s', async () => {
    const own = {
      '.release/package.json': '{"name":"my-release"}',
      '.release/run.ts': 'x',
      '.github/workflows/release.yml': 'name: My release\n',
      '.github/workflows/release-tooling.yml': 'name: Mine\n',
      'docs/publishing.md': '# How I publish',
      'CHANGELOG.md': '## [1.0.0](https://github.com/acme/app/compare/v0.1.0...v1.0.0)',
      '.gitattributes': '*.png binary\n',
    };
    const workspace = new MemoryWorkspace(own);

    expect(await removeTemplateOnlyFiles(workspace)).toEqual([]);
    expect(Object.fromEntries(workspace.files)).toEqual(own);
  });

  it('keeps a changelog that has the repository’s own releases', async () => {
    const changelog = [
      '## [1.0.0](https://github.com/acme/app/compare/v0.7.0...v1.0.0)',
      '## [0.7.0](https://github.com/sonalip9/fullstack-monorepo-template/compare/v0.6.0...v0.7.0)',
    ].join('\n');
    const workspace = new MemoryWorkspace({ 'CHANGELOG.md': changelog });
    expect(await removeTemplateOnlyFiles(workspace)).toEqual([]);
  });

  it('takes only its own lines out of .gitattributes', async () => {
    const workspace = new MemoryWorkspace({
      '.gitattributes': '.release export-ignore\n*.png binary\nCHANGELOG.md export-ignore\n',
    });
    await removeTemplateOnlyFiles(workspace);
    expect(workspace.files.get('.gitattributes')).toBe('*.png binary\n');
  });
});

describe('isTemplateRepository', () => {
  const withRemote = (name: string, url: string) => {
    const shell = new RecordingShell();
    shell.patterns.push([/^git config/, { code: 1, stdout: '' }]);
    shell.results.set(`git config --get remote.${name}.url`, { code: 0, stdout: `${url}\n` });
    return shell;
  };

  it.each([
    'git@github.com:sonalip9/fullstack-monorepo-template.git',
    'https://github.com/sonalip9/fullstack-monorepo-template',
    'git@github-personal:sonalip9/fullstack-monorepo-template.git',
    // A contributor's fork keeps the name.
    'git@github.com:acme/fullstack-monorepo-template.git',
  ])('is true when origin is %s', async (url) => {
    expect(await isTemplateRepository(withRemote('origin', url))).toBe(true);
  });

  it.each([
    'git@github.com:acme/app.git',
    'https://github.com/acme/my-fullstack-monorepo-template.git',
    'https://github.com/acme/fullstack-monorepo-template-app.git',
  ])('is false when origin is %s', async (url) => {
    expect(await isTemplateRepository(withRemote('origin', url))).toBe(false);
  });

  it('ignores the other remotes, so pulling updates from the template changes nothing', async () => {
    const url = 'https://github.com/sonalip9/fullstack-monorepo-template.git';
    expect(await isTemplateRepository(withRemote('upstream', url))).toBe(false);
  });

  it('is false without a remote', async () => {
    expect(await isTemplateRepository(withRemote('other', 'x'))).toBe(false);
  });
});

// Only where the tooling still exists: the template repository, and a copy before `setup`.
const root = fileURLToPath(new URL('../../../../', import.meta.url));

describe.skipIf(!existsSync(join(root, '.release')))('the real template files', () => {
  it('are all recognised, so nothing marked export-ignore survives setup', async () => {
    const marked = readFileSync(join(root, '.gitattributes'), 'utf8')
      .split('\n')
      .filter((line) => line.endsWith(' export-ignore'))
      .map((line) => line.replace(/ export-ignore$/, ''));
    const paths = marked.flatMap((path) => {
      if (path === '.release') {
        return readdirSync(join(root, path), { recursive: true, withFileTypes: true })
          .filter((entry) => entry.isFile() && !entry.parentPath.includes('node_modules'))
          .map((entry) => join(entry.parentPath, entry.name).slice(root.length))
          .filter((file) => !file.startsWith('.release/package/'));
      }
      return existsSync(join(root, path)) ? [path] : [];
    });
    const workspace = new MemoryWorkspace(
      Object.fromEntries(paths.map((path) => [path, readFileSync(join(root, path), 'utf8')])),
    );

    await removeTemplateOnlyFiles(workspace);

    expect(remaining(workspace)).toEqual([]);
  });
});

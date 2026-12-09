import type { Dependencies, Logger, Prompter, Shell, ShellResult, Workspace } from '../ports.ts';

export class MemoryWorkspace implements Workspace {
  readonly files: Map<string, string>;

  constructor(files: Record<string, string> = {}) {
    this.files = new Map(Object.entries(files));
  }

  exists(path: string): Promise<boolean> {
    return Promise.resolve(this.files.has(path));
  }

  read(path: string): Promise<string> {
    const content = this.files.get(path);
    return content === undefined
      ? Promise.reject(new Error(`ENOENT: ${path}`))
      : Promise.resolve(content);
  }

  write(path: string, content: string): Promise<void> {
    this.files.set(path, content);
    return Promise.resolve();
  }

  listTextFiles(): Promise<string[]> {
    return Promise.resolve([...this.files.keys()].sort());
  }
}

export class RecordingShell implements Shell {
  readonly calls: string[] = [];
  readonly results = new Map<string, ShellResult>();

  run(command: string, args: readonly string[]): Promise<ShellResult> {
    const line = [command, ...args].join(' ');
    this.calls.push(line);
    return Promise.resolve(this.results.get(line) ?? { code: 0, stdout: '12.14.0\n' });
  }
}

export class ScriptedPrompter implements Prompter {
  readonly questions: string[] = [];

  private readonly answers: string[];

  constructor(answers: string[] = []) {
    this.answers = answers;
  }

  ask(question: string, fallback: string): Promise<string> {
    this.questions.push(question);
    return Promise.resolve(this.answers.shift() ?? fallback);
  }
}

export class CollectingLogger implements Logger {
  readonly lines: string[] = [];
  info = (message: string) => void this.lines.push(message);
  warn = (message: string) => void this.lines.push(`warn: ${message}`);
  error = (message: string) => void this.lines.push(`error: ${message}`);
  get text(): string {
    return this.lines.join('\n');
  }
}

export function fakeDependencies(files: Record<string, string> = {}, answers: string[] = []) {
  const workspace = new MemoryWorkspace(files);
  const shell = new RecordingShell();
  const prompter = new ScriptedPrompter(answers);
  const logger = new CollectingLogger();
  const dependencies: Dependencies = { workspace, shell, prompter, logger };
  return { workspace, shell, prompter, logger, dependencies };
}

import type {
  Dependencies,
  Logger,
  Prompter,
  Shell,
  ShellOptions,
  ShellResult,
  Workspace,
} from '../ports.ts';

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

  remove(path: string): Promise<void> {
    this.files.delete(path);
    return Promise.resolve();
  }

  listTextFiles(): Promise<string[]> {
    return Promise.resolve([...this.files.keys()].sort());
  }
}

export class RecordingShell implements Shell {
  readonly calls: string[] = [];
  readonly results = new Map<string, ShellResult>();
  /** Matched against the whole command line when there is no exact entry in `results`. */
  readonly patterns: [RegExp, ShellResult][] = [];

  /** Calls as "command args", with " @cwd" appended when a folder was given. */
  run(command: string, args: readonly string[], options: ShellOptions = {}): Promise<ShellResult> {
    const line = [command, ...args].join(' ');
    this.calls.push(options.cwd ? `${line} @${options.cwd}` : line);
    const found =
      this.results.get(line) ?? this.patterns.find(([pattern]) => pattern.test(line))?.[1];
    return Promise.resolve(found ?? { code: 0, stdout: '12.14.0\n' });
  }
}

export class ScriptedPrompter implements Prompter {
  readonly questions: string[] = [];

  private readonly answers: string[];
  private readonly confirmations: boolean[];

  constructor(answers: string[] = [], confirmations: boolean[] = []) {
    this.answers = answers;
    this.confirmations = confirmations;
  }

  /** Scripted answers first, then the default. */
  confirm(question: string, fallback: boolean): Promise<boolean> {
    this.questions.push(question);
    return Promise.resolve(this.confirmations.shift() ?? fallback);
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

export function fakeDependencies(
  files: Record<string, string> = {},
  answers: string[] = [],
  confirmations: boolean[] = [],
) {
  const workspace = new MemoryWorkspace(files);
  const shell = new RecordingShell();
  const prompter = new ScriptedPrompter(answers, confirmations);
  const logger = new CollectingLogger();
  const dependencies: Dependencies = { workspace, shell, prompter, logger };
  return { workspace, shell, prompter, logger, dependencies };
}

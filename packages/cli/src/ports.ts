/** The repository's files. The only way commands and migrations touch disk. */
export interface Workspace {
  exists(path: string): Promise<boolean>;
  read(path: string): Promise<string>;
  write(path: string, content: string): Promise<void>;
  /** Removes a file, and the folders it leaves empty. A missing file is not an error. */
  remove(path: string): Promise<void>;
  /** Tracked text files, as repository-relative paths. Binary files are left out. */
  listTextFiles(): Promise<string[]>;
}

export interface ShellResult {
  readonly code: number;
  readonly stdout: string;
}

export interface ShellOptions {
  readonly capture?: boolean;
  readonly cwd?: string;
}

export interface Shell {
  /** `capture` keeps output for the caller. Otherwise it streams to the terminal. */
  run(command: string, args: readonly string[], options?: ShellOptions): Promise<ShellResult>;
}

export interface Prompter {
  ask(question: string, fallback: string): Promise<string>;
  /** A yes/no question. Enter takes `fallback`. */
  confirm(question: string, fallback: boolean): Promise<boolean>;
}

export interface Logger {
  info(message: string): void;
  warn(message: string): void;
  error(message: string): void;
}

export interface Dependencies {
  readonly workspace: Workspace;
  readonly shell: Shell;
  readonly prompter: Prompter;
  readonly logger: Logger;
}

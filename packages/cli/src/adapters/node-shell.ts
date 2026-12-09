import { spawn } from 'node:child_process';
import { join } from 'node:path';
import type { Shell, ShellOptions, ShellResult } from '../ports.ts';

export class NodeShell implements Shell {
  private readonly cwd: string;

  constructor(cwd: string) {
    this.cwd = cwd;
  }

  run(command: string, args: readonly string[], options: ShellOptions = {}): Promise<ShellResult> {
    return new Promise((resolve, reject) => {
      const child = spawn(command, args, {
        cwd: options.cwd ? join(this.cwd, options.cwd) : this.cwd,
        stdio: options.capture ? ['ignore', 'pipe', 'inherit'] : 'inherit',
      });
      let stdout = '';
      child.stdout?.on('data', (chunk: Buffer) => (stdout += chunk.toString()));
      child.on('error', reject);
      child.on('close', (code) => resolve({ code: code ?? 1, stdout }));
    });
  }
}

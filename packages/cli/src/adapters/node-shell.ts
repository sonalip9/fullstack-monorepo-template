import { spawn } from 'node:child_process';
import type { Shell, ShellResult } from '../ports.ts';

export class NodeShell implements Shell {
  private readonly cwd: string;

  constructor(cwd: string) {
    this.cwd = cwd;
  }

  run(
    command: string,
    args: readonly string[],
    options: { capture?: boolean } = {},
  ): Promise<ShellResult> {
    return new Promise((resolve, reject) => {
      const child = spawn(command, args, {
        cwd: this.cwd,
        stdio: options.capture ? ['ignore', 'pipe', 'inherit'] : 'inherit',
      });
      let stdout = '';
      child.stdout?.on('data', (chunk: Buffer) => (stdout += chunk.toString()));
      child.on('error', reject);
      child.on('close', (code) => resolve({ code: code ?? 1, stdout }));
    });
  }
}

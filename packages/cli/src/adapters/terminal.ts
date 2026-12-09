import { createInterface } from 'node:readline/promises';
import type { Logger, Prompter } from '../ports.ts';

export const consoleLogger: Logger = {
  info: (message) => console.log(message),
  warn: (message) => console.warn(message),
  error: (message) => console.error(message),
};

export const terminalPrompter: Prompter = {
  async ask(question, fallback) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    try {
      const answer = (await rl.question(`${question} [${fallback}]: `)).trim();
      return answer || fallback;
    } finally {
      rl.close();
    }
  },
};

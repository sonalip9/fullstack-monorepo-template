import { createInterface } from 'node:readline/promises';
import type { Logger, Prompter } from '../ports.ts';

export const consoleLogger: Logger = {
  info: (message) => console.log(message),
  warn: (message) => console.warn(message),
  error: (message) => console.error(message),
};

async function readLine(prompt: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return (await rl.question(prompt)).trim();
  } finally {
    // Closed after every question, so a child process started next owns the keyboard.
    rl.close();
  }
}

export const terminalPrompter: Prompter = {
  async ask(question, fallback) {
    return (await readLine(`${question} [${fallback}]: `)) || fallback;
  },
  async confirm(question, fallback) {
    const answer = (await readLine(`${question} [${fallback ? 'Y/n' : 'y/N'}]: `)).toLowerCase();
    if (!answer) return fallback;
    return answer === 'y' || answer === 'yes';
  },
};

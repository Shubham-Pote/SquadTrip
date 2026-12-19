import { spawn } from 'node:child_process';

// Runs under Bun (`bun scripts/dev.mjs`), so process.execPath is the Bun binary on every OS.
const bun = process.execPath;
const children = [
  spawn(bun, ['run', 'Server/src/dev.ts'], { stdio: 'inherit' }),
  spawn(bun, ['run', '--cwd', 'Client', 'dev'], { stdio: 'inherit' }),
  spawn(bun, ['run', '--cwd', 'Frontend', 'dev'], { stdio: 'inherit' }),
];

const shutdown = () => {
  for (const child of children) {
    if (!child.killed) child.kill();
  }
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
for (const child of children) {
  child.on('exit', (code) => {
    if (code && code !== 0) shutdown();
  });
}

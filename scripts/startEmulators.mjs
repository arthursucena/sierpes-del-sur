import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';

const stateDirectory = '.emulator-data';

const args = [
  'firebase',
  '--project',
  'sierpes-del-sur',
  'emulators:start',
  '--only',
  'auth,firestore,functions,storage',
];

if (existsSync(stateDirectory)) {
  args.push('--import', stateDirectory);
  console.log(`✓ Loading emulator state from ${stateDirectory}`);
} else {
  console.log(`✓ No existing emulator state at ${stateDirectory}`);
  console.log('✓ Starting from a clean emulator state');
}

args.push('--export-on-exit', stateDirectory);

const child = spawn('npx', args, {
  stdio: 'inherit',
  shell: false,
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    if (!child.killed) {
      child.kill(signal);
    }
  });
}

child.on('error', (error) => {
  console.error('Failed to start Firebase emulators:', error);
  process.exitCode = 1;
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.exitCode = 0;
    return;
  }

  process.exitCode = code ?? 1;
});

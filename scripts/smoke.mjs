import { spawn } from 'node:child_process';

const PORT = process.env.PORT ?? '3001';
const POLL_INTERVAL_MS = 250;
const TIMEOUT_MS = 15_000;
const url = `http://127.0.0.1:${PORT}/health`;

const server = spawn(process.execPath, ['dist/main.js'], {
  env: { ...process.env, PORT },
  stdio: 'inherit',
});
let exited = false;
server.on('exit', () => {
  exited = true;
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function answersOk() {
  try {
    const response = await fetch(url);
    if (response.status !== 200) return false;
    const body = await response.json();
    return body?.status === 'ok';
  } catch {
    return false;
  }
}

async function waitForHealth() {
  const deadline = Date.now() + TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (exited) return 'the server exited before it answered';
    if (await answersOk()) return null;
    await sleep(POLL_INTERVAL_MS);
  }
  return `${url} did not answer 200 with status ok within ${TIMEOUT_MS} ms`;
}

const failure = await waitForHealth();
server.kill();
if (failure) {
  console.error(`smoke failed: ${failure}`);
  process.exit(1);
}
console.log(`smoke passed: ${url} answers 200 with status ok`);

// Helpers shared by the project commands. Built-in Node modules only: setup runs before anything else is known to work.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const ENV_FILE = path.join(ROOT, '.env');

export const ok = (text) => console.log(`  ✔ ${text}`);
export const bad = (text, fix) => console.log(`  ✘ ${text}\n      ${fix}`);

/** Runs a program and returns its output, or null when it is missing or fails. */
export function output(command, args) {
  const run = spawnSync(command, args, { cwd: ROOT, encoding: 'utf8', timeout: 20000, windowsHide: true });
  return run.status === 0 ? run.stdout.trim() : null;
}
export const readEnv = () => (existsSync(ENV_FILE) ? parseEnv(readFileSync(ENV_FILE, 'utf8')) : null);

export const nodeIsNew = (version = process.versions.node) => {
  const [major, minor] = version.split('.').map(Number);
  return major > 22 || (major === 22 && minor >= 18);
};
export const portIsFree = (port) =>
  new Promise((resolve) => {
    const probe = net.createServer().once('error', () => resolve(false));
    probe.listen(Number(port), '127.0.0.1', () => probe.close(() => resolve(true)));
  });

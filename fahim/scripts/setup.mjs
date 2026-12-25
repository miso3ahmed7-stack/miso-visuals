// npm run setup: prepares this computer once. Safe to run again: it never replaces an existing .env.
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { bad, ENV_FILE, ok, output, ROOT } from './lib/project.mjs';

console.log('\nPreparing the project\n');
if (existsSync(ENV_FILE)) ok('.env is already here, left as it is');
else {
  const example = readFileSync(path.join(ROOT, '.env.example'), 'utf8');
  writeFileSync(ENV_FILE, example.replace('POSTGRES_PASSWORD=', `POSTGRES_PASSWORD=${randomBytes(24).toString('hex')}`), { mode: 0o600 });
  ok('.env created with a new database password');
}
const top = output('git', ['rev-parse', '--show-toplevel']);
const hooks = top && path.relative(path.resolve(top), path.join(ROOT, '.githooks')).replaceAll('\\', '/');
if (hooks && output('git', ['config', 'core.hooksPath', hooks]) !== null) ok('Secret check runs before every commit');
else bad('The secret check was not installed', 'Install Git, then run: npm run setup');
console.log('\nNext: npm run doctor\n');

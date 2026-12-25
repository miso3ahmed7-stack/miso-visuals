// npm run dev: starts the database, the API and the web app together. Ctrl+C stops the API and the web app.
import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';
import { ENV_FILE, homeAddresses, missingPackages, nodeIsNew, output, portIsFree, readEnv, ROOT } from './lib/project.mjs';

const give = (message) => {
  console.error(`\n✘ ${message}\n`);
  process.exit(1);
};
const phone = process.argv.includes('--phone'); // opens the web app, and only it, to the home Wi-Fi
const env = readEnv();
if (!nodeIsNew() || !env) give('This computer is not ready yet. Run: npm run doctor');
if (missingPackages().length) give('The project was updated and needs new packages. Run: npm install   then try again.');
if (output('docker', ['info']) === null) give('Docker is not running. Open Docker Desktop, wait until it is running, then try again.');
for (const name of ['API_PORT', 'WEB_PORT'])
  if (!(await portIsFree(env[name]))) give(`Port ${env[name]} is in use. Fahim may already be running in another terminal. If not, change ${name} in .env.`);

console.log('Starting the database (the first time downloads it, so it takes longer)');
if (spawnSync('docker', ['compose', 'up', '-d', '--wait'], { cwd: ROOT, stdio: 'inherit' }).status !== 0) give('The database did not start. The lines above say why.');

// Only the API reads .env. The web app gets the two port numbers and nothing else from it.
const children = [
  spawn(process.execPath, ['--watch', '--watch-preserve-output', `--env-file=${ENV_FILE}`, path.join('apps', 'api', 'src', 'main.ts')], { cwd: ROOT, stdio: 'inherit' }),
  spawn(process.execPath, [path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js')], { cwd: path.join(ROOT, 'apps', 'web'), stdio: 'inherit', env: { ...process.env, API_PORT: env.API_PORT, WEB_PORT: env.WEB_PORT, WEB_HOST: phone ? '0.0.0.0' : '127.0.0.1' } }),
];
let stopping = false;
const stop = (code) => {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
  process.exitCode = code;
};
for (const [i, child] of children.entries())
  child.on('exit', (code) => {
    if (!stopping && code) console.error(`\n✘ ${['The API', 'The web app'][i]} stopped, so Fahim is closed. The first error above says why.\n`);
    stop(code ?? 0);
  });
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
const links = phone ? homeAddresses().map((a) => `  Phone: http://${a}:${env.WEB_PORT}\n`).join('') || '  Phone: no Wi-Fi address found on this computer\n' : '';
console.log(`\n  Fahim: http://localhost:${env.WEB_PORT}\n${links}  Stop:  Ctrl+C\n`);

// npm run doctor: checks what the project needs and says how to fix what is missing.
import { bad, missingPackages, nodeIsNew, ok, output, readEnv } from './lib/project.mjs';

const checks = [
  ['Node.js ' + process.versions.node, nodeIsNew(), 'Install the LTS version from https://nodejs.org, then open a new terminal.'],
  ['Git', output('git', ['--version']) !== null, 'Install it from https://git-scm.com, then open a new terminal.'],
  ['Docker is installed', output('docker', ['--version']) !== null, 'Install Docker Desktop from https://www.docker.com/products/docker-desktop'],
  ['Docker is running', output('docker', ['info']) !== null, 'Open Docker Desktop and wait until it says it is running.'],
  ['Project packages', missingPackages().length === 0, 'Run: npm install'],
  ['.env settings file', Boolean(readEnv()?.POSTGRES_PASSWORD), 'Run: npm run setup'],
];
console.log('\nChecking this computer\n');
for (const [name, good, fix] of checks) {
  if (good) ok(name);
  else bad(name, fix);
}
const failed = checks.filter((c) => !c[1]).length;
console.log(failed ? `\n${failed} to fix, then run npm run doctor again.\n` : '\nEverything is ready. Next: npm run dev\n');
process.exitCode = failed ? 1 : 0;

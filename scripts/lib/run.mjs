// Launch JS tools through Node so Windows .cmd shims are not required.
import { spawnSync } from 'node:child_process';
import { existsSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const require = createRequire(path.join(root, 'package.json'));
export function runNode(args, options = {}) {
  const result = spawnSync(process.execPath, args, { cwd: root, stdio: 'inherit', ...options });
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw new Error(
      `Command failed (${result.signal ?? result.status}): node ${args.join(' ')}\n${result.stderr ?? ''}`
    );
  return result;
}

export function npmCli() {
  const candidates = [
    process.env.npm_execpath?.endsWith('npm-cli.js') ? process.env.npm_execpath : '',
    path.resolve(path.dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js'),
    path.resolve(path.dirname(process.execPath), '../lib/node_modules/npm/bin/npm-cli.js')
  ];
  for (const directory of (process.env.PATH ?? '').split(path.delimiter)) {
    if (!directory) continue;
    const executable = path.join(directory, 'npm');
    if (existsSync(executable)) candidates.push(realpathSync(executable));
    candidates.push(path.join(directory, 'node_modules/npm/bin/npm-cli.js'));
  }
  const cli = candidates.find((candidate) => candidate && candidate.endsWith('npm-cli.js') && existsSync(candidate));
  if (!cli) throw new Error('npm CLI not found. Install Node.js with npm to run packed-consumer checks.');
  return cli;
}

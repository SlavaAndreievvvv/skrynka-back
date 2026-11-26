// Vercel build: migrations run only for production (preview builds have no database variables).
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

// The CLIs' own entry files: no npx / .cmd shims, so the script works on any OS.
const DRIZZLE_KIT = 'node_modules/drizzle-kit/bin.cjs';
const NEST_CLI = 'node_modules/@nestjs/cli/bin/nest.js';

const runNode = (script, args) =>
  execFileSync(process.execPath, [script, ...args], { stdio: 'inherit' });

const vercelEnv = process.env.VERCEL_ENV ?? '(unset)';
console.log(`vercel-build: VERCEL_ENV=${vercelEnv}`);

if (vercelEnv === 'production') {
  console.log('vercel-build: applying migrations');
  runNode(DRIZZLE_KIT, ['migrate']);
} else {
  console.log('vercel-build: not production, migrations skipped');
}

runNode(NEST_CLI, ['build']);

// The only static file. Without a public/ of its own Vercel would serve the repository root (source
// files) as static assets, and it rejects an empty one. Everything else is rewritten to api/index.mjs.
mkdirSync('public', { recursive: true });
writeFileSync('public/robots.txt', 'User-agent: *\nDisallow: /\n');

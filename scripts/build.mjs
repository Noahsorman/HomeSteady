// Production build: plain TypeScript compiled with tsc, plus static files.
// Vite is only used for `npm run dev`.
import { execSync } from 'node:child_process';
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

rmSync('dist', { recursive: true, force: true });
execSync('npx tsc -p tsconfig.build.json', { stdio: 'inherit' });
cpSync('public', 'dist', { recursive: true });

const html = readFileSync('index.html', 'utf8').replace('./src/main.ts', './main.js');
writeFileSync('dist/index.html', html);

console.log('Built to dist/ — serve that folder with any static host.');

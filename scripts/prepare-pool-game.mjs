import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = process.cwd();
const archive = path.join(root, 'imports', 'nawaf-games-pool-integrated.zip');
const temp = path.join(root, '.tmp-pool-import');
const dest = path.join(root, 'games-src', 'pool');
if (!fs.existsSync(archive)) throw new Error('Missing imports/nawaf-games-pool-integrated.zip');
fs.rmSync(temp, { recursive: true, force: true });
fs.mkdirSync(temp, { recursive: true });
execFileSync('unzip', ['-q', '-o', archive, '-d', temp]);
const candidates = [path.join(temp, 'games-src', 'pool'), path.join(temp, 'pool'), temp];
const source = candidates.find(dir => fs.existsSync(path.join(dir, 'package.json')) && fs.existsSync(path.join(dir, 'server.ts')));
if (!source) throw new Error('Pool archive must contain package.json and server.ts');
fs.rmSync(dest, { recursive: true, force: true });
fs.mkdirSync(dest, { recursive: true });
for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
  fs.cpSync(path.join(source, entry.name), path.join(dest, entry.name), { recursive: true });
}
const viteFile = path.join(dest, 'vite.config.ts');
if (fs.existsSync(viteFile)) {
  let vite = fs.readFileSync(viteFile, 'utf8');
  if (!vite.includes("base: './'")) {
    if (vite.includes('defineConfig({')) vite = vite.replace('defineConfig({', "defineConfig({\n  base: './',");
    else throw new Error('Could not set relative Vite base for pool');
    fs.writeFileSync(viteFile, vite);
  }
}
fs.rmSync(temp, { recursive: true, force: true });
console.log('Prepared pool game source.');

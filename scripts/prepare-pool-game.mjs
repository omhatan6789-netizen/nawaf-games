import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = process.cwd();
const archive = path.join(root, 'imports', 'nawaf-games-pool-gems-merged.zip');
const temp = path.join(root, '.tmp-pool-import');
const dest = path.join(root, 'games-src', 'pool');
if (!fs.existsSync(archive)) throw new Error('Missing imports/nawaf-games-pool-gems-merged.zip');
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
// The legacy ZIP is the original source of the pool game and overwrites dest.
// Re-apply the maintained free-cue shop after extraction so lock/purchase UI cannot return.
const cueModalOverride = path.join(root, 'scripts', 'pool-overrides', 'PoolItemsModal.tsx');
const cueModalDestination = path.join(dest, 'src', 'components', 'PoolItemsModal.tsx');
if (!fs.existsSync(cueModalOverride) || !fs.existsSync(cueModalDestination)) {
  throw new Error('Missing permanent free-cue shop override');
}
fs.copyFileSync(cueModalOverride, cueModalDestination);

const viteFile = path.join(dest, 'vite.config.ts');
if (fs.existsSync(viteFile)) {
  let vite = fs.readFileSync(viteFile, 'utf8');
  if (!vite.includes("base: './'")) {
    if (vite.includes('defineConfig({')) vite = vite.replace('defineConfig({', "defineConfig({\n  base: './',");
    else throw new Error('Could not set relative Vite base for pool');
    fs.writeFileSync(viteFile, vite);
  }
}
// Change only the post-game return action: keep replay untouched, close the Mini App.
function walkFiles(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walkFiles(full));
    else if (/\.(tsx|jsx|ts|js)$/.test(entry.name)) files.push(full);
  }
  return files;
}
let patchedEndScreen = false;
for (const file of walkFiles(dest)) {
  let sourceText = fs.readFileSync(file, 'utf8');
  if (!sourceText.includes('العودة للقائمة')) continue;
  sourceText = sourceText.replaceAll('العودة للقائمة الرئيسية', 'قفل الصفحة');
  sourceText = sourceText.replaceAll('العودة للقائمة', 'قفل الصفحة');
  const closeAction = "onClick={() => { const webApp = (window as any).Telegram?.WebApp; if (webApp?.close) webApp.close(); else window.close(); }}";
  if (sourceText.includes('onClick={onExitHome}')) {
    sourceText = sourceText.replace('onClick={onExitHome}', closeAction);
  } else if (sourceText.includes('onClick={() => onExitHome()}')) {
    sourceText = sourceText.replace('onClick={() => onExitHome()}', closeAction);
  } else {
    console.warn(`Pool end-screen label found in ${path.relative(dest, file)}, but its return-button handler was not recognized; leaving its handler unchanged.`);
  }
  fs.writeFileSync(file, sourceText);
  patchedEndScreen = true;
}
if (!patchedEndScreen) console.warn('Pool post-game return button was not found; continuing build without changing that button.');

fs.rmSync(temp, { recursive: true, force: true });
console.log('Prepared pool game source.');

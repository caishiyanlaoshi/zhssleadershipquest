// GitHub's web upload sometimes drops folders. If the game's files arrived loose, put them back where they belong.
// Runs before every start and does nothing when the folders are already there.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const places = {
  server: ['index.js', 'room.js', 'store.js', 'exchange.js', 'synthesis.js'],
  shared: ['constants.js', 'world.js'],
  public: ['index.html', 'host.html', 'canvas.html', 'icon.svg'],
  'public/css': ['app.css'],
  'public/js': ['art.js', 'avatar.js', 'dom.js', 'editor.js', 'host.js', 'main.js', 'net.js', 'originals.js', 'photo.js', 'poster.js', 'village.js'],
  'public/fonts': ['atkinson-hyperlegible-latin-400-normal.woff2', 'atkinson-hyperlegible-latin-700-normal.woff2', 'jersey-20-latin-400-normal.woff2', 'quest-emoji.woff2',
    'AtkinsonHyperlegible-LICENSE.txt', 'Jersey20-LICENSE.txt', 'NotoColorEmoji-LICENSE.txt'],
};
const missing = []; let moved = 0;
for (const [folder, files] of Object.entries(places)) for (const f of files) {
  const to = join(root, folder, f), from = join(root, f);
  if (existsSync(to)) continue;
  if (!existsSync(from)) { missing.push(`${folder}/${f}`); continue; }
  mkdirSync(dirname(to), { recursive: true }); copyFileSync(from, to); moved++;
}
if (moved) console.log(`Put ${moved} files back into their folders.`);
if (missing.length) { console.error('These files are missing from the upload:\n  ' + missing.join('\n  ')); process.exit(1); }

// Télécharge la version enregistrée dans l'éditeur Apps Script dans en-ligne/ (pour comparer),
// et copie le manifeste appsscript.json dans src/ s'il n'y est pas encore.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const racine = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const config = JSON.parse(fs.readFileSync(path.join(racine, 'config.json')));
const dossier = path.join(racine, 'en-ligne');
fs.rmSync(dossier, { recursive: true, force: true });
fs.mkdirSync(dossier, { recursive: true });
fs.writeFileSync(path.join(dossier, '.clasp.json'), JSON.stringify({ scriptId: config.scriptId, rootDir: '.' }));
execFileSync('npx', ['clasp', 'pull'], { cwd: dossier, stdio: 'inherit' });

const manifeste = path.join(racine, 'src/appsscript.json');
if (!fs.existsSync(manifeste)) {
  fs.copyFileSync(path.join(dossier, 'appsscript.json'), manifeste);
  console.log('✓ Manifeste copié dans src/appsscript.json');
}
console.log('✓ Version en ligne téléchargée dans en-ligne/ (à comparer avec src/, ne pas modifier).');

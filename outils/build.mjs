// Assemble build/ (ce que clasp envoie à Google) à partir de src/ + images/ + config.json.
import fs from 'node:fs';
import path from 'node:path';
import { racine, config, assembler } from './assembler.mjs';

if (!fs.existsSync(path.join(racine, 'src/appsscript.json'))) {
  console.error('✗ src/appsscript.json manquant : lance d\'abord « npm run recuperer » (voir README).');
  process.exit(1);
}
const { tuiles = {} } = config();
const html = assembler(tuiles);
const sortie = path.join(racine, 'build');
fs.rmSync(sortie, { recursive: true, force: true });
fs.mkdirSync(sortie, { recursive: true });
fs.writeFileSync(path.join(sortie, 'Index.html'), html);
fs.copyFileSync(path.join(racine, 'src/Code.gs'), path.join(sortie, 'Code.js'));
fs.copyFileSync(path.join(racine, 'src/appsscript.json'), path.join(sortie, 'appsscript.json'));
console.log('✓ build/ prêt (' + Math.round(html.length / 1024) + ' Ko) — tuiles : ' +
  (tuiles.base ? tuiles.base + ' jusqu\'au niveau ' + tuiles.zoomMax + ', UESP au-delà' : 'UESP uniquement'));

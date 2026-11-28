// Télécharge les tuiles de la carte de Bordeciel depuis l'UESP dans le dossier tuiles/.
//   npm run tuiles                → niveaux 10 à zoomMax (config.json), jour + nuit
//   npm run tuiles -- 12          → niveaux 10 à 12 seulement
//   npm run tuiles -- 15 jour     → seulement le jour
// Relançable à volonté : les images déjà présentes sont sautées (reprise après coupure).
import fs from 'node:fs';
import path from 'node:path';

const racine = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const config = JSON.parse(fs.readFileSync(path.join(racine, 'config.json')));
const zMax = Number(process.argv[2] || config.tuiles?.zoomMax || 15);
const modes = process.argv[3] ? [process.argv[3]] : ['jour', 'nuit'];
const SOURCE = { jour: 'color', nuit: 'night' };
const EN_PARALLELE = 4;      // téléchargements simultanés (reste raisonnable pour le serveur de l'UESP)
const PAUSE_MS = 60;         // petite pause entre deux images, par fil
const ESSAIS = 4;

if (!(zMax >= 10 && zMax <= 17)) { console.error('Niveau maximal entre 10 et 17.'); process.exit(1); }
if (modes.some(m => !SOURCE[m])) { console.error('Mode : jour ou nuit.'); process.exit(1); }

const dossier = path.join(racine, 'tuiles');
fs.mkdirSync(dossier, { recursive: true });
fs.writeFileSync(path.join(dossier, '.nojekyll'), '');
const fichierAbsentes = path.join(dossier, 'absentes.json');
const absentes = new Set(fs.existsSync(fichierAbsentes) ? JSON.parse(fs.readFileSync(fichierAbsentes)) : []);

const travaux = [];
for (const mode of modes) for (let z = 10; z <= zMax; z++) {
  const n = 2 ** (z - 9);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const nom = `skyrim-${x}-${y}-${z}.jpg`;
    travaux.push({ cle: `${mode}/zoom${z}/${nom}`, url: `https://maps.uesp.net/srmap/${SOURCE[mode]}/zoom${z}/${nom}` });
  }
}

const dormir = ms => new Promise(r => setTimeout(r, ms));
let faites = 0, nouvelles = 0, sautees = 0, manquantes = 0, echecs = 0, octets = 0;
const debut = Date.now();

async function telecharger(t) {
  const cible = path.join(dossier, t.cle);
  if (fs.existsSync(cible) || absentes.has(t.cle)) { sautees++; return; }
  for (let essai = 1; essai <= ESSAIS; essai++) {
    try {
      const r = await fetch(t.url, { headers: { 'User-Agent': 'carte-bordeciel (copie locale pour un serveur RP ; credit UESP affiche)' } });
      if (r.status === 404) { absentes.add(t.cle); manquantes++; return; }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const b = Buffer.from(await r.arrayBuffer());
      fs.mkdirSync(path.dirname(cible), { recursive: true });
      fs.writeFileSync(cible + '.part', b);
      fs.renameSync(cible + '.part', cible);
      nouvelles++; octets += b.length;
      await dormir(PAUSE_MS);
      return;
    } catch (e) {
      if (essai === ESSAIS) { echecs++; console.error('\n✗ ' + t.cle + ' : ' + e.message); return; }
      await dormir(1000 * essai * essai);
    }
  }
}

function afficher() {
  const s = (Date.now() - debut) / 1000, pct = (100 * faites / travaux.length).toFixed(1);
  const restant = nouvelles ? Math.round((travaux.length - faites) * s / Math.max(1, faites - sautees) / 60) : '?';
  process.stdout.write(`\r${pct} %  ${faites}/${travaux.length}  · nouvelles ${nouvelles} (${(octets / 1048576).toFixed(0)} Mo)  · déjà là ${sautees}  · absentes ${manquantes}  · échecs ${echecs}  · reste ~${restant} min   `);
}

console.log(`Tuiles ${modes.join(' + ')}, niveaux 10 à ${zMax} : ${travaux.length} images → ${dossier}`);
let i = 0;
const minuteur = setInterval(afficher, 1000);
const sauver = () => fs.writeFileSync(fichierAbsentes, JSON.stringify([...absentes]));
process.on('SIGINT', () => { sauver(); afficher(); console.log('\nInterrompu — relance la même commande pour reprendre.'); process.exit(130); });
await Promise.all(Array.from({ length: EN_PARALLELE }, async () => {
  while (i < travaux.length) { const t = travaux[i++]; await telecharger(t); faites++; if (faites % 500 === 0) sauver(); }
}));
clearInterval(minuteur); sauver(); afficher();
console.log(`\n✓ Terminé.${echecs ? ' ' + echecs + ' échecs : relance la commande pour réessayer.' : ''}`);

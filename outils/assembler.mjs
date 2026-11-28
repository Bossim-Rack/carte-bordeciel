// Remplace les repères de src/Index.html (images, adresse des tuiles) et renvoie la page finale.
import fs from 'node:fs';
import path from 'node:path';

export const racine = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
export const config = () => JSON.parse(fs.readFileSync(path.join(racine, 'config.json')));

export function assembler({ base, zoomMax }) {
  const lire = f => fs.readFileSync(path.join(racine, f));
  const valeurs = {
    __SPRITE__: 'data:image/png;base64,' + lire('images/sprite.png').toString('base64'),
    __TUILES_BASE__: String(base || '').trim(),
    __TUILES_ZOOM_MAX__: String(Number(zoomMax) || 0)
  };
  let html = lire('src/Index.html').toString('utf8');
  for (const [cle, val] of Object.entries(valeurs)) {
    if (!html.includes(cle)) throw new Error('Repère ' + cle + ' introuvable dans src/Index.html');
    html = html.split(cle).join(val);
  }
  return html;
}

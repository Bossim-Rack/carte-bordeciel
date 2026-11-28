// Aperçu local : http://localhost:8080 — l'appli complète, avec Code.gs exécuté sur ton ordinateur
// (données de test dans .apercu/, sans rien toucher à la vraie base Google).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { racine, config, assembler } from './assembler.mjs';
import { charger } from './gas-simule.mjs';

const PORT = Number(process.env.PORT || 8080);
// Mot de passe de première connexion des comptes de départ, POUR L'APERÇU LOCAL UNIQUEMENT.
const MDP_APERCU = process.env.MDP_APERCU || 'apercu';
const dossierTuiles = path.join(racine, 'tuiles');
const tuilesLocales = fs.existsSync(path.join(dossierTuiles, 'jour')) || fs.existsSync(path.join(dossierTuiles, 'nuit'));

const serveur = charger(path.join(racine, 'src/Code.gs'), path.join(racine, '.apercu/donnees.json'), { MDP_EDITION: MDP_APERCU });

const pont = `<script>
window.google = { script: { run: (function fabrique(ok, ko) {
  return new Proxy({}, { get(_, fn) {
    if (fn === 'withSuccessHandler') return f => fabrique(f, ko);
    if (fn === 'withFailureHandler') return f => fabrique(ok, f);
    return (...args) => { fetch('/api/' + fn, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(args) })
      .then(r => r.json()).then(r => { if ('erreur' in r) { ko && ko(new Error(r.erreur)); } else { ok && ok(r.resultat); } })
      .catch(e => ko && ko(e)); };
  } });
})() } };
</script>`;

function page() {
  const t = config().tuiles || {};
  const tuiles = tuilesLocales ? { base: '/tuiles', zoomMax: t.zoomMax || 15 } : t;
  return assembler(tuiles).replace(/<head[^>]*>/i, m => m + '<meta name="viewport" content="width=device-width, initial-scale=1"><title>Carte de Bordeciel (aperçu)</title>' + pont);
}

http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (req.method === 'POST' && url.startsWith('/api/')) {
    let corps = '';
    req.on('data', c => { corps += c; });
    req.on('end', () => {
      let r;
      try { r = { resultat: serveur.appeler(url.slice(5), JSON.parse(corps || '[]')) ?? null }; }
      catch (e) { r = { erreur: String(e && e.message || e) }; }
      res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(r));
    });
    return;
  }
  if (url.startsWith('/tuiles/')) {
    const f = path.join(dossierTuiles, path.normalize(url.slice(8)).replace(/^(\.\.[/\\])+/, ''));
    if (f.startsWith(dossierTuiles) && fs.existsSync(f)) { res.writeHead(200, { 'Content-Type': 'image/jpeg' }); fs.createReadStream(f).pipe(res); }
    else { res.writeHead(404); res.end(); }
    return;
  }
  if (url === '/') {
    try { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(page()); }
    catch (e) { res.writeHead(500); res.end(String(e)); }
    return;
  }
  res.writeHead(404); res.end();
}).listen(PORT, () => {
  console.log(`\n✓ Aperçu local : http://localhost:${PORT}`);
  console.log(`  Comptes de départ : Abzan, Sakéré — mot de passe de première connexion : « ${MDP_APERCU} » (aperçu local seulement)`);
  console.log(`  Tuiles : ${tuilesLocales ? 'dossier tuiles/ de ton ordinateur' : 'UESP (le dossier tuiles/ est vide)'}`);
  console.log('  Ctrl+C pour arrêter. Recharge la page après chaque modification de src/.\n');
});

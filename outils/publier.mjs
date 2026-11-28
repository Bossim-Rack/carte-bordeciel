// Crée une nouvelle version et l'applique au déploiement existant (le lien /exec ne change pas).
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const config = JSON.parse(fs.readFileSync(new URL('../config.json', import.meta.url)));
const description = process.argv.slice(2).join(' ') || 'Publication du ' + new Date().toLocaleString('fr-FR');
execFileSync('npx', ['clasp', 'deploy', '--deploymentId', config.deploiementId, '--description', description], { stdio: 'inherit' });
console.log('\n✓ Publié. Lien de l\'appli (inchangé) :\nhttps://script.google.com/macros/s/' + config.deploiementId + '/exec');

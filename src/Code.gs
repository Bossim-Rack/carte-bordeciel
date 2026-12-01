/**
 * =====================================================================
 *  CARTE DE BORDECIEL — carte interactive (Google Apps Script)
 * ---------------------------------------------------------------------
 *  • Il faut un compte pour voir la carte (onglet « Comptes »).
 *    Rôles : intendant (tous les droits, gère les comptes),
 *            cartographe (ajoute / modifie / supprime les éléments),
 *            visiteur (voit seulement les groupes qu'on lui a ouverts).
 *  • Un compte sans mot de passe se connecte une première fois avec le
 *    mot de passe d'édition (Propriétés du script → MDP_EDITION), puis
 *    choisit son propre mot de passe.
 *  • Données : Google Sheets « Carte de Bordeciel — Données »
 *    (créé automatiquement au premier lancement).
 *      - feuille « Lieux »  : les éléments posés sur la carte (colonne « groupe » : un ou plusieurs
 *                             groupes, séparés par des virgules)
 *      - feuille « Icones » : le nom et la taille donnés à chaque icône
 *      - feuille « IconesPerso » : les icônes ajoutées à la bibliothèque (n° 1001 et plus)
 *      - feuille « Traces » : les routes dessinées au stylo
 *      - feuille « Groupes » : les groupes de la liste de gauche (« parent » : sous-groupe, 3 niveaux max)
 *      - feuille « Comptes » : les comptes (mots de passe chiffrés)
 * =====================================================================
 */

const NOM_APPLI = 'Carte de Bordeciel';
const NB_ICONES = 108;
const ENTETES = ['id', 'type', 'nom', 'description', 'x', 'y', 'modifie_par', 'modifie_le', 'groupe', 'taille'];
const ENTETES_GROUPES = ['id', 'nom', 'modifie_par', 'modifie_le', 'parent'];
const NIVEAUX_GROUPES = 3;   // groupe › sous-groupe › sous-sous-groupe
const ENTETES_COMPTES = ['id', 'nom', 'role', 'hash', 'sel', 'groupes', 'actif', 'a_changer', 'modifie_par', 'modifie_le'];
const ROLES = ['intendant', 'cartographe', 'visiteur'];
const COMPTES_DE_DEPART = ['Abzan', 'Sakéré'];
const ENTETES_ICONES = ['icone', 'nom', 'modifie_par', 'modifie_le', 'taille'];
const ENTETES_ICONES_PERSO = ['id', 'image', 'modifie_par', 'modifie_le'];
const PREMIERE_PERSO = 1001;        // n° des icônes ajoutées (la planche va de 1 à 108)
const MAX_PERSOS = 300;
const TAILLE_MAX_IMAGE = 48000;     // caractères (une cellule Sheets en accepte 50 000)
const ENTETES_TRACES = ['id', 'points', 'epaisseur', 'modifie_par', 'modifie_le'];
const DUREE_SESSION = 6 * 3600; // 6 h
// Positions en % de la carte illustrée ; le fond UESP déborde autour, d'où une marge au-delà de 0–100
const POS_MIN = -100, POS_MAX = 200;

// ---------- Point d'entrée web ----------
function doGet() {
  return HtmlService.createTemplateFromFile('Index').evaluate()
    .setTitle(NOM_APPLI)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** À lancer une fois depuis l'éditeur pour accorder les autorisations et créer la base. */
function installer() {
  const ss = classeur_();
  Logger.log('Base prête : ' + ss.getUrl());
}

// ---------- Base de données ----------
// La base est ouverte (et vérifiée) une seule fois par appel
let SS_ = null;
function classeur_() { return SS_ || (SS_ = classeurInit_()); }
function classeurInit_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('DB_ID');
  let ss = null;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) {
    ss = SpreadsheetApp.create(NOM_APPLI + ' — Données');
    props.setProperty('DB_ID', ss.getId());
  }
  let sh = ss.getSheetByName('Lieux');
  if (!sh) {
    sh = ss.getSheets()[0];
    sh.setName('Lieux');
    sh.getRange(1, 1, 1, ENTETES.length).setValues([ENTETES]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  if (!ss.getSheetByName('Icones')) {
    const si = ss.insertSheet('Icones');
    si.getRange(1, 1, 1, ENTETES_ICONES.length).setValues([ENTETES_ICONES]).setFontWeight('bold');
    si.setFrozenRows(1);
  }
  if (sh.getRange(1, ENTETES.length).getValue() !== ENTETES[ENTETES.length - 1]) {
    sh.getRange(1, ENTETES.length).setValue(ENTETES[ENTETES.length - 1]).setFontWeight('bold');
  }
  const si = ss.getSheetByName('Icones');
  if (si.getRange(1, ENTETES_ICONES.length).getValue() !== ENTETES_ICONES[ENTETES_ICONES.length - 1]) {
    si.getRange(1, ENTETES_ICONES.length).setValue(ENTETES_ICONES[ENTETES_ICONES.length - 1]).setFontWeight('bold');
  }
  if (!ss.getSheetByName('IconesPerso')) {
    const sp = ss.insertSheet('IconesPerso');
    sp.getRange(1, 1, 1, ENTETES_ICONES_PERSO.length).setValues([ENTETES_ICONES_PERSO]).setFontWeight('bold');
    sp.setFrozenRows(1);
  }
  if (!ss.getSheetByName('Groupes')) {
    const sg = ss.insertSheet('Groupes');
    sg.getRange(1, 1, 1, ENTETES_GROUPES.length).setValues([ENTETES_GROUPES]).setFontWeight('bold');
    sg.setFrozenRows(1);
  }
  const sgr = ss.getSheetByName('Groupes');
  if (sgr.getRange(1, ENTETES_GROUPES.length).getValue() !== ENTETES_GROUPES[ENTETES_GROUPES.length - 1]) {
    sgr.getRange(1, ENTETES_GROUPES.length).setValue(ENTETES_GROUPES[ENTETES_GROUPES.length - 1]).setFontWeight('bold');
  }
  if (!ss.getSheetByName('Comptes')) {
    const sc = ss.insertSheet('Comptes');
    sc.getRange(1, 1, 1, ENTETES_COMPTES.length).setValues([ENTETES_COMPTES]).setFontWeight('bold');
    sc.setFrozenRows(1);
    const quand = Utilities.formatDate(new Date(), 'Europe/Paris', 'dd/MM/yyyy HH:mm');
    const lignes = COMPTES_DE_DEPART.map(n => ['c' + Utilities.getUuid().slice(0, 8), n, 'intendant', '', '', '[]', '1', '1', 'installation', quand]);
    sc.getRange(2, 1, lignes.length, ENTETES_COMPTES.length).setNumberFormat('@').setValues(lignes);
  }
  if (!ss.getSheetByName('Traces')) {
    const st = ss.insertSheet('Traces');
    st.getRange(1, 1, 1, ENTETES_TRACES.length).setValues([ENTETES_TRACES]).setFontWeight('bold');
    st.setFrozenRows(1);
  }
  return ss;
}
function feuilleComptes_() { return classeur_().getSheetByName('Comptes'); }
function feuilleGroupes_() { return classeur_().getSheetByName('Groupes'); }
function feuilleTraces_() { return classeur_().getSheetByName('Traces'); }
function feuille_() { return classeur_().getSheetByName('Lieux'); }
function feuilleIcones_() { return classeur_().getSheetByName('Icones'); }

function lire_() {
  const sh = feuille_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, ENTETES.length).getValues().map((r, i) => {
    const o = { _ligne: i + 2 };
    ENTETES.forEach((h, j) => { o[h] = r[j] instanceof Date ? r[j].toISOString() : String(r[j]); });
    return o;
  }).filter(o => o.id);
}

function iconeValide_(v) {
  const n = Number(v);
  if (n >= 1 && n <= NB_ICONES && Math.floor(n) === n) return n;
  return n >= PREMIERE_PERSO && persos_().parId[n] ? n : 0;
}
/** Taille : multiple de la taille normale (0,4 à 3), 0 si absente ou invalide. */
function tailleValide_(v) { const n = Number(v); return v !== '' && n >= 0.4 && n <= 3 ? Math.round(n * 100) / 100 : 0; }

// Icônes ajoutées à la bibliothèque (lues une seule fois par appel)
let PERSOS_ = null;
function persos_() {
  if (PERSOS_) return PERSOS_;
  const sh = classeur_().getSheetByName('IconesPerso');
  const n = sh.getLastRow() - 1;
  const lignes = n < 1 ? [] : sh.getRange(2, 1, n, ENTETES_ICONES_PERSO.length).getValues()
    .map((r, i) => ({ _ligne: i + 2, id: Number(r[0]), image: String(r[1] || '') }))
    .filter(o => o.id >= PREMIERE_PERSO && /^data:image\/(png|webp);base64,/.test(o.image));
  const parId = {}; lignes.forEach(o => { parId[o.id] = o; });
  return (PERSOS_ = { lignes: lignes, parId: parId, liste: lignes.map(o => ({ id: o.id, image: o.image })) });
}

function propre_(o) {
  return { id: o.id, type: String(iconeValide_(o.type) || ''), nom: o.nom, description: o.description,
    x: Number(o.x) || 0, y: Number(o.y) || 0, modifie_par: o.modifie_par, modifie_le: o.modifie_le, groupes: idsGroupes_(o.groupe),
    taille: tailleValide_(o.taille) || '' };
}

function texte_(v, max) { return String(v == null ? '' : v).trim().slice(0, max); }
function maintenant_() { return Utilities.formatDate(new Date(), 'Europe/Paris', 'dd/MM/yyyy HH:mm'); }

function verrou_(fn) {
  const l = LockService.getScriptLock();
  l.waitLock(20000);
  try { return fn(); } finally { l.releaseLock(); }
}

// ---------- Lecture (réservée aux comptes connectés) ----------
function lieux_() {
  return lire_().map(propre_);
}

/** Noms et tailles des icônes : { noms: { n: nom }, tailles: { n: taille } }. */
function infosIcones_() {
  const sh = feuilleIcones_();
  const n = sh.getLastRow() - 1;
  const noms = {}, tailles = {};
  if (n < 1) return { noms: noms, tailles: tailles };
  sh.getRange(2, 1, n, ENTETES_ICONES.length).getValues().forEach(r => {
    const i = iconeValide_(r[0]);
    if (!i) return;
    const nom = String(r[1] || '').trim(), t = tailleValide_(r[4]);
    if (nom) noms[i] = nom;
    if (t && t !== 1) tailles[i] = t;
  });
  return { noms: noms, tailles: tailles };
}
function lireNoms_() { return infosIcones_().noms; }
/** Écrit le nom et/ou la taille d'une icône (sa ligne disparaît quand elle n'a plus ni nom ni taille). */
function ecrireIcone_(i, champs, qui) {
  const sh = feuilleIcones_();
  const nb = sh.getLastRow() - 1;
  let ligne = 0, nom = '', taille = '';
  if (nb > 0) {
    const v = sh.getRange(2, 1, nb, ENTETES_ICONES.length).getValues();
    for (let k = 0; k < v.length; k++) {
      if (Number(v[k][0]) === i) { ligne = k + 2; nom = String(v[k][1] || ''); taille = String(v[k][4] || ''); break; }
    }
  }
  if ('nom' in champs) nom = champs.nom;
  if ('taille' in champs) taille = champs.taille;
  if (!nom && !taille) { if (ligne) sh.deleteRow(ligne); return; }
  const valeurs = [[String(i), nom, qui, maintenant_(), taille]];
  if (ligne) sh.getRange(ligne, 1, 1, ENTETES_ICONES.length).setNumberFormat('@').setValues(valeurs);
  else sh.getRange(sh.getLastRow() + 1, 1, 1, ENTETES_ICONES.length).setNumberFormat('@').setValues(valeurs);
}

function lireTraces_() {
  const sh = feuilleTraces_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, ENTETES_TRACES.length).getValues().map((r, i) => {
    let pts = [];
    try { pts = JSON.parse(String(r[1] || '[]')); } catch (e) { pts = []; }
    return { _ligne: i + 2, id: String(r[0]), points: pts, epaisseur: Number(r[2]) || 5, modifie_par: String(r[3] || ''), modifie_le: r[4] instanceof Date ? r[4].toISOString() : String(r[4] || '') };
  }).filter(t => t.id && t.points.length > 1);
}
function traces_() {
  return lireTraces_().map(t => ({ id: t.id, points: t.points, epaisseur: t.epaisseur, modifie_par: t.modifie_par, modifie_le: t.modifie_le }));
}

/** Tout ce que l'appli affiche, filtré selon le compte connecté. */
function getDonnees(jeton) {
  const c = session_(jeton);
  let lieux = lieux_(), groupes = groupes_();
  if (c.role === 'visiteur') {
    const ok = {}; c.groupes.forEach(g => { ok[g] = true; });
    groupes.forEach(g => { if (ok[g.id]) descendants_(groupes, g.id).forEach(d => { ok[d] = true; }); });   // accès à un groupe = accès à ses sous-groupes
    const existe = {}; groupes.forEach(g => { existe[g.id] = true; });
    // un lieu est visible si le visiteur a accès à l'un de ses groupes (ou à « Sans groupe » s'il n'en a aucun)
    lieux = lieux.filter(l => { const gs = l.groupes.filter(g => existe[g]); return gs.length ? gs.some(g => ok[g]) : ok._sans; });
    groupes = groupes.filter(g => ok[g.id]);
  }
  const ic = infosIcones_();
  return { lieux: lieux, noms: ic.noms, tailles: ic.tailles, persos: persos_().liste, traces: traces_(), groupes: groupes, moi: moi_(c) };
}

// ---------- Comptes et connexion ----------
function normal_(t) { return String(t || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
function hash_(mdp, sel) {
  let h = sel + '|' + mdp;
  for (let i = 0; i < 300; i++) {
    h = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h + sel, Utilities.Charset.UTF_8));
  }
  return h;
}
function lireComptes_() {
  const sh = feuilleComptes_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, ENTETES_COMPTES.length).getValues().map((r, i) => {
    let gr = []; try { gr = JSON.parse(String(r[5] || '[]')); } catch (e) { gr = []; }
    return { _ligne: i + 2, id: String(r[0]), nom: String(r[1] || ''), role: ROLES.indexOf(String(r[2])) >= 0 ? String(r[2]) : 'visiteur',
      hash: String(r[3] || ''), sel: String(r[4] || ''), groupes: Array.isArray(gr) ? gr.map(String) : [],
      actif: String(r[6]) !== '0', a_changer: String(r[7]) === '1' };
  }).filter(c => c.id);
}
function ecrireCompte_(c, qui) {
  const v = [[c.id, c.nom, c.role, c.hash || '', c.sel || '', JSON.stringify(c.groupes || []), c.actif ? '1' : '0', c.a_changer ? '1' : '0', qui || '', maintenant_()]];
  const sh = feuilleComptes_();
  if (c._ligne) sh.getRange(c._ligne, 1, 1, ENTETES_COMPTES.length).setNumberFormat('@').setValues(v);
  else sh.getRange(sh.getLastRow() + 1, 1, 1, ENTETES_COMPTES.length).setNumberFormat('@').setValues(v);
}
function moi_(c) { return { id: c.id, nom: c.nom, role: c.role, aChanger: c.a_changer || !c.hash }; }
function mdpValide_(m) {
  m = String(m || '');
  if (m.length < 6) throw new Error('Le mot de passe doit faire au moins 6 caractères.');
  if (m.length > 100) throw new Error('Mot de passe trop long.');
  return m;
}

function connexion(nom, mdp) {
  const cache = CacheService.getScriptCache();
  const cle = 'essais_' + normal_(nom).slice(0, 40);
  const essais = Number(cache.get(cle) || 0);
  if (essais >= 5) throw new Error('Trop d\'essais. Réessaie dans 10 minutes.');
  const c = lireComptes_().find(x => normal_(x.nom) === normal_(nom));
  let ok = false;
  if (c && c.actif) {
    if (c.hash) ok = hash_(String(mdp), c.sel) === c.hash;
    else {
      // Compte sans mot de passe : première connexion avec le mot de passe d'édition du projet
      const provisoire = PropertiesService.getScriptProperties().getProperty('MDP_EDITION');
      ok = !!provisoire && String(mdp) === provisoire;
    }
  }
  if (!ok) {
    cache.put(cle, String(essais + 1), 600);
    throw new Error('Nom ou mot de passe incorrect.');
  }
  cache.remove(cle);
  const jeton = Utilities.getUuid();
  cache.put('session_' + jeton, c.id, DUREE_SESSION);
  return { jeton: jeton, moi: moi_(c) };
}

/** Noms des comptes actifs, pour le menu déroulant de l'écran de connexion. */
function nomsComptes() {
  return lireComptes_().filter(c => c.actif).map(c => c.nom).sort((a, b) => a.localeCompare(b, 'fr'));
}

function deconnexion(jeton) {
  if (jeton) CacheService.getScriptCache().remove('session_' + jeton);
  return true;
}

/** Renvoie le compte connecté (relu à chaque appel : un changement de rôle s'applique tout de suite). */
function session_(jeton) {
  const cache = CacheService.getScriptCache();
  const id = jeton ? cache.get('session_' + jeton) : null;
  const c = id ? lireComptes_().find(x => x.id === id) : null;
  if (!c || !c.actif) throw new Error('SESSION: Ta session a expiré, reconnecte-toi.');
  cache.put('session_' + jeton, id, DUREE_SESSION);
  return c;
}
function editeur_(jeton) {
  const c = session_(jeton);
  if (c.role !== 'intendant' && c.role !== 'cartographe') throw new Error('Ton rôle ne permet pas de modifier la carte.');
  return c.nom;
}
function intendant_(jeton) {
  const c = session_(jeton);
  if (c.role !== 'intendant') throw new Error('Réservé aux intendants.');
  return c;
}

function changerMonMotDePasse(jeton, ancien, nouveau) {
  return verrou_(() => {
    const c = session_(jeton);
    if (c.hash && !c.a_changer && hash_(String(ancien || ''), c.sel) !== c.hash) throw new Error('Ancien mot de passe incorrect.');
    const m = mdpValide_(nouveau);
    c.sel = Utilities.getUuid(); c.hash = hash_(m, c.sel); c.a_changer = false;
    ecrireCompte_(c, c.nom);
    return moi_(c);
  });
}

// ----- Onglet « Comptes » (intendants) -----
function vueCompte_(c) { return { id: c.id, nom: c.nom, role: c.role, groupes: c.groupes, actif: c.actif, aMdp: !!c.hash, aChanger: c.a_changer || !c.hash }; }
function listerComptes(jeton) {
  intendant_(jeton);
  return { comptes: lireComptes_().map(vueCompte_).sort((a, b) => a.nom.localeCompare(b.nom, 'fr')), groupes: groupes_() };
}
function intendantsActifs_(comptes) { return comptes.filter(c => c.role === 'intendant' && c.actif).length; }

function enregistrerCompte(jeton, d) {
  return verrou_(() => {
    const moi = intendant_(jeton);
    const comptes = lireComptes_();
    const nom = texte_(d.nom, 40);
    if (!nom) throw new Error('Donne un nom au compte.');
    if (comptes.some(x => x.id !== d.id && normal_(x.nom) === normal_(nom))) throw new Error('Un compte porte déjà ce nom.');
    const role = ROLES.indexOf(d.role) >= 0 ? d.role : 'visiteur';
    const gr = (Array.isArray(d.groupes) ? d.groupes : []).map(String).slice(0, 500);
    let c = d.id ? comptes.find(x => x.id === String(d.id)) : null;
    if (d.id && !c) throw new Error('Compte introuvable.');
    if (!c) c = { id: 'c' + Utilities.getUuid().slice(0, 8), hash: '', sel: '', a_changer: true };
    const avant = Object.assign({}, c);
    Object.assign(c, { nom: nom, role: role, groupes: gr, actif: d.actif !== false });
    const apres = comptes.filter(x => x.id !== c.id).concat([c]);
    if (intendantsActifs_(apres) < 1) throw new Error('Il doit rester au moins un intendant actif.');
    ecrireCompte_(c, moi.nom);
    return listerComptes(jeton);
  });
}

/** L'intendant donne un mot de passe provisoire : la personne devra le changer à sa connexion. */
function definirMotDePasse(jeton, id, mdp) {
  return verrou_(() => {
    const moi = intendant_(jeton);
    const c = lireComptes_().find(x => x.id === String(id));
    if (!c) throw new Error('Compte introuvable.');
    const m = mdpValide_(mdp);
    c.sel = Utilities.getUuid(); c.hash = hash_(m, c.sel); c.a_changer = c.id !== moi.id;
    ecrireCompte_(c, moi.nom);
    return listerComptes(jeton);
  });
}

function supprimerCompte(jeton, id) {
  return verrou_(() => {
    const moi = intendant_(jeton);
    const comptes = lireComptes_();
    const c = comptes.find(x => x.id === String(id));
    if (!c) throw new Error('Compte introuvable.');
    if (c.id === moi.id) throw new Error('Tu ne peux pas supprimer ton propre compte.');
    if (intendantsActifs_(comptes.filter(x => x.id !== c.id)) < 1) throw new Error('Il doit rester au moins un intendant actif.');
    feuilleComptes_().deleteRow(c._ligne);
    return listerComptes(jeton);
  });
}

function enregistrerLieu(jeton, l) {
  return verrou_(() => {
    const qui = editeur_(jeton);
    const x = Number(l.x), y = Number(l.y);
    if (!(x >= POS_MIN && x <= POS_MAX && y >= POS_MIN && y <= POS_MAX)) throw new Error('Position invalide.');
    const icone = iconeValide_(l.type);
    if (!icone) throw new Error('Choisis une icône.');
    const nom = texte_(l.nom, 80);
    if (!nom) throw new Error('Donne un nom à cet endroit.');
    const lignes = lire_();
    const ex = l.id ? lignes.find(o => o.id === String(l.id)) : null;
    if (l.id && !ex) throw new Error('Élément introuvable (il a peut-être été supprimé).');
    const o = {
      id: ex ? ex.id : Utilities.getUuid().slice(0, 10), type: String(icone), nom: nom, description: texte_(l.description, 1000),
      x: String(Math.round(x * 100) / 100), y: String(Math.round(y * 100) / 100),
      modifie_par: qui, modifie_le: maintenant_(),
      groupe: groupesValides_(Array.isArray(l.groupes) ? l.groupes : [l.groupe]).join(','),
      taille: String(tailleValide_(l.taille) || '')
    };
    const valeurs = [ENTETES.map(h => o[h])];
    const sh = feuille_();
    if (ex) sh.getRange(ex._ligne, 1, 1, ENTETES.length).setNumberFormat('@').setValues(valeurs);
    else sh.getRange(sh.getLastRow() + 1, 1, 1, ENTETES.length).setNumberFormat('@').setValues(valeurs);
    return lieux_();
  });
}

function supprimerLieu(jeton, id) {
  return verrou_(() => {
    editeur_(jeton);
    const ex = lire_().find(o => o.id === String(id));
    if (!ex) throw new Error('Élément introuvable.');
    feuille_().deleteRow(ex._ligne);
    return lieux_();
  });
}

/** Donne (ou retire, si nom vide) un nom à une icône. Renvoie { noms, tailles }. */
function renommerIcone(jeton, icone, nom) {
  return verrou_(() => {
    const qui = editeur_(jeton);
    const i = iconeValide_(icone);
    if (!i) throw new Error('Icône inconnue.');
    ecrireIcone_(i, { nom: texte_(nom, 40) }, qui);
    return infosIcones_();
  });
}

/** Taille d'une icône sur la carte (multiple de la taille normale, 0,4 à 3). Renvoie { noms, tailles }. */
function changerTailleIcone(jeton, icone, taille) {
  return verrou_(() => {
    const qui = editeur_(jeton);
    const i = iconeValide_(icone);
    if (!i) throw new Error('Icône inconnue.');
    const t = tailleValide_(taille);
    if (!t) throw new Error('Taille invalide.');
    ecrireIcone_(i, { taille: t === 1 ? '' : String(t) }, qui);
    return infosIcones_();
  });
}

/** Ajoute une icône à la bibliothèque. image = « data:image/png;base64,… » déjà réduite par le navigateur. */
function ajouterIcone(jeton, image, nom) {
  return verrou_(() => {
    const qui = editeur_(jeton);
    const img = String(image || '');
    if (!/^data:image\/(png|webp);base64,[A-Za-z0-9+\/=]+$/.test(img)) throw new Error('Image non reconnue (PNG ou WebP).');
    if (img.length > TAILLE_MAX_IMAGE) throw new Error('Image trop lourde : choisis une image plus simple.');
    const p = persos_();
    if (p.lignes.length >= MAX_PERSOS) throw new Error('La bibliothèque est pleine (' + MAX_PERSOS + ' icônes ajoutées).');
    const id = p.lignes.reduce((m, o) => Math.max(m, o.id), PREMIERE_PERSO - 1) + 1;
    const sh = classeur_().getSheetByName('IconesPerso');
    sh.getRange(sh.getLastRow() + 1, 1, 1, ENTETES_ICONES_PERSO.length).setNumberFormat('@').setValues([[String(id), img, qui, maintenant_()]]);
    PERSOS_ = null;
    const n = texte_(nom, 40);
    if (n) ecrireIcone_(id, { nom: n }, qui);
    const ic = infosIcones_();
    return { persos: persos_().liste, noms: ic.noms, tailles: ic.tailles, id: id };
  });
}

/** Retire une icône ajoutée (seulement si aucun élément de la carte ne l'utilise). */
function supprimerIcone(jeton, id) {
  return verrou_(() => {
    const qui = editeur_(jeton);
    const p = persos_().parId[Number(id)];
    if (!p) throw new Error('Icône introuvable (seules les icônes ajoutées peuvent être retirées).');
    const nb = lire_().filter(o => Number(o.type) === p.id).length;
    if (nb) throw new Error(nb + ' élément(s) de la carte utilisent cette icône : change d\'abord leur icône.');
    ecrireIcone_(p.id, { nom: '', taille: '' }, qui);
    classeur_().getSheetByName('IconesPerso').deleteRow(p._ligne);
    PERSOS_ = null;
    const ic = infosIcones_();
    return { persos: persos_().liste, noms: ic.noms, tailles: ic.tailles };
  });
}

// ---------- Routes dessinées au stylo ----------
/** Enregistre un trait : points = [[x, y], ...] en % de l'image. Renvoie tous les traits. */
function enregistrerTrace(jeton, t) {
  return verrou_(() => {
    const qui = editeur_(jeton);
    const brut = Array.isArray(t && t.points) ? t.points : [];
    const pts = [];
    brut.slice(0, 3000).forEach(p => {
      const x = Number(p && p[0]), y = Number(p && p[1]);
      if (x >= POS_MIN && x <= POS_MAX && y >= POS_MIN && y <= POS_MAX) pts.push([Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]);
    });
    if (pts.length < 2) throw new Error('Trait trop court.');
    const json = JSON.stringify(pts);
    if (json.length > 45000) throw new Error('Trait trop long : dessine-le en plusieurs fois.');
    const ep = Math.min(20, Math.max(1, Number(t.epaisseur) || 5));
    const sh = feuilleTraces_();
    sh.getRange(sh.getLastRow() + 1, 1, 1, ENTETES_TRACES.length).setNumberFormat('@')
      .setValues([[Utilities.getUuid().slice(0, 10), json, String(ep), qui, maintenant_()]]);
    return traces_();
  });
}

function supprimerTrace(jeton, id) {
  return verrou_(() => {
    editeur_(jeton);
    const ex = lireTraces_().find(t => t.id === String(id));
    if (!ex) throw new Error('Trait introuvable (déjà effacé ?).');
    feuilleTraces_().deleteRow(ex._ligne);
    return traces_();
  });
}

// ---------- Groupes (liste de gauche) ----------
function lireGroupes_() {
  const sh = feuilleGroupes_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  const gs = sh.getRange(2, 1, n, ENTETES_GROUPES.length).getValues()
    .map((r, i) => ({ _ligne: i + 2, id: String(r[0]), nom: String(r[1] || ''), parent: String(r[4] || '') })).filter(g => g.id);
  const existe = {}; gs.forEach(g => { existe[g.id] = true; });
  gs.forEach(g => { if (!existe[g.parent] || g.parent === g.id) g.parent = ''; });
  return gs;
}
function groupes_() {
  return lireGroupes_().map(g => ({ id: g.id, nom: g.nom, parent: g.parent })).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
}
/** Niveau d'un groupe (1 = premier niveau) et hauteur de son sous-arbre (1 = sans sous-groupe). */
function niveauGroupe_(gs, id) { let n = 0, g = gs.find(x => x.id === id); while (g && n < 20) { n++; g = gs.find(x => x.id === g.parent); } return n; }
function hauteurGroupe_(gs, id) { const e = gs.filter(x => x.parent === id); return 1 + (e.length ? Math.max(...e.map(x => hauteurGroupe_(gs, x.id))) : 0); }
/** Le groupe et tous ses sous-groupes. */
function descendants_(gs, id) { const out = [id]; for (let i = 0; i < out.length; i++) gs.forEach(x => { if (x.parent === out[i] && out.indexOf(x.id) < 0) out.push(x.id); }); return out; }
/** Vérifie qu'un groupe peut aller sous « parent » (existe, pas lui-même ni un de ses sous-groupes, 3 niveaux max). */
function parentValide_(gs, parent, id) {
  if (!parent) return '';
  if (!gs.some(x => x.id === String(parent))) throw new Error('Groupe parent introuvable.');
  if (id && descendants_(gs, id).indexOf(String(parent)) >= 0) throw new Error('Un groupe ne peut pas aller dans lui-même ni dans un de ses sous-groupes.');
  if (niveauGroupe_(gs, String(parent)) + (id ? hauteurGroupe_(gs, id) : 1) > NIVEAUX_GROUPES) throw new Error('Trois niveaux de groupes au maximum.');
  return String(parent);
}
const memeNom_ = (gs, n, parent, sauf) => gs.some(x => x.id !== sauf && x.parent === (parent || '') && x.nom.toLowerCase() === n.toLowerCase());
function groupeValide_(id) {
  if (!id) return '';
  return lireGroupes_().some(g => g.id === String(id)) ? String(id) : '';
}
/** Groupes d'un lieu tels qu'enregistrés (« g1,g2 »). */
function idsGroupes_(v) { return String(v || '').split(',').map(x => x.trim()).filter(Boolean); }
/** Garde les groupes qui existent, sans doublon. */
function groupesValides_(ids) {
  const existe = {}; lireGroupes_().forEach(g => { existe[g.id] = true; });
  const out = [];
  (ids || []).map(String).forEach(id => { if (existe[id] && out.indexOf(id) < 0) out.push(id); });
  return out.slice(0, 50);
}

function creerGroupe(jeton, nom, parent) {
  return verrou_(() => {
    const qui = editeur_(jeton);
    const n = texte_(nom, 50);
    if (!n) throw new Error('Donne un nom au groupe.');
    const gs = lireGroupes_();
    const p = parentValide_(gs, parent, '');
    if (memeNom_(gs, n, p, '')) throw new Error('Un groupe porte déjà ce nom à cet endroit.');
    const sh = feuilleGroupes_();
    const id = 'g' + Utilities.getUuid().slice(0, 8);
    sh.getRange(sh.getLastRow() + 1, 1, 1, ENTETES_GROUPES.length).setNumberFormat('@').setValues([[id, n, qui, maintenant_(), p]]);
    return { groupes: groupes_(), id: id };
  });
}

/** Renomme un groupe et, si « parent » est fourni (chaîne, vide = premier niveau), le déplace. */
function renommerGroupe(jeton, id, nom, parent) {
  return verrou_(() => {
    const qui = editeur_(jeton);
    const n = texte_(nom, 50);
    if (!n) throw new Error('Donne un nom au groupe.');
    const gs = lireGroupes_();
    const g = gs.find(x => x.id === String(id));
    if (!g) throw new Error('Groupe introuvable.');
    const p = parent === undefined || parent === null ? g.parent : parentValide_(gs, parent, g.id);
    if (memeNom_(gs, n, p, g.id)) throw new Error('Un groupe porte déjà ce nom à cet endroit.');
    feuilleGroupes_().getRange(g._ligne, 2, 1, 4).setNumberFormat('@').setValues([[n, qui, maintenant_(), p]]);
    return groupes_();
  });
}

/** Supprime le groupe ; ses sous-groupes remontent d'un niveau, ses lieux restent sur la carte
 *  (dans leurs autres groupes, ou « sans groupe »). */
function supprimerGroupe(jeton, id) {
  return verrou_(() => {
    editeur_(jeton);
    const gs = lireGroupes_();
    const g = gs.find(x => x.id === String(id));
    if (!g) throw new Error('Groupe introuvable.');
    gs.filter(x => x.parent === g.id).forEach(x => { feuilleGroupes_().getRange(x._ligne, ENTETES_GROUPES.length).setNumberFormat('@').setValue(g.parent); });
    const col = ENTETES.indexOf('groupe') + 1;
    lire_().forEach(o => {
      const gs = idsGroupes_(o.groupe);
      if (gs.indexOf(g.id) >= 0) feuille_().getRange(o._ligne, col).setNumberFormat('@').setValue(gs.filter(x => x !== g.id).join(','));
    });
    feuilleGroupes_().deleteRow(g._ligne);
    return { groupes: groupes_(), lieux: lieux_() };
  });
}

/** Glisser-déposer dans la liste : déplace un lieu du groupe « depuis » vers « groupeId » (vide = sans groupe).
 *  Ses autres groupes ne changent pas. */
function rangerLieu(jeton, lieuId, groupeId, depuis) {
  return verrou_(() => {
    editeur_(jeton);
    const ex = lire_().find(o => o.id === String(lieuId));
    if (!ex) throw new Error('Élément introuvable.');
    const gid = groupeValide_(groupeId);
    if (groupeId && !gid) throw new Error('Groupe introuvable.');
    let gs = groupesValides_(idsGroupes_(ex.groupe)).filter(x => x !== String(depuis || ''));
    if (gid && gs.indexOf(gid) < 0) gs.push(gid);
    feuille_().getRange(ex._ligne, ENTETES.indexOf('groupe') + 1).setNumberFormat('@').setValue(gs.join(','));
    return lieux_();
  });
}

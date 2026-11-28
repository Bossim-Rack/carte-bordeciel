# Carte de Bordeciel

Ce projet contient l'appli web de la carte interactive de Bordeciel, hébergée sur Google Apps Script.
Ce dossier sert à la modifier dans VS Code, à la tester sur ton Mac, puis à la publier.
Le fond de carte « jour / nuit » vient de l'UESP. Ses images (les **tuiles**) peuvent être téléchargées une bonne fois pour toutes, puis servies depuis **GitHub Pages**.

| | Lien |
|---|---|
| Appli publiée | https://script.google.com/macros/s/AKfycbyNlG8jOulCM_987_b57_Ylze0AttD2eXn008bp7P-sgY2Za6LmkMMYBNf3MZKab3n-Ig/exec |
| Version de test (réservée au propriétaire) | https://script.google.com/macros/s/AKfycbzcoOOiJRhz4BhOb1jvqF772fkCSYzER8vXB5EsDW8u/dev |
| Éditeur Apps Script | https://script.google.com/home/projects/1jvaWc-Ubb2wt556m5n1XGiXqKnfaWxQMuqtgVQOIfu149rW6JtOnRX8n/edit |

---

## Contenu du dossier

```
carte-bordeciel/
├── src/
│   ├── Code.gs          ← le serveur (comptes, lieux, groupes, tracés…)
│   ├── Index.html       ← la page (carte, interface)
│   └── appsscript.json  ← le manifeste (créé par « npm run recuperer »)
├── images/
│   └── sprite.png       ← la planche des 108 icônes
├── outils/              ← les scripts lancés par les commandes npm
├── tuiles/              ← les tuiles UESP téléchargées (dépôt GitHub séparé, voir étape 6)
└── config.json          ← identifiants du projet + adresse des tuiles
```

Tu travailles **uniquement dans `src/` et `images/`**. Le dossier `build/` est regénéré à chaque envoi, et `en-ligne/` n'est qu'une copie à consulter : ne modifie ni l'un ni l'autre.

Dans `src/Index.html`, les repères `__CARTE__`, `__SPRITE__`, `__TUILES_BASE__` et `__TUILES_ZOOM_MAX__` sont normaux.
Ils sont remplacés automatiquement par les images et par l'adresse des tuiles au moment de l'envoi.

---

## 1. Installer les outils (une seule fois)

Ouvre le **Terminal** du Mac et lance :

```bash
# Homebrew, si tu ne l'as pas déjà (https://brew.sh)
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

brew install node git
node -v    # doit afficher v18 ou plus
```

Tu as aussi besoin de **Visual Studio Code** (https://code.visualstudio.com) et d'un **compte GitHub** (https://github.com).

## 2. Ouvrir le projet dans VS Code

1. Dans VS Code, va dans **Fichier → Ouvrir le dossier…** et choisis `Documents/carte-bordeciel`.
2. Ouvre le terminal intégré : menu **Terminal → Nouveau terminal**, ou le raccourci <kbd>Ctrl</kbd> + <kbd>`</kbd>.
3. Installe les dépendances (cela installe notamment `clasp`, l'outil de Google qui envoie le code vers Apps Script) :

```bash
npm install
```

Les commandes de ce README se tapent dans ce terminal.

## 3. Tester l'appli sur ton Mac (aperçu local)

```bash
npm run apercu
```

Ouvre ensuite **http://localhost:8080** dans ton navigateur.

- L'appli tourne en entier sur ton ordinateur : `Code.gs` est exécuté localement, avec une fausse base de données rangée dans `.apercu/`.
  La vraie carte et les vrais comptes ne sont **jamais** touchés.
- Comptes de test : **Abzan** ou **Sakéré**. Le mot de passe de première connexion est `apercu` (il ne sert que dans l'aperçu). L'appli te demandera ensuite d'en choisir un.
- Après une modification dans `src/`, recharge simplement la page.
- Pour repartir de zéro, supprime le dossier `.apercu/`.
- Pour arrêter l'aperçu : <kbd>Ctrl</kbd> + <kbd>C</kbd> dans le terminal.

## 4. Relier le projet à Google (une seule fois)

1. Active l'API Apps Script : https://script.google.com/home/usersettings, puis passe **« API Google Apps Script »** sur **Activé**.
2. Connecte `clasp` à ton compte Google. Utilise **le compte qui possède le projet** (celui avec lequel tu ouvres l'éditeur Apps Script) :

   ```bash
   npm run connexion
   ```

   Une page Google s'ouvre. Accepte les autorisations ; c'est à toi de le faire.
3. Récupère la version en ligne. Cette commande copie aussi le manifeste dans `src/appsscript.json` :

   ```bash
   npm run recuperer
   ```

   Le dossier `en-ligne/` contient alors ce qui est enregistré dans l'éditeur. Il te sert à vérifier que `src/` est à jour.
   La seule différence attendue : `en-ligne/Index.html` contient les images en entier à la place des repères.

## 5. Télécharger les tuiles de l'UESP

```bash
npm run tuiles
```

Par défaut, la commande télécharge les niveaux **10 à 15**, en jour et en nuit, soit environ **11 000 images (≈ 200 Mo)**.
Compte entre 15 et 30 minutes. La progression s'affiche en direct.

- **Coupure, ou <kbd>Ctrl</kbd> + <kbd>C</kbd> ?** Relance la même commande : les images déjà présentes sont sautées.
- **Pour un premier essai rapide :** `npm run tuiles -- 12` (niveaux 10 à 12 seulement, environ 170 images).
- **Seulement le jour :** `npm run tuiles -- 15 jour`.
- Les images qui n'existent pas chez l'UESP (bords de carte) sont notées dans `tuiles/absentes.json`. Elles ne sont plus redemandées.
- Le script reste poli avec le serveur de l'UESP : 4 téléchargements à la fois, avec une petite pause entre deux images. Ne l'accélère pas.

| Niveau max | Images (jour + nuit) | Poids estimé |
|---|---|---|
| 14 | ≈ 2 700 | ≈ 50 Mo |
| **15** (conseillé) | ≈ 11 000 | ≈ 200 Mo |
| 16 | ≈ 43 000 | ≈ 0,8 Go (limite de GitHub Pages : 1 Go) |

Au-delà du niveau choisi, l'appli continue d'aller chercher les images les plus fines directement chez l'UESP.

**Vérifie le résultat :** relance `npm run apercu`. Le terminal doit afficher « Tuiles : dossier tuiles/ de ton ordinateur ».
Passe ensuite en fond jour ou nuit avec le bouton 🗺.

## 6. Mettre les tuiles en ligne sur GitHub Pages

1. Sur GitHub, clique sur **New repository** et remplis :
   - nom : `bordeciel-tuiles` ;
   - visibilité : **Public** (GitHub Pages est gratuit pour les dépôts publics) ;
   - ne coche **rien** d'autre (pas de README) ;
   - puis **Create repository**.
2. Dans le terminal de VS Code, en remplaçant `TON-PSEUDO` par ton pseudo GitHub :

   ```bash
   cd tuiles
   git init
   git config http.postBuffer 524288000     # envoi volumineux
   git add .
   git commit -m "Tuiles UESP niveaux 10 à 15"
   git branch -M main
   git remote add origin https://github.com/TON-PSEUDO/bordeciel-tuiles.git
   git push -u origin main
   cd ..
   ```

   À la première fois, GitHub te demandera de te connecter : suis les instructions affichées.
3. Sur la page du dépôt, va dans **Settings → Pages**, choisis **Source : Deploy from a branch**, puis **Branch : `main` / `(root)`**, et clique sur **Save**.
4. Attends 2 à 5 minutes, puis vérifie que cette image s'affiche :
   `https://TON-PSEUDO.github.io/bordeciel-tuiles/jour/zoom10/skyrim-0-0-10.jpg`

> Le dossier `tuiles/` est son propre dépôt Git. Il est volontairement ignoré par le projet principal, pour ne pas alourdir le code.

## 7. Brancher l'appli sur tes tuiles et publier

1. Dans `config.json`, renseigne l'adresse :

   ```json
   "tuiles": {
     "base": "https://TON-PSEUDO.github.io/bordeciel-tuiles",
     "zoomMax": 15
   }
   ```

   `zoomMax` doit correspondre au niveau téléchargé à l'étape 5.
2. Envoie le code dans l'éditeur Apps Script **sans publier** :

   ```bash
   npm run envoyer
   ```

   Teste ensuite avec le lien de test `/dev` (voir le tableau en haut).
3. Si tout va bien, **publie**. Le lien `/exec` ne change pas, et tout le monde voit la nouvelle version :

   ```bash
   npm run publier -- "Tuiles hébergées sur GitHub Pages"
   ```

   Le texte entre guillemets est la description de la version.

## 8. Au quotidien : publication automatique par git

Le projet est relié à un dépôt GitHub **privé**. À chaque **Commit + Sync** dans VS Code (push sur `main`),
GitHub Actions (`.github/workflows/deploy.yml`) assemble `build/`, envoie le code sur Apps Script
et met à jour le déploiement : le lien `/exec` ne change pas. Suivi dans l'onglet **Actions** du dépôt.

```
modifier src/  →  npm run apercu (test local)  →  Commit + Sync  →  l'appli se met à jour toute seule
```

### Mise en place (une seule fois)

1. VS Code → **Contrôle de code source** → **Initialiser le dépôt**, puis un premier **Commit**,
   puis **Publier la branche** → choisir **dépôt privé**.
2. Sur GitHub, dans le dépôt : **Settings → Secrets and variables → Actions → New repository secret**
   - nom : `CLASPRC_JSON`
   - valeur : le contenu de `~/.clasprc.json` (dans le terminal : `pbcopy < ~/.clasprc.json`, puis coller).
3. L'ID du déploiement est lu dans `config.json` (`deploiementId`) : pas de variable à créer.

Les commandes `npm run envoyer` et `npm run publier` marchent toujours depuis le Mac, en secours.

- ⚠️ **`npm run envoyer` remplace tout le code de l'éditeur Apps Script par celui de `src/`.**
  Si quelqu'un modifie directement dans l'éditeur en ligne, lance d'abord `npm run recuperer`.
  Reporte ensuite ses changements de `en-ligne/` vers `src/` avant d'envoyer.
- Les **données** (lieux, comptes, groupes, tracés) sont dans le classeur Google du projet, pas dans le code.
  Envoyer ou publier n'y touche jamais.
- Pour ajouter des tuiles plus tard (passer au niveau 16, par exemple) :
  1. `npm run tuiles -- 16` ;
  2. dans `tuiles/` : `git add . && git commit -m "Niveau 16" && git push` ;
  3. passe `zoomMax` à 16 dans `config.json` ;
  4. `npm run publier`.
- Le dépôt du projet est **privé** ; les tuiles (`tuiles/`) ont leur propre dépôt public et en sont exclues.

## Dépannage

| Message | Solution |
|---|---|
| `User has not enabled the Apps Script API` | Étape 4.1, puis attends quelques minutes. |
| `src/appsscript.json manquant` | Lance `npm run recuperer`. |
| `clasp: command not found` | Lance `npm install` dans le dossier du projet. |
| `Could not read API credentials` / `invalid_grant` | Relance `npm run connexion`. |
| `EADDRINUSE` (aperçu) | Le port 8080 est pris : `PORT=8081 npm run apercu`. |
| Le téléchargement des tuiles affiche des « échecs » | Relance `npm run tuiles` : seules les images manquantes sont refaites. |
| Fond jour/nuit vide en ligne | Vérifie l'adresse dans `config.json` (sans `/` à la fin), puis l'URL de test de l'étape 6.4. Si une tuile manque chez toi, l'appli bascule seule sur l'UESP. |
| `git push` des tuiles qui échoue (`RPC failed`) | Refais `git config http.postBuffer 524288000`, puis pousse niveau par niveau : `git add jour/zoom15 && git commit -m z15j && git push`, etc. |

## Crédits

Le fond de carte jour/nuit vient de l'**UESP** (https://maps.uesp.net/srmap/srmap.html). Les images sont issues de *The Elder Scrolls V: Skyrim* © Bethesda Softworks.
La mention « Fond de carte : UESP · © Bethesda » reste affichée dans l'appli : ne la retire pas.

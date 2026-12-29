# Rapport de version — Signal Lab 1.0.0-rc.1

Branche `signal-lab-v2` (non fusionnée, non déployée). Toutes les mesures sont locales (une machine
Linux, build de production servi avec les en-têtes de `vercel.json`), sauf mention contraire. Aucune
personne ni institution n'a validé ce projet ; aucune revue externe n'a encore eu lieu.

## 1. Ce qui a changé (depuis le lot A/B)

| Domaine | Changement |
|---|---|
| Contenu | 12 expériences de recherche (BER BPSK/QPSK/16-QAM, cosinus surélevé, égalisation ZF/MMSE/LMS, PLL, carte distance–Doppler FMCW, CFAR, RLS, transformation bilinéaire, polyphase, LPC/Levinson, Goertzel/DTMF, ROC) → **82 expériences**, 2 chapitres ajoutés |
| Simulation | 256-QAM devient une simulation mesurée (10 240 symboles, TES mesuré vs théorie) |
| URL | une page indexable par expérience `/signal/<id>` (titre, description, canonique, hreflang, contenu pré-rendu), `sitemap.xml` généré (86 URL), page 404, `?lang=` |
| Pédagogie | 5 niveaux, prérequis, références publiées par expérience ; **16 TP** dans l'Académie (énoncé, prédire puis vérifier, correction recalculée par les tests) |
| Atelier | restauration d'une session depuis le rapport JSON (analyse stricte) |
| Design / UX | en-tête commun à toutes les pages ; navigation mobile repliable ; typographie des formules corrigée |
| Accessibilité | corrections axe (contraste, liens dans le texte, régions défilables focalisables, cibles 24 px) |
| Performance | accueil : catalogue léger généré + couche d'animation mise en cache |
| Validation | niveaux de preuve L1–L4 ; PyWavelets (Haar) ; chemins indépendants (EDO, exponentielle matricielle, géométrie exacte) pour sine, phasor, exponential, doppler ; tests de mutation |
| Qualité | ESLint 10, ruff, Prettier, suite e2e Chrome (CDP, sans dépendance), CI 3 jobs (actions épinglées par SHA) |
| Documentation | README, ARCHITECTURE, USER_GUIDE, DEVELOPMENT, VALIDATION, TRACEABILITY (générée), REFERENCES (générée), LIMITATIONS, QUALITY, EXPERT-REVIEW, CHANGELOG, CONTRIBUTING, SECURITY, modèles d'issues |
| Version | 1.0.0-rc.1 ; les libellés antérieurs (v0.1 … 2.0) sont des étapes internes ; historique Git conservé |

Ampleur : 43 commits sur `main..signal-lab-v2`, 104 fichiers, +31 k / −1,5 k lignes.

## 2. Mesures avant / après

| Mesure | Avant (lot A/B) | Après (rc.1) |
|---|---|---|
| Expériences | 70 | 82 |
| Cas de validation scientifique | 147/147 (94 624 valeurs) | 226/226 (175 662 observations) |
| Preuve la plus forte par modèle | L1 39, L2 20, L3 9, L4 2 | L1 52, L2 25, L3 5, **L4 0** |
| Total validations (science + atelier + avancée) | — | 279 scénarios, 515 078 observations |
| Tests Node | 264/264 | 332/332 |
| Lint JS / Python | aucun linter | 0 / 0 |
| Mutation des validateurs | — | 7/7 fautes détectées |
| axe-core WCAG 2.2 A/AA | non mesuré | 0 violation sur 87 pages |
| Lighthouse mobile, accueil | 63 (TBT 2 760 ms) | 99–100 (TBT 60–90 ms) |
| Lighthouse mobile, `/signal/fourier` | — | 79 (LCP 1,7 s, TBT ~900 ms, CLS 0) |
| Latence d'interaction (proxy INP, bureau) | — | médiane 49 ms, max 140 ms, 0 > 200 ms |
| Firefox | non testé | 153 ESR : 83 pages sans erreur JS |
| URL par expérience | non (`#id`) | oui (82 pages statiques) |

Ce sont des mesures de laboratoire, pas des données utilisateurs réelles (aucune analytique, par choix).

## 3. Tests exécutés et références

- `npm test` (332), `npm run lint`, `npm run format:check`, `ruff check --select F,E9 scripts`.
- `validate-science.py --check`, `validate-workbench.py --check`, `validate-advanced.py --check`
  (NumPy 2.2.4, SciPy 1.15.3, PyWavelets 1.8.0).
- `npm run mutation` : 7 fautes physiques injectées dans une copie temporaire, toutes détectées.
- `npm run e2e` (Chrome headless) : 82 pages d'expérience, routage, Académie, atelier ; 0 violation CSP.
- axe-core 4.10.2, Lighthouse 12.3.0, Firefox via WebDriver BiDi.
- Références : `docs/REFERENCES.md` (ouvrages publiés : Oppenheim & Schafer, Proakis, Haykin, Kay, Richards,
  Van Trees, Vaidyanathan, Mallat, Lyons, Harris 1978, Cooley–Tukey 1965, Kalman 1960, etc.). Aucune
  référence inventée ; les bibliothèques de référence (NumPy, SciPy, PyWavelets) sont indépendantes du code JS.
- Ce que la validation **n'est pas** : ni validation expérimentale sur matériel, ni certification, ni revue
  par les pairs (voir `docs/VALIDATION.md`, `docs/LIMITATIONS.md`).

## 4. Anomalies résolues (sélection)

URL non indexables ; canonique erronée sur `/signal/` ; repli de développement servi en mode dist (200 au
lieu de 404) ; navigation mobile bloquante ; deux en-têtes différents ; 2 modèles reposant sur des propriétés
seules (haar, qam256) ; 256-QAM sans mesure ; accolades avalées dans ℋ{x} ; contrastes et liens (axe) ;
TBT de l'accueil 2,8 s ; doc périmée (« 8 problèmes », « Chromium seul ») ; fichier mal formaté.

## 5. Limitations restantes (non bloquantes, documentées)

1. CI GitHub : verte sur les 3 jobs (voir §7).
2. En-têtes de sécurité vérifiés localement seulement (à confirmer après déploiement par `curl -I`).
3. Safari/WebKit, appareils mobiles réels et lecteurs d'écran non testés ; pas d'audit WCAG indépendant.
4. Pages d'expérience : TBT mobile 630–930 ms (premier calcul de mise en page, analysé dans `docs/QUALITY.md`).
5. 5 modèles ont pour preuve la plus forte une réimplémentation (L3) : compressor, epicycles, quantization,
   reconstruct, step.
6. Pas de revue scientifique ni pédagogique externe ; traductions non relues par un locuteur natif.
7. Licence absente (décision du propriétaire) ; `reference.js` reste volumineux ; pas de typage.
8. Identité visuelle « JARVIS » non refaite : le design existant a été conservé et unifié.

## 6. Grille des 20 critères

| # | Critère | Lot A/B | rc.1 | Preuve / ce qui manque pour 10 |
|---|---|---|---|---|
| 1 | Rigueur scientifique | 8 | 8,5 | L4 0, mutation 7/7, bandes statistiques 5σ ; pas de revue par les pairs, 5 modèles L3 |
| 2 | Exactitude mathématique | 9 | 9 | 226 cas ; formules corrigées ; pas de relecture externe |
| 3 | Couverture DSP | 6 | 8 | 82 expériences dont communications, radar, estimation |
| 4 | Qualité des simulations | 7 | 8 | Monte-Carlo BER/QAM/ROC avec bandes binomiales ; pas de canal réel |
| 5 | Richesse fonctionnelle | 7 | 8 | restauration de session, URL par expérience ; pas d'annuler/rétablir |
| 6 | Pédagogie | 5 | 7,5 | 5 niveaux, prérequis, 16 TP corrigés et vérifiés ; non testé avec des apprenants |
| 7 | Design | 7 | 7,5 | en-tête unifié ; pas de refonte d'identité |
| 8 | UX | 6 | 8 | navigation mobile, URL partageables, restauration |
| 9 | Animations | 7 | 7 | inchangé (couche statique mise en cache) |
| 10 | Architecture | 6 | 7,5 | modules de recherche en greffons, catalogue et pages générés ; `reference.js` monolithique |
| 11 | Qualité du code | 6 | 8 | ESLint, ruff, Prettier, mutation, e2e ; pas de types |
| 12 | Performances | 8 | 8 | accueil 99–100 ; pages d'expérience 78–84, TBT 630–930 ms |
| 13 | Sécurité | 8 | 8 | CSP stricte, 0 violation locale ; prod non vérifiée |
| 14 | Accessibilité | 6 | 8 | axe 0/87 ; pas de lecteur d'écran ni d'audit indépendant |
| 15 | Mobile / navigateurs | 6 | 7 | Firefox 83 pages ; Safari et appareils réels non testés |
| 16 | Documentation | 7 | 9 | 14 documents dont 2 générés ; licence absente |
| 17 | Traductions | 8 | 8 | garde-fou automatique ; pas de relecture native |
| 18 | Originalité | 6 | 7 | preuve et traçabilité visibles par expérience |
| 19 | Reproductibilité | 9 | 9,5 | versions épinglées, `--check`, CI verte sur GitHub (Node 22, Python 3.12) ; pas de build reproductible au bit près |
| 20 | Valeur recruteurs | 6 | 7 | site complet et documenté ; licence absente |
| | **Moyenne** | **6,9** | **7,9** (7,925) | |

## 7. Dernier commit et GitHub Actions

Branche poussée par le propriétaire le 29/12/2026. Historique des exécutions GitHub Actions (workflow
« Validate », jobs `tests`, `science`, `e2e`) :

| Exécution | Commit | Résultat | Cause / correction |
|---|---|---|---|
| 52417743514 | `95c4d1b` | échec (`tests`) | Node 22 : `node --test tests/` résout `tests` comme un module → motif `tests/*.test.js` |
| 52418219405 | `48e4d85` | succès (3/3) | avertissement : actions en Node 20 dépréciées |
| 52418503388 | `e87f7aa` | succès (3/3) | actions passées en checkout v7.0.1, setup-node v7.2.0, setup-python v7.1.0 (épinglées par SHA) |
| 52420014757 | `e343a30` | succès (3/3) | — |

Le résultat du dernier commit (celui qui ajoute cette section) est visible dans l'onglet Actions.
Vercel a construit une prévisualisation de la branche (statut « success ») ; elle est protégée par
l'authentification Vercel, donc ses en-têtes n'ont pas pu être vérifiés depuis la session.

## 8. Procédure de publication (décisions du propriétaire)

1. `git push -u origin signal-lab-v2` ; vérifier les jobs `tests`, `science`, `e2e` dans Actions.
2. Prévisualisation Vercel de la branche (gratuite) ; vérifier `curl -I https://<preview>/signal/fourier`
   (CSP, X-Frame-Options), `/sitemap.xml`, une URL inexistante → 404.
3. Contre-audit externe (ChatGPT/Codex) sur la branche ; corriger ; nouvelle rc si nécessaire.
4. Choisir la licence ; passer `package.json` et `public/core/version.js` à `1.0.0` ; CHANGELOG daté.
5. Fusion dans `main`, tag `v1.0.0`, déploiement de production : décisions et actions du propriétaire.

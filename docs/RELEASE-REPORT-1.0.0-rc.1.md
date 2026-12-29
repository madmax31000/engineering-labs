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

| Mesure | Avant (lot A/B) | rc.1 actuelle (après contre-audit et mission finale) |
|---|---|---|
| Expériences | 70 | 82 |
| Cas de validation scientifique | 147/147 (94 624 valeurs) | 229/229 (180 270 observations) |
| Preuve la plus forte par modèle | L1 39, L2 20, L3 9, L4 2 | L1 54, L2 28, **L3 0, L4 0** |
| Total validations (science + atelier + avancée) | — | 282 scénarios, 519 686 observations |
| Tests Node | 264/264 | 342/342 (+ 8/8 tests Python des validateurs) |
| Lint JS / Python | aucun linter | 0 / 0 |
| Mutation des validateurs | — | 22/22 fautes détectées, référence valide exigée |
| axe-core WCAG 2.2 A/AA | non mesuré | 0 violation sur 344 analyses (89 pages FR + 83 EN, bureau et mobile) |
| Lighthouse mobile, accueil | 63 (TBT 2 760 ms) | 100 (TBT médian 61 ms) |
| Lighthouse mobile, 82 pages d'expérience (3 mesures/page) | 0/82 aux objectifs (réf. `b5ae5b9` : TBT médian 339 ms, max 683 ms) | **82/82** aux objectifs (TBT médian 96 ms, pire médiane 176 ms ; LCP ≤ 2,13 s ; CLS 0) |
| Lighthouse mobile, atelier / parcours | — | 281 ms / 253 ms : **objectif TBT non atteint** |
| Latence d'interaction (proxy INP, bureau) | — | médiane 28 ms, max 133 ms, 0 > 200 ms |
| Firefox | non testé | 153.8 ESR : 82 pages hydratées et exactes, interaction, 6 autres pages ; 0 erreur |
| URL par expérience | non (`#id`) | oui (82 pages statiques) |

Ce sont des mesures de laboratoire, pas des données utilisateurs réelles (aucune analytique, par choix).
Détail par page : `docs/PERFORMANCE.md` ; méthode et suites : `docs/QUALITY.md`.

## 3 bis. Contre-audit de `fb5bd5f` et mission finale (29/12/2026)

- Trois défauts du contre-audit reproduits puis corrigés (comparaison complexe, listes tronquées,
  mutations comptées sans interpréteur) ; tests de régression permanents ; 17 mutations en CI.
- Les 5 modèles L3 ont reçu un chemin indépendant L1/L2 (plus aucun modèle L3 ou L4 au plus fort).
- Performance : pré-rendu complet et hydratation, groupes de modèles chargés à la demande, premier calcul
  dans un Web Worker, dessin progressif ; `/signal/` pré-rend l'expérience par défaut ; parcours et
  atelier allégés. Vérifié sur 82 pages : premier dessin issu du Worker, DOM conservé, rendu identique
  à un rendu sur le fil principal.
- Corrigés pendant la vérification : deux cibles tactiles < 24 px (WCAG 2.2), noms accessibles anglais
  sur les pages françaises (`Language`, `Experiments`, spectrogramme et DSP de l'atelier), résumés
  pré-rendus dont le bruit flottant différait entre Node et le navigateur.

## 3 ter. Second contre-audit, de `fd3090d` (29/12/2026)

Aucune erreur trouvée dans les calculs livrés ; deux défauts des validateurs, reproduits sur des copies
jetables avant correction :

| Défaut | Avant (`fd3090d`) | Après |
|---|---|---|
| Inventaire incomplet : `eye` retiré de l'export | 81/81 modèles, 225/225 cas, code 0 | `FAIL inventory`, code 1 |
| Taille de FFT forcée à 256 dans `timeFrequency` | 19/19 scénarios et 28/28 tests JS, code 0 | `STFT geometry mismatch`, code 1 |
| Complément : bruit de eye, autocorrelation et matched multiplié par 1,01 | 226/226 cas, code 0 | trois mutations détectées |

- Les états par défaut de ces trois modèles sont validés avec leur bruit, régénéré en Python : écarts
  absolus maximaux 4,4 × 10⁻¹⁶, 7,8 × 10⁻¹⁶ et 1,8 × 10⁻¹⁵ ; retard de 25 échantillons retrouvé.
- Mutation : 17/17 à `fd3090d` (résultat historique) ; 19 avec le patch fourni ; 22/22 avec les trois
  mutations du bruit.
- Performance, axe et Firefox n'ont pas été remesurés : aucun modèle ni fichier d'interface ne change.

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
4. Atelier (TBT 281 ms) et parcours (253 ms) au-dessus de l'objectif de 200 ms ; 15 pages d'expérience ont au moins une mesure > 200 ms (médianes toutes < 200 ms).
5. 28 modèles reposent au mieux sur L2 (forme close ou autre chemin de calcul), qui peut partager une
   hypothèse de modélisation avec le code ; aucun ne repose plus sur L3.
6. Pas de revue scientifique ni pédagogique externe ; traductions non relues par un locuteur natif.
7. Licence absente (décision du propriétaire) ; `reference.js` reste volumineux ; pas de typage.
8. Identité visuelle « JARVIS » non refaite : le design existant a été conservé et unifié.

## 6. Grille des 20 critères

| # | Critère | Lot A/B | rc.1 | Preuve / ce qui manque pour 10 |
|---|---|---|---|---|
| 1 | Rigueur scientifique | 8 | 9 | L3 0, L4 0, mutation 22/22 avec référence valide, bandes statistiques 5σ ; pas de revue par les pairs |
| 2 | Exactitude mathématique | 9 | 9 | 229 cas ; formules corrigées ; pas de relecture externe |
| 3 | Couverture DSP | 6 | 8 | 82 expériences dont communications, radar, estimation |
| 4 | Qualité des simulations | 7 | 8 | Monte-Carlo BER/QAM/ROC avec bandes binomiales ; pas de canal réel |
| 5 | Richesse fonctionnelle | 7 | 8 | restauration de session, URL par expérience ; pas d'annuler/rétablir |
| 6 | Pédagogie | 5 | 7,5 | 5 niveaux, prérequis, 16 TP corrigés et vérifiés ; non testé avec des apprenants |
| 7 | Design | 7 | 7,5 | en-tête unifié ; pas de refonte d'identité |
| 8 | UX | 6 | 8 | navigation mobile, URL partageables, restauration |
| 9 | Animations | 7 | 7 | inchangé (couche statique mise en cache) |
| 10 | Architecture | 6 | 8 | pré-rendu + hydratation, groupes chargés à la demande, Worker ; `reference.js` monolithique |
| 11 | Qualité du code | 6 | 8 | ESLint, ruff, Prettier, mutation, e2e ; pas de types |
| 12 | Performances | 8 | 8,5 | 82/82 pages d'expérience aux objectifs ; atelier et parcours > 200 ms ; mesures de laboratoire |
| 13 | Sécurité | 8 | 8 | CSP stricte, 0 violation locale ; prod non vérifiée |
| 14 | Accessibilité | 6 | 8 | axe 0 violation / 344 analyses FR+EN ; pas de lecteur d'écran ni d'audit indépendant |
| 15 | Mobile / navigateurs | 6 | 7 | Firefox 82 pages fonctionnelles, 390/768/1440 px émulés ; Safari et appareils réels non testés |
| 16 | Documentation | 7 | 9 | 14 documents dont 2 générés ; licence absente |
| 17 | Traductions | 8 | 8 | garde-fou automatique ; pas de relecture native |
| 18 | Originalité | 6 | 7 | preuve et traçabilité visibles par expérience |
| 19 | Reproductibilité | 9 | 9,5 | versions épinglées, `--check`, CI verte sur GitHub (Node 22, Python 3.12) ; pas de build reproductible au bit près |
| 20 | Valeur recruteurs | 6 | 7 | site complet et documenté ; licence absente |
| | **Moyenne** | **6,9** | **8,0** (8,00) | |

## 7. Dernier commit et GitHub Actions

Branche poussée par le propriétaire le 29/12/2026. Historique des exécutions GitHub Actions (workflow
« Validate », jobs `tests`, `science`, `e2e`) :

| Exécution | Commit | Résultat | Cause / correction |
|---|---|---|---|
| 52417743514 | `95c4d1b` | échec (`tests`) | Node 22 : `node --test tests/` résout `tests` comme un module → motif `tests/*.test.js` |
| 52418219405 | `48e4d85` | succès (3/3) | avertissement : actions en Node 20 dépréciées |
| 52418503388 | `e87f7aa` | succès (3/3) | actions passées en checkout v7.0.1, setup-node v7.2.0, setup-python v7.1.0 (épinglées par SHA) |
| 52420014757 | `e343a30` | succès (3/3) | — |
| 52420269012 | `fb5bd5f` | succès (3/3) | — |
| 52426246430 | `6759032` | succès (3/3) | patch du contre-audit, tests de régression |
| 52429082869 | `b5ae5b9` | succès (3/3) | chemins indépendants des 5 modèles L3 |
| 52569283322 | `1096186` | échec (`e2e`) | contrôle « DOM conservé » sujet à une course (capture 100 ms après la navigation) : 81/82 en CI |
| 52570114672 | `6d95b79` | succès (3/3) | contrôle par observateur installé avant l'analyse + contrôle négatif ; 82/82 en CI |
| 52570697076 | `fd3090d` | succès (3/3) | version examinée par le second contre-audit |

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

# REPRISE — état de travail Signal Lab (branche `signal-lab-v2`)

Fichier de reprise : permet de reprendre sans réanalyser le dépôt. Mis à jour à chaque groupe de travail.

## Cible
Version candidate **v1.0.0-rc.1** (première publication officielle : v1.0.0). Interdits : merge dans `main`, déploiement de production, changement de licence, dépenses, mention d'autres projets dans l'interface.

## Commandes de reprise
```bash
git switch signal-lab-v2 && git log --oneline -15
npm test                                   # tests JS (node --test)
npm run build                              # build statique dans dist/
npm run format:check                       # Prettier
python3 -m pip install -r requirements.txt # numpy 2.2.4, scipy 1.15.3, PyWavelets 1.8.0
python3 scripts/validate-science.py --check
python3 scripts/validate-workbench.py --check
python3 scripts/validate-advanced.py --check
npm run lint && npm run mutation          # ESLint ; tests de mutation des validateurs
npm run build && node scripts/serve.mjs --dist & npm run e2e   # e2e (Node 22, ou --experimental-websocket)
node scripts/serve.mjs                     # http://127.0.0.1:4173 avec les en-têtes de prod
```

## État (mis à jour au commit courant, voir `git log -1`)
- 82 expériences (70 d'origine + 12 nouvelles : rls, bilinear, polyphase, lpc, goertzel, roc, ber, raisedcosine, equalization, pll, rangedoppler, cfar).
- Validation science : 82/82 modèles, 226/226 cas, 175 662 observations ; niveau le plus fort L1 52, L2 25, L3 5, L4 0. Atelier 34 scénarios, avancée 19. Total 279 scénarios, 515 078 observations.
- Tests JS : 332/332 ; ESLint et ruff propres ; Prettier propre ; e2e Chromium : tout passe (82 pages + routage + atelier).
- axe-core WCAG 2.2 A/AA : 0 violation sur 87 pages. Firefox 153 ESR (BiDi) : 83 pages sans erreur JS.
- Lighthouse mobile (labo, build local) : accueil perf 99-100, LCP 1,5 s, TBT 60-90 ms, CLS 0 ; /signal/fourier 79 (TBT ~900 ms). Latence d'interaction médiane 49 ms, max 140 ms. Mutation 7/7.
- URL indexables /signal/<id>, sitemap, 404, ?lang=en. Atelier : restauration de session JSON. Parcours : 16 TP vérifiés.
- Docs : README, ARCHITECTURE, USER_GUIDE, DEVELOPMENT, VALIDATION, LIMITATIONS, EXPERT-REVIEW, REFERENCES, TRACEABILITY, CHANGELOG, CONTRIBUTING, SECURITY, QUALITY, RELEASE-REPORT-1.0.0-rc.1 (rapport final et grille des 20 critères).

## Anomalies ouvertes
- Safari non testable sur cette machine (Linux) ; pas de lecteur d'écran réel testé.
- 5 modèles dont la preuve la plus forte est L3 (réimplémentation) : compressor, epicycles, quantization, reconstruct, step.
- Licence : décision du propriétaire.
- TBT des pages d'expérience (~900 ms mobile) : tous les modèles sont analysés au chargement (piste : chargement par chapitre).

## Prochaine action prioritaire
1. Branche poussée ; CI verte (run 52420014757 sur e343a30, jobs tests/science/e2e). Prévisualisation Vercel construite (protégée par SSO : vérifier les en-têtes connecté).
2. Contre-audit externe, puis tag v1.0.0 et déploiement (hors session).

## Journal
- rc.1 en CI — correctif `node --test` (Node 22), actions Node 24 épinglées, analyse TBT documentée.
- rc.1 finalisée — en-tête commun, 256-QAM mesurée, Haar (PyWavelets), chemins indépendants sine/phasor/exponential/doppler, mutation, rapport final.
- rc.1 — 12 expériences, URL indexables, lint, e2e, a11y, perf, docs, TP, mobile (voir CHANGELOG.md).
- rc.1 en cours — numérotation 1.0.0-rc.1 ; lots A et B terminés (voir `git log main..signal-lab-v2`).

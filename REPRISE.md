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

## État (mission finale 1.0, 29/12/2026 — voir `git log -1`)
- 82 expériences. Validation science : 82/82 modèles, 229/229 cas, 180 270 observations ; niveau le plus fort L1 54, L2 28, L3 0, L4 0 ; vérifications L1 465, L2 520, L3 122, L4 53. Atelier 34/34, avancée 19/19. Total 282 scénarios, 519 686 observations.
- Tests : Node 342/342, Python 8/8 (`scripts/tests`), ESLint/ruff/Prettier propres, validateurs `-W error --check`, mutation 22/22 (référence valide exigée).
- e2e Chromium : tout passe, dont Worker + hydratation identique au rendu principal sur 82 pages. Firefox 153.8 ESR (BiDi, script hors dépôt) : 82/82 + 6 pages, 0 erreur. axe : 344 analyses, 0 violation. Balayage fonctionnel : 390 contrôles FR/EN, reset, mise en page 390/768/1440 px : 0 défaut.
- Lighthouse mobile 3 mesures/page (`docs/PERFORMANCE.md`) : 82/82 pages d'expérience aux objectifs (TBT médian 96 ms, pire 176 ms ; réf. b5ae5b9 0/82, 339 ms). `/signal/` 617 → 96 ms. Atelier 281 ms et parcours 253 ms : objectif non atteint. Proxy INP : médiane 28 ms, max 133 ms.
- Architecture : pré-rendu + hydratation (`views.js`), groupes (`groups.js`), Worker (`run-worker.js`), dessin progressif ; voir `docs/ARCHITECTURE.md`.
- Sauvegarde du travail avant commit : `~/signal-lab-backups/2026-12-29-perf/`.
- Outils de mesure (hors dépôt, scratchpad de session, éphémères) : lh.mjs, perfmd.py, axe.mjs, ff.mjs, func.mjs, inp.mjs.

## Anomalies ouvertes
- Atelier (TBT 281 ms) et parcours (253 ms) au-dessus de 200 ms (rendu JS de 300 et 790 éléments ; `content-visibility` essayé : CLS 0,31, rejeté). Piste : pré-rendu du parcours au build.
- rangedoppler : objectif atteint sur 6 mesures (médiane 101 ms), pas sur les 3 de la campagne (231 ms, une mesure perturbée).
- Safari non testable (Linux) ; pas de lecteur d'écran réel ni d'appareil réel ; pas de revue externe.
- Licence : décision du propriétaire (aucun fichier de licence).
- Pages anglaises rendues côté client (pas d'hydratation).

## Prochaine action prioritaire
1. CI verte sur `fd3090d` (run 52570697076, 3/3 jobs) ; vérifier celle du commit du second contre-audit (onglet Actions).
2. Décisions du propriétaire : licence, fusion dans `main`, tag v1.0.0, déploiement.

## Journal
- Second contre-audit (fd3090d) — inventaire figé des modèles et cas (`CASE_COUNTS`, à tenir à jour), taille de FFT demandée imposée, bruit par défaut validé pour eye/autocorrelation/matched, 22 mutations.
- Mission finale 1.0 — vérification complète, Lighthouse 82×3 avant/après, corrections a11y/i18n/hydratation, /signal/, atelier, parcours, docs.
- rc.1 en CI — correctif `node --test` (Node 22), actions Node 24 épinglées, analyse TBT documentée.
- rc.1 finalisée — en-tête commun, 256-QAM mesurée, Haar (PyWavelets), chemins indépendants sine/phasor/exponential/doppler, mutation, rapport final.
- rc.1 — 12 expériences, URL indexables, lint, e2e, a11y, perf, docs, TP, mobile (voir CHANGELOG.md).
- rc.1 en cours — numérotation 1.0.0-rc.1 ; lots A et B terminés (voir `git log main..signal-lab-v2`).

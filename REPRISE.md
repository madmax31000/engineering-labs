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
python3 -m pip install -r requirements.txt # numpy 2.2.4, scipy 1.15.3
python3 scripts/validate-science.py --check
python3 scripts/validate-workbench.py --check
python3 scripts/validate-advanced.py --check
node scripts/serve.mjs                     # http://127.0.0.1:4173 avec les en-têtes de prod
```

## État
Voir la section « Journal » ci-dessous (le plus récent en haut).

## Journal
- rc.1 en cours — numérotation 1.0.0-rc.1 ; lots A et B terminés (voir `git log main..signal-lab-v2`).

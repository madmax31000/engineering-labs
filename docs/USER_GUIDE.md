# User guide / Guide utilisateur

- [Français](#français)
- [English](#english)

## Français

### Le laboratoire (`/signal/`)

- Chaque expérience a sa propre adresse : `/signal/<id>`, par exemple `/signal/fourier` ou `/signal/rangedoppler`.
  Les anciens liens `/signal/#<id>` sont redirigés automatiquement.
- La colonne de gauche classe les 82 expériences en 13 chapitres ; le champ « Rechercher » filtre par nom.
  « Programme complet » (`/signal/#programme`) affiche le catalogue, « Méthodologie » (`/signal/#methodologie`)
  les chiffres de validation publiés.
- Sous le titre : le niveau (Découverte, Fondamentaux, Intermédiaire, Ingénieur, Avancé) et les expériences
  prérequises, cliquables.
- Les curseurs et listes modifient les paramètres ; les métriques et graphiques sont recalculés. « ↺ »
  rétablit les valeurs par défaut, « Expérience suivante » passe à la suivante.
- Le panneau « Modèle mathématique » donne les équations ; « Interprétation et limites » les hypothèses et
  les limites du modèle, puis les références bibliographiques.
- Langue : boutons FR/EN (choix mémorisé dans le navigateur) ou paramètre d’adresse `?lang=en` / `?lang=fr`.
  En français, les nombres utilisent la virgule décimale.
- Chaque graphique dispose d’une alternative textuelle (résumé et tableau de valeurs échantillonnées) lue
  par les lecteurs d’écran. Les animations respectent la préférence « réduire les animations ».

### L’atelier (`/workbench/`)

1. **Source.** « Importer WAV / CSV », « Signal de démonstration », le « Générateur de signaux » (sinus,
   chirp, deux tons, impulsion ; bruit pseudo-aléatoire à graine fixe, donc reproductible) ou
   « Acquisition USB / série ».
   - WAV : PCM 8/16/24/32 bits ou float32, mono ou stéréo (canal sélectionnable ou moyenne).
   - CSV : une colonne de valeurs (indiquer la fréquence d’échantillonnage avant l’import), ou deux
     colonnes temps (s) / valeur, séparées par `,`, `;` ou tabulation. La **virgule décimale** des exports
     de tableur français est acceptée lorsque les colonnes sont séparées par `;` ou une tabulation. Un
     fichier séparé par des virgules utilise toujours la virgule comme séparateur de colonnes. L’en-tête
     peut contenir des accents et des unités (µ, °, %).
   - Le pas de temps doit être régulier à 0,1 % près ; un échantillonnage irrégulier est refusé, jamais
     rééchantillonné en silence. Limites : 524 288 échantillons par canal, 32 Mo par fichier.
2. **Chaîne de traitement.** Jusqu’à 12 opérations : passe-bas, passe-haut, passe-bande, coupe-bande,
   moyenne glissante, gain, retrait de la composante DC, normalisation crête. Chaque étape peut être
   désactivée, déplacée (flèches ou glisser) ou supprimée. Cliquer sur un nœud du « Flux de traitement »
   analyse et exporte le signal à cette étape. Les filtres sont causaux, à état initial nul.
3. **Analyse.** Vue temporelle (fenêtre et position réglables), spectre unilatéral (taille FFT, fenêtre
   Hann ou rectangulaire ; les tailles plus longues que le signal sont désactivées), spectrogramme, densité
   spectrale de puissance de type Welch, statistiques (moyenne, RMS, crête, pic spectral) et indicateurs
   descriptifs (facteur de crête, dépassements de seuil, passages par zéro). Ces indicateurs ne constituent
   pas un détecteur de défauts validé.
4. **Exports.** CSV (temps, entrée, sortie), WAV mono float32 (sans écrêtage), JSON (chaîne, réglages,
   statistiques, générateur), fonction Python/SciPy et MATLAB/Octave reproduisant la chaîne, rapport
   imprimable (« Enregistrer au format PDF » dans la boîte d’impression du navigateur).
5. **Restaurer une session.** « Restaurer (JSON) » relit un rapport JSON exporté : chaîne, réglages
   d’analyse et, pour une source synthétique, le générateur, ce qui reproduit exactement les résultats. Un
   fichier non conforme est refusé avec un message précis.
6. **Acquisition série.** Avec un navigateur compatible Web Serial (Chromium) : 115 200 bauds, une valeur
   numérique par ligne, 10 000 échantillons au plus. Un exemple Arduino Uno est fourni
   (`serial-acquisition.ino`). La fréquence d’échantillonnage est nominale et les codes ADC ne sont pas
   étalonnés : aucune mesure n’est présentée comme calibrée.

### Le parcours (`/academy/`)

Huit problèmes bilingues, chacun relié à l’expérience qui permet de vérifier la réponse. La progression est
enregistrée dans le navigateur.

### Confidentialité

Tout est calculé localement dans le navigateur. Aucun fichier, aucune mesure et aucune donnée personnelle
n’est envoyé à un serveur ; il n’y a ni compte, ni suivi, ni cookie publicitaire. Seuls la langue et la
progression du parcours sont stockés dans le `localStorage` du navigateur.

## English

### The lab (`/signal/`)

- Every experiment has its own address, `/signal/<id>` (e.g. `/signal/fourier`, `/signal/rangedoppler`).
  Legacy links `/signal/#<id>` are redirected.
- The left column lists the 82 experiments in 13 chapters; “Search” filters by name. “Full curriculum”
  (`/signal/#programme`) shows the catalogue and “Methodology” (`/signal/#methodologie`) the published
  validation figures.
- Under the title: the level (Discovery, Fundamentals, Intermediate, Engineer, Advanced) and clickable
  prerequisite experiments.
- Sliders and lists change the parameters; metrics and charts are recomputed. “↺” restores defaults and
  “Next experiment” moves on.
- “Mathematical model” shows the equations; “Interpretation and limitations” the hypotheses and limits of
  the model, followed by references.
- Language: FR/EN buttons (remembered in the browser) or the URL parameter `?lang=en` / `?lang=fr`.
- Every chart has a text alternative (summary and a table of sampled values) for screen readers.
  Animations follow the “reduce motion” preference.

### The workbench (`/workbench/`)

1. **Source.** “Import WAV / CSV”, “Demonstration signal”, the “Signal generator” (sine, chirp, two tones,
   impulse; pseudo-random noise with a fixed seed, hence reproducible) or “USB / serial acquisition”.
   - WAV: PCM 8/16/24/32-bit or float32, mono or stereo (selectable channel or average).
   - CSV: one value column (enter the sample rate before importing), or two columns time (s) / value
     separated by `,`, `;` or tab. A **decimal comma** (French spreadsheet exports) is accepted when columns
     are separated by `;` or tab; a comma-separated file always treats the comma as the column separator.
     Headers may contain accented letters and units (µ, °, %).
   - The time step must be uniform within 0.1 %; irregular sampling is rejected, never silently resampled.
     Limits: 524,288 samples per channel, 32 MiB per file.
2. **Processing chain.** Up to 12 operations: low-pass, high-pass, band-pass, notch, moving average, gain,
   DC removal, peak normalization. Each stage can be bypassed, moved (arrows or drag) or removed. Clicking a
   node of the processing flow analyses and exports the signal at that stage. Filters are causal with zero
   initial state.
3. **Analysis.** Time view (adjustable window and position), one-sided spectrum (FFT size, Hann or
   rectangular window; sizes longer than the signal are disabled), spectrogram, Welch-type power spectral
   density, statistics (mean, RMS, peak, spectral peak) and descriptive indicators (crest factor, threshold
   exceedance, zero crossings). These indicators are not a validated defect detector.
4. **Exports.** CSV (time, input, output), mono float32 WAV (no clipping), JSON (chain, settings,
   statistics, generator), Python/SciPy and MATLAB/Octave functions reproducing the chain, printable report
   (choose “Save as PDF” in the browser print dialog).
5. **Restore a session.** “Restore (JSON)” reads an exported JSON report: chain, analysis settings and, for a
   synthetic source, the generator, so results are reproduced exactly. Non-conforming files are rejected
   with a specific message.
6. **Serial acquisition.** In a browser supporting Web Serial (Chromium): 115,200 baud, one numeric value per
   line, at most 10,000 samples. An Arduino Uno example is provided (`serial-acquisition.ino`). The sample
   rate is nominal and ADC codes are uncalibrated: no measurement is presented as calibrated.

### Academy (`/academy/`)

Eight bilingual problems, each linked to the experiment that lets you check the answer. Progress is stored
in the browser.

### Privacy

Everything is computed locally in the browser. No file, measurement or personal data is sent to a server;
there is no account, no tracking and no advertising cookie. Only the language choice and academy progress
are stored in the browser’s `localStorage`.

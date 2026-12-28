// Travaux pratiques (practical labs). Every numerical answer is stored in `answers`
// and inserted in the texts through {key} placeholders, so that tests/academy.test.js
// can recompute each one with an independent formula and check it against the
// experiment's run() output for the parameters given in `steps`.
// Texts: [français, English]. Levels: indices of LEVELS in ../signal/metadata.js.
export const labs = [
  {
    id: 'vibration-aliasing',
    level: 0,
    experiments: ['sampling'],
    refs: ['shannon1949', 'oppenheim2010'],
    title: ['Capteur de vibration sous-échantillonné', 'Undersampled vibration sensor'],
    objectives: [
      ['Calculer une fréquence repliée.', 'Compute an aliased frequency.'],
      ['Choisir une fréquence d’échantillonnage minimale.', 'Choose a minimum sampling rate.']
    ],
    context: [
      'Un enregistreur de maintenance mesure la vibration d’un roulement. Le défaut recherché produit une raie à 35 Hz, mais l’enregistreur échantillonne à 50 Hz sans filtre anti-repliement.',
      'A maintenance logger measures the vibration of a bearing. The fault of interest produces a 35 Hz line, but the logger samples at 50 Hz without an anti-aliasing filter.'
    ],
    steps: [
      [
        'Ouvrez l’expérience Échantillonnage et réglez f = 35 Hz, fₛ = 50 Hz.',
        'Open the Sampling & aliasing experiment and set f = 35 Hz, fₛ = 50 Hz.'
      ],
      [
        'Relevez la fréquence repliée, puis réglez fₛ = 80 Hz.',
        'Read the aliased frequency, then set fₛ = 80 Hz.'
      ]
    ],
    questions: [
      [
        'À quelle fréquence la raie de 35 Hz apparaît-elle dans le spectre échantillonné à 50 Hz ?',
        'At which frequency does the 35 Hz line appear when sampled at 50 Hz?'
      ],
      [
        'Quelle fréquence d’échantillonnage minimale (strictement) faut-il pour observer 35 Hz sans repliement ?',
        'What minimum sampling rate (strictly) is required to observe 35 Hz without aliasing?'
      ]
    ],
    predict: [
      'Prédisez la fréquence apparente si fₛ = 60 Hz, puis vérifiez.',
      'Predict the apparent frequency for fₛ = 60 Hz, then verify.'
    ],
    answers: { alias50: [15, 'Hz', 0], fsmin: [70, 'Hz', 0], alias60: [25, 'Hz', 0] },
    correction: [
      [
        'La raie se replie dans [0, fₛ/2] : |35 − 50| = {alias50}. Rien dans le spectre ne permet de distinguer cette raie d’une vraie vibration à cette fréquence.',
        'The line folds into [0, fₛ/2]: |35 − 50| = {alias50}. Nothing in the spectrum distinguishes it from a genuine vibration at that frequency.'
      ],
      [
        'Le théorème d’échantillonnage impose fₛ > 2 × 35 = {fsmin}. En pratique, on prend une marge (par exemple 80 Hz ou plus) pour laisser une bande de transition au filtre anti-repliement.',
        'The sampling theorem requires fₛ > 2 × 35 = {fsmin}. In practice a margin is taken (for example 80 Hz or more) to leave a transition band for the anti-aliasing filter.'
      ],
      ['Prédiction : |35 − 60| = {alias60}.', 'Prediction: |35 − 60| = {alias60}.']
    ],
    mistakes: [
      [
        'Croire qu’un fₛ légèrement supérieur à 2f suffit sans filtre analogique.',
        'Believing that fₛ slightly above 2f is enough without an analogue filter.'
      ],
      [
        'Interpréter la raie repliée comme une seconde source de vibration.',
        'Interpreting the aliased line as a second vibration source.'
      ]
    ]
  },
  {
    id: 'adc-resolution',
    level: 0,
    experiments: ['quantization'],
    refs: ['oppenheim2010'],
    title: [
      'Résolution d’un convertisseur analogique-numérique',
      'Analogue-to-digital converter resolution'
    ],
    objectives: [
      [
        'Relier nombre de bits et rapport signal sur bruit de quantification.',
        'Relate bit count and quantization signal-to-noise ratio.'
      ],
      [
        'Mesurer l’effet d’un signal qui n’utilise pas toute la pleine échelle.',
        'Measure the effect of a signal that does not use the full scale.'
      ]
    ],
    context: [
      'Un microphone de mesure alimente un convertisseur de 8 bits. On souhaite savoir quel SNR attendre et combien de bits seraient nécessaires pour atteindre 70 dB. L’expérience quantifie 256 échantillons d’un sinus.',
      'A measurement microphone feeds an 8-bit converter. We want the expected SNR and the number of bits needed to reach 70 dB. The experiment quantizes 256 samples of a sine.'
    ],
    steps: [
      [
        'Ouvrez Quantification, réglez 8 bits et une amplitude de 1 (pleine échelle).',
        'Open Quantization, set 8 bits and an amplitude of 1 (full scale).'
      ],
      [
        'Réduisez l’amplitude à 0,5, puis testez 11 et 12 bits à pleine échelle.',
        'Reduce the amplitude to 0.5, then test 11 and 12 bits at full scale.'
      ]
    ],
    questions: [
      [
        'Quel SNR théorique attendez-vous pour 8 bits à pleine échelle ?',
        'Which theoretical SNR do you expect for 8 bits at full scale?'
      ],
      [
        'De combien le SNR baisse-t-il quand l’amplitude est divisée par deux ?',
        'By how much does the SNR drop when the amplitude is halved?'
      ],
      ['Combien de bits faut-il pour dépasser 70 dB ?', 'How many bits are needed to exceed 70 dB?']
    ],
    predict: [
      'Prédisez le SNR à 12 bits, puis vérifiez.',
      'Predict the SNR at 12 bits, then verify.'
    ],
    answers: {
      snr8: [49.9, 'dB', 1],
      drop: [6.0, 'dB', 1],
      bmin: [11.3, '', 1],
      bits70: [12, 'bits', 0],
      snr12: [74.0, 'dB', 1]
    },
    correction: [
      [
        'Pour un sinus pleine échelle et un bruit de quantification uniforme, SNR ≈ 6,02 b + 1,76 dB, soit {snr8} pour b = 8. La mesure diffère de quelques dixièmes de dB : sur cinq périodes et 256 échantillons, l’erreur n’est pas exactement uniforme.',
        'For a full-scale sine and uniform quantization noise, SNR ≈ 6.02 b + 1.76 dB, i.e. {snr8} for b = 8. The measurement differs by a few tenths of a dB: over five periods and 256 samples the error is not exactly uniform.'
      ],
      [
        'Diviser l’amplitude par deux divise la puissance du signal par quatre sans changer le bruit : perte de 20 log₁₀ 2 = {drop}.',
        'Halving the amplitude divides the signal power by four without changing the noise: a loss of 20 log₁₀ 2 = {drop}.'
      ],
      [
        'Il faut 6,02 b + 1,76 > 70, donc b > {bmin} : {bits70}. La simulation confirme : 11 bits restent sous 70 dB, 12 bits donnent environ {snr12}.',
        'We need 6.02 b + 1.76 > 70, so b > {bmin}: {bits70}. The simulation confirms it: 11 bits stay below 70 dB, 12 bits give about {snr12}.'
      ]
    ],
    mistakes: [
      [
        'Oublier que la formule suppose la pleine échelle.',
        'Forgetting that the formula assumes full scale.'
      ],
      [
        'Confondre bits nominaux et bits effectifs (ENOB) d’un convertisseur réel.',
        'Confusing nominal bits and effective bits (ENOB) of a real converter.'
      ]
    ]
  },
  {
    id: 'two-tone-resolution',
    level: 1,
    experiments: ['zeropad'],
    refs: ['oppenheim2010', 'harris1978'],
    title: ['Séparer deux raies proches', 'Separating two close lines'],
    objectives: [
      [
        'Distinguer espacement des bins et résolution physique.',
        'Distinguish bin spacing from physical resolution.'
      ],
      [
        'Montrer que le zero padding n’améliore pas la résolution.',
        'Show that zero padding does not improve resolution.'
      ]
    ],
    context: [
      'Un analyseur observe 128 échantillons à fₛ = 512 Hz (durée 0,25 s) contenant deux raies de même amplitude, à 40 Hz et 40 Hz + Δ. La FFT est complétée par des zéros jusqu’à 1024 points.',
      'An analyser observes 128 samples at fₛ = 512 Hz (0.25 s) containing two equal-amplitude lines at 40 Hz and 40 Hz + Δ. The FFT is zero-padded to 1024 points.'
    ],
    steps: [
      [
        'Ouvrez Zero padding et résolution, longueur FFT 1024, écart 3 Hz.',
        'Open Zero padding & resolution, FFT length 1024, separation 3 Hz.'
      ],
      [
        'Augmentez l’écart d’un hertz à la fois jusqu’à voir deux maxima distincts.',
        'Increase the separation one hertz at a time until two distinct maxima appear.'
      ]
    ],
    questions: [
      [
        'Quel est l’espacement des bins avec 1024 points ?',
        'What is the bin spacing with 1024 points?'
      ],
      ['Quelle est la résolution de Rayleigh 1/T ?', 'What is the Rayleigh resolution 1/T?'],
      [
        'À partir de quel écart entier les deux raies sont-elles séparées ?',
        'From which integer separation are the two lines resolved?'
      ]
    ],
    predict: [
      'Prédisez si passer de 1024 à 128 points change l’écart minimal séparable, puis vérifiez.',
      'Predict whether going from 1024 to 128 points changes the minimum resolvable separation, then verify.'
    ],
    answers: {
      bin: [0.5, 'Hz', 1],
      rayleigh: [4, 'Hz', 0],
      resolved: [3, 'Hz', 0],
      resolved128: [7, 'Hz', 0]
    },
    correction: [
      [
        'Espacement des bins : Δf_bin = fₛ / N_FFT = 512 / 1024 = {bin}.',
        'Bin spacing: Δf_bin = fₛ / N_FFT = 512 / 1024 = {bin}.'
      ],
      [
        'La durée observée est 128 / 512 = 0,25 s, donc 1/T = {rayleigh} : c’est la largeur à mi-lobe de la fenêtre rectangulaire, indépendante du zero padding.',
        'The observed duration is 128 / 512 = 0.25 s, so 1/T = {rayleigh}: this is the half main-lobe width of the rectangular window, independent of zero padding.'
      ],
      [
        'Avec un critère de creux d’au moins 10 % entre les deux raies, la séparation apparaît à partir de {resolved}, du même ordre que 1/T ; la valeur exacte dépend de la phase relative des deux sinus.',
        'With a criterion of a dip of at least 10 % between the lines, separation appears from {resolved}, of the same order as 1/T; the exact value depends on the relative phase of the two sines.'
      ],
      [
        'Prédiction : avec 128 points, le creux n’est visible qu’à partir de {resolved128}. Le zero padding ne modifie pas la transformée de Fourier à temps discret : il l’échantillonne plus finement et rend visible un creux qui existait déjà. Il n’ajoute aucune information et ne remplace pas une observation plus longue.',
        'Prediction: with 128 points the dip is visible only from {resolved128}. Zero padding does not change the discrete-time Fourier transform: it samples it more finely and reveals a dip that already existed. It adds no information and does not replace a longer observation.'
      ]
    ],
    mistakes: [
      [
        'Croire que le zero padding augmente la résolution intrinsèque.',
        'Believing that zero padding increases intrinsic resolution.'
      ],
      [
        'Ignorer l’effet de la phase relative sur la séparation.',
        'Ignoring the effect of relative phase on separation.'
      ]
    ]
  },
  {
    id: 'ecg-notch',
    level: 1,
    experiments: ['notch'],
    refs: ['rbj', 'oppenheim2010'],
    title: ['Réjecteur 50 Hz pour un ECG', '50 Hz notch for an ECG'],
    objectives: [
      [
        'Relier facteur de qualité et largeur de bande d’un réjecteur.',
        'Relate quality factor and bandwidth of a notch.'
      ],
      ['Dimensionner Q pour protéger le signal utile.', 'Size Q to protect the useful signal.']
    ],
    context: [
      'Un électrocardiogramme est pollué par le secteur à 50 Hz. On veut supprimer cette raie avec un réjecteur biquadratique sans couper une bande de plus de 10 Hz.',
      'An electrocardiogram is polluted by 50 Hz mains. We want to remove this line with a biquad notch without removing a band wider than 10 Hz.'
    ],
    steps: [
      ['Ouvrez Coupe-bande, réglez f₀ = 50 Hz et Q = 8.', 'Open Notch, set f₀ = 50 Hz and Q = 8.'],
      [
        'Diminuez Q jusqu’à obtenir une largeur de bande de 10 Hz.',
        'Decrease Q until the bandwidth is 10 Hz.'
      ]
    ],
    questions: [
      ['Quelle largeur de bande obtient-on avec Q = 8 ?', 'What bandwidth is obtained with Q = 8?'],
      [
        'Quel Q minimal respecte la contrainte de 10 Hz ?',
        'Which minimum Q meets the 10 Hz constraint?'
      ]
    ],
    predict: [
      'Prédisez la largeur de bande pour Q = 2, puis vérifiez.',
      'Predict the bandwidth for Q = 2, then verify.'
    ],
    answers: { bw8: [6.25, 'Hz', 2], qmin: [5, '', 0], bw2: [25, 'Hz', 0] },
    correction: [
      [
        'La largeur de bande vaut BW = f₀ / Q = 50 / 8 = {bw8}.',
        'The bandwidth is BW = f₀ / Q = 50 / 8 = {bw8}.'
      ],
      ['BW ≤ 10 Hz impose Q ≥ 50 / 10 = {qmin}.', 'BW ≤ 10 Hz requires Q ≥ 50 / 10 = {qmin}.'],
      [
        'Prédiction : 50 / 2 = {bw2}, ce qui supprimerait une partie notable du contenu de l’ECG. Un Q élevé est plus sélectif mais plus sensible à une dérive de la fréquence du secteur.',
        'Prediction: 50 / 2 = {bw2}, which would remove a notable part of the ECG content. A high Q is more selective but more sensitive to drift of the mains frequency.'
      ]
    ],
    mistakes: [
      [
        'Choisir Q très grand sans vérifier la stabilité de la fréquence du secteur.',
        'Choosing a very large Q without checking mains-frequency stability.'
      ],
      [
        'Oublier les harmoniques à 100 Hz et 150 Hz.',
        'Forgetting the harmonics at 100 Hz and 150 Hz.'
      ]
    ]
  },
  {
    id: 'traffic-doppler',
    level: 1,
    experiments: ['doppler'],
    refs: ['richards2014'],
    title: ['Radar de vitesse routier', 'Traffic speed radar'],
    objectives: [
      [
        'Appliquer la relation Doppler d’un radar monostatique.',
        'Apply the monostatic radar Doppler relation.'
      ],
      ['Estimer la bande Doppler à traiter.', 'Estimate the Doppler band to process.']
    ],
    context: [
      'Un radar de contrôle routier émet à 24 GHz face à un véhicule qui approche à 20 m/s (72 km/h).',
      'A traffic radar transmits at 24 GHz towards a vehicle approaching at 20 m/s (72 km/h).'
    ],
    steps: [
      [
        'Ouvrez Effet Doppler radar, réglez v = 20 m/s et f_c = 24 GHz.',
        'Open Radar Doppler effect, set v = 20 m/s and f_c = 24 GHz.'
      ],
      ['Réglez ensuite v = 36 m/s (environ 130 km/h).', 'Then set v = 36 m/s (about 130 km/h).']
    ],
    questions: [
      ['Quelle est la longueur d’onde ?', 'What is the wavelength?'],
      ['Quel décalage Doppler mesure-t-on à 20 m/s ?', 'Which Doppler shift is measured at 20 m/s?']
    ],
    predict: [
      'Prédisez le décalage à 36 m/s, puis vérifiez.',
      'Predict the shift at 36 m/s, then verify.'
    ],
    answers: { lambda: [1.25, 'cm', 2], fd20: [3202.2, 'Hz', 1], fd36: [5764.0, 'Hz', 1] },
    correction: [
      ['Longueur d’onde : λ = c / f_c ≈ {lambda}.', 'Wavelength: λ = c / f_c ≈ {lambda}.'],
      [
        'L’onde parcourt l’aller et le retour : f_D = 2 v / λ = 2 v f_c / c = {fd20}.',
        'The wave travels out and back: f_D = 2 v / λ = 2 v f_c / c = {fd20}.'
      ],
      [
        'Prédiction : le décalage est proportionnel à v, soit {fd36}. Le traitement doit donc couvrir quelques kilohertz.',
        'Prediction: the shift is proportional to v, i.e. {fd36}. Processing must therefore cover a few kilohertz.'
      ]
    ],
    mistakes: [
      ['Oublier le facteur 2 de l’aller-retour.', 'Forgetting the factor 2 of the round trip.'],
      ['Mélanger km/h et m/s.', 'Mixing km/h and m/s.']
    ]
  },
  {
    id: 'fmcw-budget',
    level: 2,
    experiments: ['fmcw'],
    refs: ['richards2014'],
    title: ['Dimensionner un radar FMCW', 'Sizing an FMCW radar'],
    objectives: [
      [
        'Relier bande balayée et résolution en distance.',
        'Relate swept bandwidth and range resolution.'
      ],
      [
        'Calculer la fréquence de battement et la portée maximale fixée par l’échantillonnage.',
        'Compute the beat frequency and the maximum range set by sampling.'
      ]
    ],
    context: [
      'Un radar FMCW balaie 100 MHz en T = 1 ms. Le signal de battement est échantillonné à 512 kHz (bande utile 256 kHz). Une cible est à 50 m.',
      'An FMCW radar sweeps 100 MHz in T = 1 ms. The beat signal is sampled at 512 kHz (256 kHz usable band). A target is at 50 m.'
    ],
    steps: [
      ['Ouvrez Radar FMCW, réglez 50 m et 100 MHz.', 'Open FMCW radar, set 50 m and 100 MHz.'],
      ['Passez la bande à 200 MHz.', 'Change the bandwidth to 200 MHz.']
    ],
    questions: [
      [
        'Quelle est la résolution en distance à 100 MHz ?',
        'What is the range resolution at 100 MHz?'
      ],
      [
        'Quelle fréquence de battement produit la cible ?',
        'Which beat frequency does the target produce?'
      ],
      [
        'Quelle portée maximale autorise la bande de 256 kHz ?',
        'Which maximum range does the 256 kHz band allow?'
      ]
    ],
    predict: [
      'Prédisez f_b et ΔR à 200 MHz, puis vérifiez.',
      'Predict f_b and ΔR at 200 MHz, then verify.'
    ],
    answers: {
      dr100: [1.5, 'm', 2],
      fb100: [33.36, 'kHz', 2],
      rmax: [383.7, 'm', 1],
      dr200: [0.75, 'm', 2],
      fb200: [66.71, 'kHz', 2]
    },
    correction: [
      [
        'Résolution en distance : ΔR = c / 2B = {dr100}.',
        'Range resolution: ΔR = c / 2B = {dr100}.'
      ],
      [
        'La pente vaut S = B / T = 10¹¹ Hz/s et f_b = 2 S R / c = {fb100}.',
        'The slope is S = B / T = 10¹¹ Hz/s and f_b = 2 S R / c = {fb100}.'
      ],
      [
        'Avec f_b ≤ 256 kHz : R_max = c f_b,max / 2S = {rmax}. Doubler B divise R_max par deux à fₛ constant.',
        'With f_b ≤ 256 kHz: R_max = c f_b,max / 2S = {rmax}. Doubling B halves R_max at fixed fₛ.'
      ],
      ['Prédiction : f_b = {fb200} et ΔR = {dr200}.', 'Prediction: f_b = {fb200} and ΔR = {dr200}.']
    ],
    mistakes: [
      [
        'Croire que la résolution dépend de la durée de rampe.',
        'Believing that resolution depends on the chirp duration.'
      ],
      [
        'Oublier que la portée est limitée par la bande du convertisseur.',
        'Forgetting that range is limited by the converter bandwidth.'
      ]
    ]
  },
  {
    id: 'ofdm-numerology',
    level: 2,
    experiments: ['ofdm'],
    refs: ['proakis2008'],
    title: ['Numérologie OFDM et préfixe cyclique', 'OFDM numerology and cyclic prefix'],
    objectives: [
      [
        'Relier espacement des sous-porteuses et durée de symbole.',
        'Relate subcarrier spacing and symbol duration.'
      ],
      ['Calculer l’efficacité due au préfixe cyclique.', 'Compute the cyclic-prefix efficiency.']
    ],
    context: [
      'Un système radio utilise un espacement de 15 kHz et un préfixe cyclique de 4,7 µs dimensionné pour l’étalement des retards du canal.',
      'A radio system uses a 15 kHz spacing and a 4.7 µs cyclic prefix sized for the channel delay spread.'
    ],
    steps: [
      [
        'Ouvrez Orthogonalité OFDM, réglez Δf = 25 Hz, relevez T, puis Δf = 10 Hz.',
        'Open OFDM orthogonality, set Δf = 25 Hz, read T, then Δf = 10 Hz.'
      ],
      ['Appliquez la même relation à 15 kHz.', 'Apply the same relation at 15 kHz.']
    ],
    questions: [
      [
        'Quelle est la durée utile d’un symbole à 15 kHz ?',
        'What is the useful symbol duration at 15 kHz?'
      ],
      [
        'Quelle fraction du temps transporte des données avec le préfixe de 4,7 µs ?',
        'Which fraction of time carries data with the 4.7 µs prefix?'
      ]
    ],
    predict: [
      'Prédisez T pour Δf = 10 Hz, puis vérifiez.',
      'Predict T for Δf = 10 Hz, then verify.'
    ],
    answers: { tu: [66.67, 'µs', 2], t25: [40, 'ms', 0], eff: [93.4, '%', 1], t10: [100, 'ms', 0] },
    correction: [
      [
        'L’orthogonalité impose T = 1 / Δf : {tu}. Dans l’expérience, Δf = 25 Hz donne {t25}, selon la même loi.',
        'Orthogonality requires T = 1 / Δf: {tu}. In the experiment, Δf = 25 Hz gives {t25}, by the same law.'
      ],
      ['Efficacité = T / (T + T_CP) = {eff}.', 'Efficiency = T / (T + T_CP) = {eff}.'],
      ['Prédiction : 1 / 10 Hz = {t10}.', 'Prediction: 1 / 10 Hz = {t10}.']
    ],
    mistakes: [
      [
        'Choisir un préfixe plus court que l’étalement des retards.',
        'Choosing a prefix shorter than the delay spread.'
      ],
      [
        'Réduire Δf sans tenir compte de la sensibilité au Doppler.',
        'Reducing Δf without considering Doppler sensitivity.'
      ]
    ]
  },
  {
    id: 'dtmf-goertzel',
    level: 2,
    experiments: ['goertzel'],
    refs: ['goertzel1958', 'lyons2010'],
    title: ['Décoder une touche DTMF', 'Decoding a DTMF key'],
    objectives: [
      ['Associer une touche à ses deux fréquences.', 'Associate a key with its two frequencies.'],
      [
        'Comparer le coût de Goertzel à celui d’une FFT.',
        'Compare the cost of Goertzel with an FFT.'
      ]
    ],
    context: [
      'Un serveur vocal reçoit des tonalités DTMF échantillonnées à fₛ = 8000 Hz et analyse des blocs de N = 205 échantillons.',
      'An interactive voice server receives DTMF tones sampled at fₛ = 8000 Hz and analyses blocks of N = 205 samples.'
    ],
    steps: [
      [
        'Ouvrez Détection DTMF (Goertzel), choisissez la touche 9 et un bruit de 0,2.',
        'Open DTMF detection (Goertzel), choose key 9 and noise 0.2.'
      ],
      [
        'Relevez les fréquences détectées et le nombre de multiplications.',
        'Read the detected frequencies and the multiplication count.'
      ]
    ],
    questions: [
      [
        'Quelles sont les deux fréquences de la touche 9 ?',
        'What are the two frequencies of key 9?'
      ],
      ['Quel est l’indice de raie k pour 852 Hz ?', 'What is the bin index k for 852 Hz?'],
      [
        'Combien de multiplications réelles coûtent les 8 raies ?',
        'How many real multiplications do the 8 bins cost?'
      ]
    ],
    predict: [
      'Prédisez les fréquences de la touche *, puis vérifiez.',
      'Predict the frequencies of key *, then verify.'
    ],
    answers: {
      low9: [852, 'Hz', 0],
      high9: [1477, 'Hz', 0],
      k852: [22, '', 0],
      df: [39.02, 'Hz', 2],
      mults: [1640, '', 0],
      lowStar: [941, 'Hz', 0],
      highStar: [1209, 'Hz', 0]
    },
    correction: [
      [
        'La touche 9 est à la troisième ligne ({low9}) et à la troisième colonne ({high9}) du clavier.',
        'Key 9 is on the third row ({low9}) and third column ({high9}) of the keypad.'
      ],
      [
        'k = round(N f / fₛ) = round(205 × 852 / 8000) = {k852} ; l’espacement des raies vaut fₛ / N = {df}.',
        'k = round(N f / fₛ) = round(205 × 852 / 8000) = {k852}; bin spacing is fₛ / N = {df}.'
      ],
      [
        'Goertzel coûte une multiplication réelle par échantillon et par raie : 8 × 205 = {mults}, alors qu’une FFT calcule toutes les raies, dont la plupart sont inutiles ici.',
        'Goertzel costs one real multiplication per sample and per bin: 8 × 205 = {mults}, whereas an FFT computes every bin, most of them useless here.'
      ],
      ['Prédiction : {lowStar} et {highStar}.', 'Prediction: {lowStar} and {highStar}.']
    ],
    mistakes: [
      [
        'Choisir N sans vérifier que chaque tonalité tombe près d’une raie.',
        'Choosing N without checking that each tone falls near a bin.'
      ],
      [
        'Oublier les contraintes normatives de durée et de torsion.',
        'Forgetting standard duration and twist constraints.'
      ]
    ]
  },
  {
    id: 'bilinear-prewarp',
    level: 2,
    experiments: ['bilinear'],
    refs: ['oppenheim2010'],
    title: ['Filtre anti-bruit par transformation bilinéaire', 'Bilinear-transform noise filter'],
    objectives: [
      [
        'Mesurer la distorsion fréquentielle de la transformation bilinéaire.',
        'Measure the frequency warping of the bilinear transform.'
      ],
      ['Corriger la coupure par pré-distorsion.', 'Correct the cutoff by pre-warping.']
    ],
    context: [
      'Un passe-bas de Butterworth d’ordre 4 doit couper à 3000 Hz dans un système à fₛ = 8 kHz (voix téléphonique large bande).',
      'A 4th-order Butterworth low-pass must cut off at 3000 Hz in a system at fₛ = 8 kHz (wideband telephone speech).'
    ],
    steps: [
      [
        'Ouvrez Transformation bilinéaire, passe-bas, ordre 4, f_c = 3000 Hz, pré-distorsion désactivée.',
        'Open Bilinear transform, low-pass, order 4, f_c = 3000 Hz, pre-warping off.'
      ],
      ['Activez la pré-distorsion.', 'Turn pre-warping on.']
    ],
    questions: [
      [
        'Sans pré-distorsion, où tombe le point à −3 dB ?',
        'Without pre-warping, where is the −3 dB point?'
      ],
      [
        'Quelle pulsation analogique faut-il prendre pour corriger ?',
        'Which analogue angular frequency must be used to correct it?'
      ]
    ],
    predict: [
      'Prédisez le module à 3000 Hz avec pré-distorsion, puis vérifiez.',
      'Predict the magnitude at 3000 Hz with pre-warping, then verify.'
    ],
    answers: { f3: [2207.8, 'Hz', 1], omega: [38627, 'rad/s', 0], mag: [-3.01, 'dB', 2] },
    correction: [
      [
        'La transformation associe Ω à ω = 2 arctan(Ω / 2fₛ). Une coupure analogique à 2π × 3000 rad/s devient f = (fₛ/π) arctan(π f_c / fₛ) = {f3}.',
        'The transform maps Ω to ω = 2 arctan(Ω / 2fₛ). An analogue cutoff of 2π × 3000 rad/s becomes f = (fₛ/π) arctan(π f_c / fₛ) = {f3}.'
      ],
      [
        'Il faut concevoir le prototype à Ω_c = 2fₛ tan(π f_c / fₛ) = {omega}.',
        'The prototype must be designed at Ω_c = 2fₛ tan(π f_c / fₛ) = {omega}.'
      ],
      [
        'Prédiction : |H(f_c)| = {mag}, valeur exacte d’un Butterworth.',
        'Prediction: |H(f_c)| = {mag}, the exact Butterworth value.'
      ]
    ],
    mistakes: [
      [
        'Négliger la distorsion quand f_c est proche de fₛ/2.',
        'Neglecting warping when f_c is close to fₛ/2.'
      ],
      ['Pré-distordre en hertz au lieu de rad/s.', 'Pre-warping in hertz instead of rad/s.']
    ]
  },
  {
    id: 'ber-link-budget',
    level: 3,
    experiments: ['ber'],
    refs: ['proakis2008'],
    title: ['Bilan de liaison pour un TEB cible', 'Link budget for a target BER'],
    objectives: [
      ['Inverser la courbe de TEB théorique.', 'Invert the theoretical BER curve.'],
      [
        'Comparer l’efficacité énergétique de BPSK et 16-QAM.',
        'Compare the energy efficiency of BPSK and 16-QAM.'
      ]
    ],
    context: [
      'Une liaison de télémesure exige un TEB inférieur à 10⁻³ sur canal à bruit blanc gaussien, sans codage.',
      'A telemetry link requires a BER below 10⁻³ over an additive white Gaussian noise channel, without coding.'
    ],
    steps: [
      [
        'Ouvrez TEB en fonction de Eb/N₀, modulation BPSK, Eb/N₀ = 6 dB puis 7 dB.',
        'Open BER versus Eb/N₀, BPSK, Eb/N₀ = 6 dB then 7 dB.'
      ],
      [
        'Passez en 16-QAM et testez 10 dB puis 11 dB.',
        'Switch to 16-QAM and test 10 dB then 11 dB.'
      ]
    ],
    questions: [
      [
        'Quel Eb/N₀ exact faut-il en BPSK pour 10⁻³ ?',
        'Which exact Eb/N₀ does BPSK need for 10⁻³?'
      ],
      ['Quel est le TEB théorique BPSK à 7 dB ?', 'What is the theoretical BPSK BER at 7 dB?'],
      [
        'Combien de décibels supplémentaires demande la 16-QAM ?',
        'How many extra decibels does 16-QAM require?'
      ]
    ],
    predict: [
      'Prédisez si la 16-QAM atteint 10⁻³ à 10 dB, puis vérifiez.',
      'Predict whether 16-QAM reaches 10⁻³ at 10 dB, then verify.'
    ],
    answers: {
      xq: [3.09, '', 2],
      eb: [6.79, 'dB', 2],
      margin: [0.21, 'dB', 2],
      ber7: [7.73e-4, '', 2],
      eb16: [10.5, 'dB', 1],
      extra: [3.7, 'dB', 1]
    },
    correction: [
      [
        'En BPSK, Pb = Q(√(2Eb/N₀)). Q(x) = 10⁻³ pour x ≈ {xq}, donc Eb/N₀ = x²/2 soit {eb}.',
        'For BPSK, Pb = Q(√(2Eb/N₀)). Q(x) = 10⁻³ for x ≈ {xq}, so Eb/N₀ = x²/2, i.e. {eb}.'
      ],
      [
        'À 7 dB, la théorie donne {ber7} : la marge est d’environ {margin}. Le point simulé fluctue autour car peu d’erreurs sont comptées.',
        'At 7 dB theory gives {ber7}: the margin is about {margin}. The simulated point fluctuates around it because few errors are counted.'
      ],
      [
        'En 16-QAM avec codage de Gray, il faut environ {eb16}, soit {extra} de plus : deux fois plus de bits par symbole se paient en énergie par bit.',
        'For Gray-coded 16-QAM about {eb16} is needed, i.e. {extra} more: twice as many bits per symbol cost energy per bit.'
      ]
    ],
    mistakes: [
      ['Confondre Eb/N₀ et Eₛ/N₀.', 'Confusing Eb/N₀ and Eₛ/N₀.'],
      [
        'Conclure sur un point simulé ne comptant que quelques erreurs.',
        'Drawing conclusions from a simulated point with only a few errors.'
      ]
    ]
  },
  {
    id: 'qam-order',
    level: 3,
    experiments: ['qam'],
    refs: ['proakis2008'],
    title: ['Choisir l’ordre de modulation QAM', 'Choosing the QAM order'],
    objectives: [
      [
        'Calculer le taux d’erreur symbole d’une M-QAM carrée.',
        'Compute the symbol error rate of square M-QAM.'
      ],
      [
        'Choisir le débit maximal compatible avec un SER cible.',
        'Choose the highest rate compatible with a target SER.'
      ]
    ],
    context: [
      'Un faisceau hertzien dispose de Eₛ/N₀ = 20 dB. Le cahier des charges impose un taux d’erreur symbole inférieur à 1 %. L’expérience simule 1024 symboles.',
      'A microwave link has Eₛ/N₀ = 20 dB. The specification requires a symbol error rate below 1 %. The experiment simulates 1024 symbols.'
    ],
    steps: [
      [
        'Ouvrez Constellation QAM, Eₛ/N₀ = 20 dB, ordre 16 puis 64.',
        'Open QAM constellation, Eₛ/N₀ = 20 dB, order 16 then 64.'
      ],
      ['En 64-QAM, montez à 26 dB.', 'With 64-QAM, increase to 26 dB.']
    ],
    questions: [
      ['Quel SER théorique pour la 16-QAM à 20 dB ?', 'Which theoretical SER for 16-QAM at 20 dB?'],
      ['Et pour la 64-QAM ?', 'And for 64-QAM?'],
      ['Quel ordre choisissez-vous ?', 'Which order do you choose?']
    ],
    predict: [
      'Prédisez le SER de la 64-QAM à 26 dB, puis vérifiez.',
      'Predict the 64-QAM SER at 26 dB, then verify.'
    ],
    answers: {
      ser16: [1.2e-5, '', 1],
      ser64: [5.0, '%', 1],
      order: [16, '', 0],
      ser64b: [2.3e-5, '', 1]
    },
    correction: [
      [
        'Pour une M-QAM carrée, Pₛ = 1 − (1 − p)² avec p = 2(1 − 1/√M) Q(√(3 Eₛ / ((M − 1) N₀))). À 20 dB : 16-QAM {ser16}.',
        'For square M-QAM, Pₛ = 1 − (1 − p)² with p = 2(1 − 1/√M) Q(√(3 Eₛ / ((M − 1) N₀))). At 20 dB: 16-QAM {ser16}.'
      ],
      [
        '64-QAM : {ser64}, hors spécification. On retient la {order}-QAM ; la simulation sur 1024 symboles le confirme, aux fluctuations statistiques près.',
        '64-QAM: {ser64}, out of specification. The {order}-QAM is selected; the 1024-symbol simulation confirms it, up to statistical fluctuations.'
      ],
      [
        'Prédiction : à 26 dB, la 64-QAM donne {ser64b}.',
        'Prediction: at 26 dB, 64-QAM gives {ser64b}.'
      ]
    ],
    mistakes: [
      [
        'Lire un SER nul sur 1024 symboles comme une probabilité nulle.',
        'Reading a zero SER over 1024 symbols as a zero probability.'
      ],
      [
        'Oublier la normalisation à énergie moyenne unité.',
        'Forgetting the unit mean-energy normalisation.'
      ]
    ]
  },
  {
    id: 'cfar-threshold',
    level: 3,
    experiments: ['cfar'],
    refs: ['richards2014', 'kay1998'],
    title: ['Seuil CFAR d’un radar de surveillance', 'CFAR threshold of a surveillance radar'],
    objectives: [
      ['Calculer le facteur de seuil d’un CA-CFAR.', 'Compute the threshold factor of a CA-CFAR.'],
      [
        'Évaluer la perte CFAR par rapport à un bruit connu.',
        'Evaluate the CFAR loss compared with known noise.'
      ]
    ],
    context: [
      'Un radar à détection quadratique estime le niveau de bruit sur N = 16 cellules d’entraînement et vise une probabilité de fausse alarme de 10⁻⁴.',
      'A square-law radar estimates the noise level over N = 16 training cells and targets a false-alarm probability of 10⁻⁴.'
    ],
    steps: [
      [
        'Ouvrez Détection CA-CFAR, 16 cellules d’entraînement, log₁₀ P_FA = −4.',
        'Open CA-CFAR detection, 16 training cells, log₁₀ P_FA = −4.'
      ],
      [
        'Passez à log₁₀ P_FA = −6 et observez les détections.',
        'Change to log₁₀ P_FA = −6 and observe the detections.'
      ]
    ],
    questions: [
      [
        'Quel facteur α multiplie la moyenne estimée ?',
        'Which factor α multiplies the estimated mean?'
      ],
      [
        'Quel seuil faudrait-il si le bruit était connu ?',
        'Which threshold would be needed if the noise were known?'
      ],
      ['Quelle est la perte CFAR ?', 'What is the CFAR loss?']
    ],
    predict: [
      'Prédisez α pour P_FA = 10⁻⁶, puis vérifiez.',
      'Predict α for P_FA = 10⁻⁶, then verify.'
    ],
    answers: {
      alpha4: [12.45, '', 2],
      known: [9.21, '', 2],
      loss: [1.31, 'dB', 2],
      alpha6: [21.94, '', 2]
    },
    correction: [
      [
        'Pour un bruit exponentiel, P_FA = (1 + α/N)^(−N), donc α = N(P_FA^(−1/N) − 1) = {alpha4}.',
        'For exponential noise, P_FA = (1 + α/N)^(−N), so α = N(P_FA^(−1/N) − 1) = {alpha4}.'
      ],
      [
        'Avec un bruit de puissance connue, P_FA = e^(−T), soit T = ln(10⁴) = {known}. La perte CFAR vaut 10 log₁₀(α / T) = {loss} : c’est le prix de l’estimation du bruit.',
        'With known noise power, P_FA = e^(−T), so T = ln(10⁴) = {known}. The CFAR loss is 10 log₁₀(α / T) = {loss}: the price of estimating the noise.'
      ],
      [
        'Prédiction : α = {alpha6} ; le seuil plus élevé réduit aussi la probabilité de détection.',
        'Prediction: α = {alpha6}; the higher threshold also reduces the detection probability.'
      ]
    ],
    mistakes: [
      [
        'Appliquer α à la somme au lieu de la moyenne (ou l’inverse).',
        'Applying α to the sum instead of the mean (or the reverse).'
      ],
      [
        'Inclure la cellule sous test ou les cellules de garde dans l’estimation.',
        'Including the cell under test or the guard cells in the estimate.'
      ]
    ]
  },
  {
    id: 'kalman-tuning',
    level: 3,
    experiments: ['kalman'],
    refs: ['kalman1960', 'kay1993'],
    title: ['Régler un filtre de Kalman de suivi', 'Tuning a tracking Kalman filter'],
    objectives: [
      [
        'Calculer le gain stationnaire d’un filtre de Kalman scalaire.',
        'Compute the steady-state gain of a scalar Kalman filter.'
      ],
      [
        'Interpréter le compromis entre lissage et réactivité.',
        'Interpret the smoothing/responsiveness trade-off.'
      ]
    ],
    context: [
      'Un capteur de position bruité (variance de mesure R = 1) suit un objet modélisé par une marche aléatoire de variance Q.',
      'A noisy position sensor (measurement variance R = 1) tracks an object modelled as a random walk of variance Q.'
    ],
    steps: [
      ['Ouvrez Filtre de Kalman, Q = 0,15 et R = 1.', 'Open Kalman filter, Q = 0.15 and R = 1.'],
      ['Réglez Q = 0,01.', 'Set Q = 0.01.']
    ],
    questions: [
      [
        'Quel gain stationnaire K obtient-on avec Q = 0,15 ?',
        'Which steady-state gain K is obtained with Q = 0.15?'
      ],
      ['Comment évolue K quand Q diminue ?', 'How does K change when Q decreases?']
    ],
    predict: ['Prédisez K pour Q = 0,01, puis vérifiez.', 'Predict K for Q = 0.01, then verify.'],
    answers: { k15: [0.319, '', 3], k01: [0.095, '', 3] },
    correction: [
      [
        'À l’équilibre, la variance prédite vérifie P⁻ = (Q + √(Q² + 4QR)) / 2 et K = P⁻ / (P⁻ + R), d’où K = {k15}.',
        'At equilibrium the predicted variance satisfies P⁻ = (Q + √(Q² + 4QR)) / 2 and K = P⁻ / (P⁻ + R), hence K = {k15}.'
      ],
      [
        'Prédiction : K = {k01}. Un Q faible fait davantage confiance au modèle : l’estimation est plus lisse mais réagit plus lentement à une manœuvre.',
        'Prediction: K = {k01}. A small Q trusts the model more: the estimate is smoother but reacts more slowly to a manoeuvre.'
      ]
    ],
    mistakes: [
      [
        'Régler Q et R indépendamment : seul leur rapport fixe le gain.',
        'Tuning Q and R independently: only their ratio sets the gain.'
      ],
      [
        'Juger le réglage sur une seule réalisation de bruit.',
        'Judging the tuning on a single noise realisation.'
      ]
    ]
  },
  {
    id: 'lms-step',
    level: 3,
    experiments: ['adaptive', 'rls'],
    refs: ['widrow1960', 'haykin2014'],
    title: ['Pas d’adaptation d’un égaliseur LMS', 'Step size of an LMS equalizer'],
    objectives: [
      ['Calculer la borne de stabilité du LMS.', 'Compute the LMS stability bound.'],
      [
        'Vérifier expérimentalement convergence et divergence.',
        'Verify convergence and divergence experimentally.'
      ]
    ],
    context: [
      'Un coefficient adaptatif identifie un gain inconnu. L’entrée a une puissance moyenne E[x²] = 0,5 et une valeur crête au carré de 1.',
      'An adaptive coefficient identifies an unknown gain. The input has mean power E[x²] = 0.5 and a squared peak value of 1.'
    ],
    steps: [
      [
        'Ouvrez Filtre adaptatif LMS, μ = 3, puis μ = 5.',
        'Open LMS adaptive filter, μ = 3, then μ = 5.'
      ],
      [
        'Comparez ensuite LMS et RLS avec une entrée colorée dans l’expérience RLS et LMS.',
        'Then compare LMS and RLS with a coloured input in the RLS vs LMS experiment.'
      ]
    ],
    questions: [
      [
        'Quelle borne conservatrice donne 2 / max x² ?',
        'Which conservative bound does 2 / max x² give?'
      ],
      ['Quelle borne en moyenne donne 2 / E[x²] ?', 'Which mean bound does 2 / E[x²] give?']
    ],
    predict: [
      'Prédisez le comportement pour μ = 3 et μ = 5, puis vérifiez.',
      'Predict the behaviour for μ = 3 and μ = 5, then verify.'
    ],
    answers: { bmax: [2, '', 0], bmean: [4, '', 0] },
    correction: [
      [
        'La borne conservatrice vaut 2 / 1 = {bmax} ; la borne en moyenne 2 / 0,5 = {bmean}.',
        'The conservative bound is 2 / 1 = {bmax}; the mean bound 2 / 0.5 = {bmean}.'
      ],
      [
        'μ = 3 dépasse la borne conservatrice mais converge, car elle est inférieure à la borne en moyenne ; μ = 5 diverge. Avec une entrée colorée, la dispersion des valeurs propres ralentit le LMS alors que le RLS converge en quelques dizaines d’échantillons.',
        'μ = 3 exceeds the conservative bound but converges, since it is below the mean bound; μ = 5 diverges. With a coloured input, the eigenvalue spread slows LMS whereas RLS converges within a few tens of samples.'
      ]
    ],
    mistakes: [
      [
        'Choisir μ près de la borne : la convergence devient oscillante et l’erreur résiduelle grande.',
        'Choosing μ close to the bound: convergence becomes oscillatory and residual error large.'
      ],
      [
        'Oublier de renormaliser μ quand la puissance d’entrée change (NLMS).',
        'Forgetting to renormalise μ when the input power changes (NLMS).'
      ]
    ]
  },
  {
    id: 'range-doppler-77',
    level: 4,
    experiments: ['rangedoppler'],
    refs: ['richards2014'],
    title: [
      'Carte distance-vitesse d’un radar automobile 77 GHz',
      'Range-velocity map of a 77 GHz automotive radar'
    ],
    objectives: [
      [
        'Calculer les résolutions en distance et en vitesse.',
        'Compute range and velocity resolutions.'
      ],
      ['Identifier la vitesse maximale non ambiguë.', 'Identify the maximum unambiguous velocity.']
    ],
    context: [
      'Un radar automobile à 77 GHz émet des rampes de 50 µs balayant 300 MHz. Une trame contient 64 rampes. Une cible est à 12 m et s’éloigne à 5 m/s.',
      'A 77 GHz automotive radar transmits 50 µs chirps sweeping 300 MHz. A frame holds 64 chirps. A target is at 12 m, moving away at 5 m/s.'
    ],
    steps: [
      [
        'Ouvrez Carte distance-Doppler, 12 m, 5 m/s, 300 MHz, 64 rampes.',
        'Open Range-Doppler map, 12 m, 5 m/s, 300 MHz, 64 chirps.'
      ],
      ['Passez à 128 rampes.', 'Change to 128 chirps.']
    ],
    questions: [
      ['Quelle est la résolution en distance ?', 'What is the range resolution?'],
      [
        'Quelle est la résolution en vitesse avec 64 rampes ?',
        'What is the velocity resolution with 64 chirps?'
      ],
      ['Quelle vitesse maximale non ambiguë ?', 'Which maximum unambiguous velocity?']
    ],
    predict: [
      'Prédisez Δv avec 128 rampes, puis vérifiez.',
      'Predict Δv with 128 chirps, then verify.'
    ],
    answers: {
      dr: [0.4997, 'm', 4],
      lambda: [3.89, 'mm', 2],
      dv64: [0.608, 'm/s', 3],
      vmax: [19.47, 'm/s', 2],
      dv128: [0.304, 'm/s', 3]
    },
    correction: [
      ['Résolution en distance : ΔR = c / 2B = {dr}.', 'Range resolution: ΔR = c / 2B = {dr}.'],
      [
        'λ = c / f_c ≈ {lambda} et Δv = λ / (2 N_c T_c) = {dv64}. La vitesse est mesurée par la phase d’une rampe à l’autre : v_max = λ / (4 T_c) = {vmax}.',
        'λ = c / f_c ≈ {lambda} and Δv = λ / (2 N_c T_c) = {dv64}. Velocity is measured from the chirp-to-chirp phase: v_max = λ / (4 T_c) = {vmax}.'
      ],
      [
        'Prédiction : doubler le nombre de rampes double la durée d’observation, Δv = {dv128}, sans changer v_max. L’estimation reste au bin près (pas d’interpolation).',
        'Prediction: doubling the chirp count doubles the observation time, Δv = {dv128}, without changing v_max. The estimate stays bin-accurate (no interpolation).'
      ]
    ],
    mistakes: [
      [
        'Croire que la bande améliore la résolution en vitesse.',
        'Believing that bandwidth improves velocity resolution.'
      ],
      [
        'Oublier le repliement des vitesses au-delà de ±v_max.',
        'Forgetting velocity aliasing beyond ±v_max.'
      ]
    ]
  },
  {
    id: 'pll-design',
    level: 4,
    experiments: ['pll'],
    refs: ['proakis2008', 'haykin2009'],
    title: ['Concevoir une boucle à verrouillage de phase', 'Designing a phase-locked loop'],
    objectives: [
      [
        'Calculer les gains d’une boucle numérique du second ordre.',
        'Compute the gains of a second-order digital loop.'
      ],
      [
        'Relier bande de bruit et temps d’établissement.',
        'Relate noise bandwidth and settling time.'
      ]
    ],
    context: [
      'Un récepteur doit suivre la phase d’une porteuse. On spécifie une bande de bruit normalisée B_nT = 0,02 et un amortissement ζ = 0,7.',
      'A receiver must track the phase of a carrier. A normalised noise bandwidth B_nT = 0.02 and damping ζ = 0.7 are specified.'
    ],
    steps: [
      [
        'Ouvrez Boucle à verrouillage de phase avec les valeurs par défaut (B_nT = 0,02, ζ = 0,7).',
        'Open Phase-locked loop with the default values (B_nT = 0.02, ζ = 0.7).'
      ],
      [
        'Doublez B_nT à 0,04, puis mettez le saut de phase à 0 avec un écart de fréquence de 0,002.',
        'Double B_nT to 0.04, then set the phase step to 0 with a frequency offset of 0.002.'
      ]
    ],
    questions: [
      [
        'Quels gains K_p et K_i donne la conception ?',
        'Which gains K_p and K_i does the design give?'
      ],
      ['Quel est le temps d’établissement à 2° ?', 'What is the 2° settling time?'],
      [
        'Pourquoi l’erreur finale tend-elle vers zéro malgré l’écart de fréquence ?',
        'Why does the final error tend to zero despite the frequency offset?'
      ]
    ],
    predict: [
      'Prédisez l’effet du doublement de B_nT sur le temps d’établissement, puis vérifiez.',
      'Predict the effect of doubling B_nT on the settling time, then verify.'
    ],
    answers: {
      kp: [0.0516, '', 4],
      ki: [0.00139, '', 5],
      ts: [118, 'éch.|samples', 0],
      ts2: [59, 'éch.|samples', 0]
    },
    correction: [
      [
        'Avec θ_n = B_nT / (ζ + 1/(4ζ)), K_p = 4ζθ_n / (1 + 2ζθ_n + θ_n²) = {kp} et K_i = 4θ_n² / (1 + 2ζθ_n + θ_n²) = {ki}.',
        'With θ_n = B_nT / (ζ + 1/(4ζ)), K_p = 4ζθ_n / (1 + 2ζθ_n + θ_n²) = {kp} and K_i = 4θ_n² / (1 + 2ζθ_n + θ_n²) = {ki}.'
      ],
      [
        'La simulation mesure un établissement de {ts}. Doubler B_nT le ramène à environ {ts2} : la boucle est plus rapide mais laisse passer deux fois plus de bruit de phase.',
        'The simulation measures a settling time of {ts}. Doubling B_nT brings it to about {ts2}: the loop is faster but passes twice as much phase noise.'
      ],
      [
        'L’intégrateur de la boucle proportionnelle-intégrale (boucle de type 2) annule l’erreur statique pour un saut de phase comme pour un écart de fréquence.',
        'The integrator of the proportional-integral loop (type-2 loop) cancels the static error for a phase step as well as for a frequency offset.'
      ]
    ],
    mistakes: [
      [
        'Utiliser une boucle du premier ordre face à un écart de fréquence.',
        'Using a first-order loop against a frequency offset.'
      ],
      [
        'Oublier que le détecteur sinusoïdal n’est linéaire que pour de petites erreurs.',
        'Forgetting that the sine detector is only linear for small errors.'
      ]
    ]
  }
];

/** Formats an answer for the page language (decimal comma in French). */
export function formatAnswer([value, unit, digits], lang) {
  const locale = lang === 'fr' ? 'fr-FR' : 'en-US',
    u = unit.includes('|') ? unit.split('|')[lang === 'fr' ? 0 : 1] : unit;
  const text =
    Math.abs(value) > 0 && Math.abs(value) < 1e-3
      ? value
          .toExponential(digits)
          .replace('.', lang === 'fr' ? ',' : '.')
          .replace(
            /e([+-])(\d+)/,
            (m, s, e) =>
              ' × 10' + (s === '-' ? '⁻' : '') + [...e].map(c => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]).join('')
          )
      : value.toLocaleString(locale, {
          minimumFractionDigits: digits,
          maximumFractionDigits: digits
        });
  return u ? text + ' ' + u : text;
}
/** Replaces {key} placeholders with formatted answers. */
export const fill = (text, lab, lang) =>
  text.replace(/\{(\w+)\}/g, (m, k) => {
    if (!lab.answers[k]) throw Error('unknown answer ' + k + ' in ' + lab.id);
    return formatAnswer(lab.answers[k], lang);
  });

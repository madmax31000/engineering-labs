export const questions = [
  [
    'sampling',
    ['Échantillonnage', 'Sampling'],
    [
      'Un sinus de 700 Hz est échantillonné à 1 kHz. Quelle fréquence repliée observe-t-on ?',
      'A 700 Hz sine is sampled at 1 kHz. What aliased frequency is observed?'
    ],
    ['700 Hz', '300 Hz', '200 Hz'],
    1,
    [
      '|700 − 1000| = 300 Hz. Le spectre se replie dans [0, Fs/2].',
      '|700 − 1000| = 300 Hz. The spectrum folds into [0, Fs/2].'
    ]
  ],
  [
    'fourier',
    ['Résolution fréquentielle', 'Frequency resolution'],
    [
      'Une FFT de 2048 points à Fs = 4096 Hz : quel est l’espacement des bins ?',
      'A 2048-point FFT at Fs = 4096 Hz: what is bin spacing?'
    ],
    ['0.5 Hz', '2 Hz', '4 Hz'],
    1,
    [
      'Δf = Fs/N = 2 Hz. L’espacement des bins ne garantit pas la séparation de deux tons proches.',
      'Δf = Fs/N = 2 Hz. Bin spacing does not guarantee separation of close tones.'
    ]
  ],
  [
    'filters',
    ['Filtre de Butterworth', 'Butterworth filter'],
    [
      'Pour un Butterworth passe-bas, quel est le gain à la fréquence de coupure ?',
      'For a Butterworth low-pass, what is the gain at cutoff?'
    ],
    ['0 dB', '−3.01 dB', '−6.02 dB'],
    1,
    [
      'La puissance est divisée par deux ; l’amplitude vaut 1/√2.',
      'Power is halved; amplitude is 1/√2.'
    ]
  ],
  [
    'convolution',
    ['Systèmes linéaires', 'Linear systems'],
    [
      'Les séquences x = [1,2] et h = [1,−1] sont convoluées. Quel est le résultat ?',
      'Sequences x = [1,2] and h = [1,−1] are convolved. What is the result?'
    ],
    ['[1,1,−2]', '[1,−2]', '[2,1,−1]'],
    0,
    [
      'y[0]=1, y[1]=2−1=1, y[2]=−2. Longueur : M+N−1.',
      'y[0]=1, y[1]=2−1=1, y[2]=−2. Length: M+N−1.'
    ]
  ],
  [
    'qam',
    ['Constellation', 'Constellation'],
    [
      'Combien de bits par symbole transporte une 16-QAM idéale, hors codage ?',
      'How many bits per symbol does ideal 16-QAM carry, excluding coding?'
    ],
    ['2', '4', '16'],
    1,
    [
      'log₂(16)=4 bits par symbole. Le débit utile dépend ensuite du codage et du protocole.',
      'log₂(16)=4 bits per symbol. Net rate also depends on coding and protocol.'
    ]
  ],
  [
    'workbench',
    ['Mesure RMS', 'RMS measurement'],
    [
      'Un sinus pur d’amplitude crête 2 V, observé sur un nombre entier de périodes, possède quel RMS ?',
      'A pure sine with 2 V peak amplitude, observed over whole periods, has what RMS?'
    ],
    ['1 V', '2 V', '√2 V'],
    2,
    ['RMS = A/√2 = √2 V. Attention à la composante continue.', 'RMS = A/√2 = √2 V. Watch for DC.']
  ],
  [
    'workbench',
    ['Densité spectrale', 'Spectral density'],
    [
      'Quelle unité convient à une PSD unilatérale, si le signal est en volts ?',
      'What unit applies to one-sided PSD when the signal is in volts?'
    ],
    ['V/Hz', 'V²/Hz', 'V²'],
    1,
    [
      'L’intégrale fréquentielle de la PSD est une puissance moyenne en V² (au sens carré du signal).',
      'The frequency integral of PSD gives mean square in V².'
    ]
  ],
  [
    'workbench',
    ['Gain et décibels', 'Gain and decibels'],
    [
      'Un gain d’amplitude de +6,0206 dB multiplie le signal approximativement par combien ?',
      'An amplitude gain of +6.0206 dB multiplies the signal by approximately what?'
    ],
    ['2', '4', '10'],
    0,
    [
      '10^(6,0206/20) ≈ 2. Le carré de l’amplitude est multiplié par 4.',
      '10^(6.0206/20) ≈ 2. Squared amplitude is multiplied by 4.'
    ]
  ]
];
export function scoreText(count, lang) {
  return (
    count + ' / ' + questions.length + (lang === 'fr' ? ' réponses correctes' : ' correct answers')
  );
}
// Only static course data enters the markup. Saved progress is applied separately.
const escape = value =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
export function quizHTML(lang) {
  const l = lang === 'fr' ? 0 : 1;
  return questions
    .map(([id, title, prompt, choices], i) => {
      const link = id === 'workbench' ? '../workbench/' : '../signal/' + id;
      const options = choices
        .map(
          (v, j) =>
            '<button data-choice="' +
            j +
            '" aria-pressed="false">' +
            escape(l ? v : v.replace(/(\d)\.(\d)/g, '$1,$2')) +
            '</button>'
        )
        .join('');
      return [
        '<article class="ac-lesson" data-question="' + i + '"><h2>' + escape(title[l]) + '</h2>',
        '<p>' + escape(prompt[l]) + '</p><div class="ac-opts">' + options + '</div>',
        '<p id="feedback-' + i + '" tabindex="-1" class="ac-feedback" role="status"></p>',
        '<a href="' +
          escape(link) +
          '">' +
          (l ? 'Verify in the lab ↗' : 'Vérifier dans le laboratoire ↗') +
          '</a></article>'
      ].join('');
    })
    .join('');
}

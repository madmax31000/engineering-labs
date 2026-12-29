# Performance measurements — experiment pages and site pages

Lighthouse 12.3.0, mobile form factor with its default simulated throttling (Moto G Power class,
4× CPU slowdown, slow 4G), Chromium headless, local production build served with the production
headers (`npm run build && node scripts/serve.mjs --dist`), one Linux laptop, December 29, 2026.
**Laboratory measurements**, not field data (the site collects no analytics).

- *Before*: commit `b5ae5b9` (last commit before the performance work), built and served the same way.
- *After*: the current commit. Every page measured **3 times**, in three successive rounds over all
  pages (so a slow period of the machine affects one run of many pages rather than three runs of one).
- Targets per page: median TBT < 200 ms, median LCP ≤ 2.5 s, CLS ≤ 0.1 (worst run).
- `/signal/rangedoppler`: its campaign runs were 1,761 / 94 / 231 ms (median 231 ms; the 1,761 ms run had
  an FCP of 2.65 s, against 1.4–1.8 s for every other run, i.e. a slow period of the machine). Three more
  runs (101 / 71 / 101 ms) are included: 6 runs, median 101 ms. With the campaign runs only, this page
  would miss the TBT target.
- `/signal/invariance`: one of the three campaign runs failed to start Lighthouse (tool error); it was
  re-run.
- `/signal/`, `/workbench/` and `/academy/` were changed after the campaign; their *after* values are three
  newer runs of the final code.

Raw runs (JSONL, one line per run) were kept outside the repository; the method is reproducible with
`npx lighthouse@12.3.0 <url> --only-categories=performance`.

Experiment pages meeting all three targets: 82/82 after, 0/82 before. Median of per-page TBT medians: before 339 ms (max 683), after 96 ms (max 176). Worst LCP median after: 2.13 s; worst CLS: 0.000.

| Page | Runs | TBT before (median [min–max]) | TBT after (median [min–max]) | LCP after (median [min–max]) | CLS max | Score (median) | Targets |
|---|---|---|---|---|---|---|---|
| `/signal/adaptive` | 3 | 311 [214–330] | 95 [62–284] | 1.84 s [1.51–1.95] | 0.000 | 98 | yes |
| `/signal/ask` | 3 | 369 [328–378] | 94 [78–145] | 1.95 s [1.85–1.95] | 0.000 | 98 | yes |
| `/signal/audiofft` | 3 | 324 [274–376] | 90 [86–126] | 1.72 s [1.66–1.74] | 0.000 | 99 | yes |
| `/signal/autocorrelation` | 3 | 358 [304–400] | 68 [67–73] | 1.73 s [1.71–2.02] | 0.000 | 99 | yes |
| `/signal/bandpass` | 3 | 290 [285–298] | 101 [76–116] | 1.99 s [1.57–2.03] | 0.000 | 98 | yes |
| `/signal/beamforming` | 3 | 336 [254–371] | 136 [101–136] | 1.56 s [1.46–1.69] | 0.000 | 98 | yes |
| `/signal/ber` | 3 | 549 [536–668] | 99 [14–101] | 1.53 s [1.48–2.04] | 0.000 | 99 | yes |
| `/signal/bilinear` | 3 | 438 [403–448] | 54 [51–68] | 1.56 s [1.54–1.61] | 0.000 | 99 | yes |
| `/signal/bpsk` | 3 | 287 [194–352] | 108 [78–213] | 1.93 s [1.43–2.49] | 0.000 | 96 | yes |
| `/signal/butterworth` | 3 | 273 [234–283] | 86 [64–111] | 2.13 s [1.88–2.17] | 0.000 | 98 | yes |
| `/signal/cfar` | 3 | 557 [544–574] | 64 [31–73] | 1.57 s [1.45–1.95] | 0.000 | 99 | yes |
| `/signal/chebyshev` | 3 | 289 [148–327] | 68 [51–72] | 1.99 s [1.99–2.04] | 0.000 | 98 | yes |
| `/signal/chirp` | 3 | 371 [223–395] | 126 [92–134] | 2.00 s [1.74–2.04] | 0.000 | 98 | yes |
| `/signal/complexmix` | 3 | 387 [341–395] | 98 [64–182] | 1.86 s [1.40–2.21] | 0.000 | 97 | yes |
| `/signal/compressor` | 3 | 219 [150–351] | 98 [64–198] | 1.69 s [1.38–2.01] | 0.000 | 98 | yes |
| `/signal/convolution` | 3 | 252 [240–322] | 52 [34–116] | 1.85 s [1.65–2.21] | 0.000 | 98 | yes |
| `/signal/correlation` | 3 | 333 [319–361] | 53 [37–78] | 1.92 s [1.87–2.09] | 0.000 | 99 | yes |
| `/signal/ctft` | 3 | 262 [230–310] | 140 [116–175] | 1.52 s [1.39–1.54] | 0.000 | 98 | yes |
| `/signal/decimation` | 3 | 340 [264–380] | 75 [47–80] | 1.62 s [1.52–1.62] | 0.000 | 99 | yes |
| `/signal/denoise` | 3 | 374 [358–399] | 134 [91–224] | 1.97 s [1.92–2.55] | 0.000 | 97 | yes |
| `/signal/dft` | 3 | 325 [304–341] | 121 [82–176] | 2.05 s [2.04–2.05] | 0.000 | 97 | yes |
| `/signal/doppler` | 3 | 334 [271–356] | 90 [88–145] | 1.59 s [1.47–2.22] | 0.000 | 98 | yes |
| `/signal/dsb` | 3 | 377 [361–384] | 148 [118–366] | 1.96 s [1.64–2.03] | 0.000 | 97 | yes |
| `/signal/energy` | 3 | 334 [176–341] | 138 [137–205] | 1.43 s [1.41–1.62] | 0.000 | 98 | yes |
| `/signal/envelope` | 3 | 361 [222–479] | 103 [92–279] | 1.66 s [1.50–2.12] | 0.000 | 97 | yes |
| `/signal/epicycles` | 3 | 279 [234–292] | 56 [48–114] | 1.87 s [1.70–2.25] | 0.000 | 98 | yes |
| `/signal/equalization` | 3 | 487 [439–527] | 54 [50–60] | 2.12 s [1.91–2.17] | 0.000 | 98 | yes |
| `/signal/equalizer` | 3 | 234 [231–504] | 120 [85–403] | 1.68 s [1.54–2.06] | 0.000 | 98 | yes |
| `/signal/exponential` | 3 | 359 [251–387] | 93 [73–108] | 1.84 s [1.45–2.00] | 0.000 | 98 | yes |
| `/signal/eye` | 3 | 668 [603–702] | 116 [74–117] | 1.72 s [1.69–2.10] | 0.000 | 98 | yes |
| `/signal/filters` | 3 | 315 [237–403] | 33 [11–40] | 2.02 s [1.48–2.33] | 0.000 | 98 | yes |
| `/signal/fir` | 3 | 356 [254–403] | 85 [80–100] | 1.68 s [1.60–2.02] | 0.000 | 99 | yes |
| `/signal/fmcw` | 3 | 369 [369–415] | 114 [92–263] | 2.02 s [1.60–2.15] | 0.000 | 97 | yes |
| `/signal/fourier` | 3 | 493 [487–558] | 68 [36–82] | 2.03 s [1.70–2.04] | 0.000 | 98 | yes |
| `/signal/fsk` | 3 | 215 [208–266] | 138 [112–163] | 1.60 s [1.56–2.01] | 0.000 | 97 | yes |
| `/signal/goertzel` | 3 | 371 [329–406] | 38 [36–52] | 2.02 s [1.61–2.08] | 0.000 | 98 | yes |
| `/signal/haar` | 3 | 304 [166–335] | 116 [70–174] | 1.56 s [1.38–1.63] | 0.000 | 98 | yes |
| `/signal/hamming` | 3 | 273 [267–302] | 117 [80–217] | 1.73 s [1.63–2.12] | 0.000 | 98 | yes |
| `/signal/hilbert` | 3 | 389 [194–440] | 60 [34–70] | 1.46 s [1.38–1.58] | 0.000 | 99 | yes |
| `/signal/invariance` | 3 | 223 [201–283] | 69 [62–195] | 2.11 s [1.39–2.15] | 0.000 | 98 | yes |
| `/signal/kalman` | 3 | 320 [317–351] | 126 [115–146] | 2.00 s [1.48–2.14] | 0.000 | 97 | yes |
| `/signal/laplace` | 3 | 358 [172–450] | 110 [74–123] | 2.02 s [1.80–2.13] | 0.000 | 98 | yes |
| `/signal/lpc` | 3 | 401 [264–407] | 34 [18–66] | 1.90 s [1.89–2.02] | 0.000 | 98 | yes |
| `/signal/matched` | 3 | 311 [239–314] | 82 [76–200] | 1.91 s [1.41–2.03] | 0.000 | 98 | yes |
| `/signal/modulation` | 3 | 377 [236–420] | 50 [14–75] | 1.59 s [1.40–1.85] | 0.000 | 99 | yes |
| `/signal/montecarlo` | 3 | 310 [165–375] | 108 [98–113] | 1.61 s [1.56–1.83] | 0.000 | 98 | yes |
| `/signal/movingavg` | 3 | 267 [174–370] | 87 [64–99] | 1.84 s [1.58–2.04] | 0.000 | 99 | yes |
| `/signal/noise` | 3 | 212 [187–296] | 102 [92–158] | 1.78 s [1.41–2.03] | 0.000 | 98 | yes |
| `/signal/notch` | 3 | 283 [140–312] | 125 [45–139] | 1.74 s [1.66–2.05] | 0.000 | 98 | yes |
| `/signal/ofdm` | 3 | 404 [225–504] | 126 [64–152] | 1.92 s [1.65–2.09] | 0.000 | 97 | yes |
| `/signal/pcm` | 3 | 289 [167–293] | 134 [103–162] | 1.43 s [1.41–1.87] | 0.000 | 98 | yes |
| `/signal/phasor` | 3 | 280 [167–315] | 69 [56–104] | 1.79 s [1.43–2.28] | 0.000 | 99 | yes |
| `/signal/pitch` | 3 | 382 [258–424] | 107 [96–135] | 1.79 s [1.37–1.82] | 0.000 | 99 | yes |
| `/signal/pll` | 3 | 471 [388–564] | 76 [18–200] | 1.54 s [1.51–2.00] | 0.000 | 98 | yes |
| `/signal/pm` | 3 | 233 [200–437] | 111 [102–167] | 2.07 s [2.04–2.17] | 0.000 | 97 | yes |
| `/signal/polezero` | 3 | 405 [377–417] | 29 [27–67] | 1.68 s [1.45–1.85] | 0.000 | 99 | yes |
| `/signal/polyphase` | 3 | 381 [371–551] | 67 [30–69] | 1.96 s [1.52–2.12] | 0.000 | 98 | yes |
| `/signal/psd` | 3 | 337 [317–388] | 54 [42–57] | 2.02 s [2.01–2.12] | 0.000 | 98 | yes |
| `/signal/qam` | 3 | 378 [364–461] | 44 [32–102] | 2.11 s [1.45–2.37] | 0.000 | 98 | yes |
| `/signal/qam256` | 3 | 454 [439–494] | 176 [152–192] | 2.01 s [1.83–2.02] | 0.000 | 96 | yes |
| `/signal/quantization` | 3 | 210 [193–361] | 80 [46–140] | 1.78 s [1.53–2.06] | 0.000 | 98 | yes |
| `/signal/raisedcosine` | 3 | 544 [514–633] | 166 [15–530] | 1.86 s [1.62–2.59] | 0.000 | 97 | yes |
| `/signal/rangedoppler` | 6 | 683 [676–751] | 101 [70–1761] | 2.07 s [1.53–2.76] | 0.000 | 97 | yes |
| `/signal/reconstruct` | 3 | 379 [349–394] | 144 [76–948] | 2.02 s [1.89–2.27] | 0.000 | 97 | yes |
| `/signal/rls` | 3 | 500 [262–622] | 102 [63–1092] | 1.66 s [1.52–2.89] | 0.000 | 99 | yes |
| `/signal/roc` | 3 | 623 [478–665] | 103 [33–155] | 1.91 s [1.47–2.28] | 0.000 | 97 | yes |
| `/signal/sampling` | 3 | 264 [180–383] | 52 [48–76] | 1.88 s [1.85–1.99] | 0.000 | 99 | yes |
| `/signal/series` | 3 | 258 [172–378] | 78 [66–94] | 2.01 s [1.59–2.02] | 0.000 | 98 | yes |
| `/signal/sine` | 3 | 355 [168–366] | 138 [64–174] | 2.06 s [1.44–2.24] | 0.000 | 97 | yes |
| `/signal/ssb` | 3 | 428 [282–470] | 155 [138–282] | 1.50 s [1.43–2.05] | 0.000 | 97 | yes |
| `/signal/stability` | 3 | 296 [144–304] | 110 [100–126] | 1.88 s [1.42–2.24] | 0.000 | 98 | yes |
| `/signal/standard` | 3 | 395 [366–405] | 46 [30–204] | 1.79 s [1.62–2.50] | 0.000 | 99 | yes |
| `/signal/step` | 3 | 306 [160–379] | 90 [63–199] | 1.89 s [1.75–1.93] | 0.000 | 99 | yes |
| `/signal/stepresponse` | 3 | 344 [284–354] | 110 [69–150] | 1.70 s [1.59–1.73] | 0.000 | 98 | yes |
| `/signal/stft` | 3 | 402 [217–486] | 96 [90–110] | 2.00 s [1.69–2.06] | 0.000 | 98 | yes |
| `/signal/superposition` | 3 | 338 [297–374] | 80 [73–98] | 1.50 s [1.42–1.58] | 0.000 | 99 | yes |
| `/signal/symmetry` | 3 | 342 [326–380] | 96 [76–162] | 2.04 s [1.68–2.10] | 0.000 | 98 | yes |
| `/signal/upsample` | 3 | 283 [169–328] | 58 [43–88] | 1.51 s [1.42–2.30] | 0.000 | 99 | yes |
| `/signal/wiener` | 3 | 381 [277–407] | 124 [122–181] | 1.61 s [1.51–1.66] | 0.000 | 98 | yes |
| `/signal/window` | 3 | 242 [205–409] | 32 [28–37] | 1.87 s [1.71–1.89] | 0.000 | 99 | yes |
| `/signal/zeropad` | 3 | 199 [165–216] | 53 [49–61] | 2.08 s [1.50–2.13] | 0.000 | 98 | yes |
| `/signal/ztransform` | 3 | 277 [156–312] | 106 [84–109] | 1.74 s [1.54–1.91] | 0.000 | 99 | yes |
| `/` | 3 | 60 [50–76] | 61 [50–70] | 1.57 s [1.55–1.59] | 0.000 | 100 | yes |
| `/academy/` | 3 | 292 [262–518] | 253 [250–260] | 2.02 s [1.99–2.03] | 0.000 | 94 | **no** |
| `/signal/` | 3 | 617 [583–620] | 96 [35–257] | 1.45 s [1.43–1.68] | 0.000 | 99 | yes |
| `/workbench/` | 3 | 303 [264–360] | 281 [246–302] | 2.35 s [2.33–2.39] | 0.000 | 91 | **no** |

// Targeted mutation testing of the validation suites.
//
// Each mutation injects one small fault into a temporary copy of the project and runs the relevant
// validator, which must FAIL with exit status 1 AND print the failure signature expected for that
// fault (a FAIL line naming the case, or the specific assertion). A crash, a missing interpreter or
// an unrelated error is not counted as a detection.
//
// Before any mutation, the unmodified copy must PASS every validator used, with its normal summary
// line: otherwise the environment is broken and the run stops with exit status 2 (nothing can be
// concluded). The repository itself is never modified.
//
// Usage: node scripts/mutation.mjs     (needs NumPy/SciPy/PyWavelets; PYTHON=... selects python)
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const VALIDATORS = {
  science: { script: 'scripts/validate-science.py', pass: /^(\d+)\/\1 models; (\d+)\/\2 cases;/m },
  workbench: {
    script: 'scripts/validate-workbench.py',
    pass: /^\d+ scenarios; \d+ numerical observations$/m
  },
  advanced: {
    script: 'scripts/validate-advanced.py',
    pass: /^\d+ scenarios; \d+ observations; all passed$/m
  }
};

// [name, file, find, replace, suite, expected failure signature (stdout + stderr)]
export const MUTATIONS = [
  // Second counter-audit (fd3090d): incomplete inventory, ignored FFT size.
  [
    'inventory: omitted eye experiment',
    'scripts/export-models.mjs',
    'data._fields = fields;',
    'delete data.eye; delete fields.eye; data._fields = fields;',
    'science',
    /^FAIL inventory cases: missing=.*eye/m
  ],
  [
    'STFT: ignore requested window size',
    'public/workbench/advanced.js',
    'const n = Math.min(size, 2 ** Math.floor(Math.log2(x.length)));',
    'const n = Math.min(256, 2 ** Math.floor(Math.log2(x.length)));',
    'advanced',
    /STFT geometry mismatch for requested size 512/
  ],
  // Noise of the default states: undetected while these three models were only validated at noise 0.
  [
    'default noise: eye noise scaled by 1.01',
    'public/signal/reference.js',
    'y = d.lowpass(x, fs, s.bw).map(v => v + s.noise * g()),',
    'y = d.lowpass(x, fs, s.bw).map(v => v + 1.01 * s.noise * g()),',
    'science',
    /^FAIL eye .*regenerated noise/m
  ],
  [
    'default noise: autocorrelation noise scaled by 1.01',
    'public/signal/reference.js',
    'x = real(t => sin(s.f, t) + s.noise * g(), 256),',
    'x = real(t => sin(s.f, t) + 1.01 * s.noise * g(), 256),',
    'science',
    /^FAIL autocorrelation .*regenerated noisy signal/m
  ],
  [
    'default noise: matched noise scaled by 1.01',
    'public/signal/reference.js',
    '(i >= s.delay && i < s.delay + seq.length ? seq[i - s.delay] : 0) + s.noise * g()',
    '(i >= s.delay && i < s.delay + seq.length ? seq[i - s.delay] : 0) + 1.01 * s.noise * g()',
    'science',
    /^FAIL matched .*noise regenerated/m
  ],
  // Physical faults in the models.
  [
    'analytic signal: positive-frequency gain 2 -> 1.98',
    'public/core/dsp.js',
    'const h = k < n / 2 ? 2 :',
    'const h = k < n / 2 ? 1.98 :',
    'science',
    /^FAIL hilbert/m
  ],
  [
    'RBJ peaking: alpha uses 2.02 Q',
    'public/core/dsp.js',
    "alpha = type === 'peaking' ? sn / (2 * q)",
    "alpha = type === 'peaking' ? sn / (2.02 * q)",
    'science',
    /^FAIL \w+.*(biquad|scipy|RBJ|response)/im
  ],
  [
    'analysis window: Hann replaced by a 0.51/0.49 window',
    'public/signal/models.js',
    '? 0.5 - 0.5 * Math.cos((TAU * i) / p)',
    '? 0.51 - 0.49 * Math.cos((TAU * i) / p)',
    'science',
    /^FAIL /m
  ],
  [
    'Kalman gain: R scaled by 1.05',
    'public/signal/reference.js',
    'K = Pv / (Pv + s.R);',
    'K = Pv / (Pv + 1.05 * s.R);',
    'science',
    /^FAIL kalman/m
  ],
  [
    'Goertzel: coefficient frequency off by 0.2 %',
    'public/signal/research/estimation.js',
    'coeff = 2 * Math.cos((2 * Math.PI * k) / N);',
    'coeff = 2 * Math.cos((2 * Math.PI * k * 1.002) / N);',
    'science',
    /^FAIL goertzel/m
  ],
  [
    'Q function: argument scaled by 1.01',
    'public/signal/research/comms.js',
    'export const qfunc = x => 0.5 * erfc(x / Math.SQRT2);',
    'export const qfunc = x => 0.5 * erfc((1.01 * x) / Math.SQRT2);',
    'science',
    /^FAIL ber/m
  ],
  [
    'workbench spectrum: symmetric instead of periodic Hann',
    'public/workbench/engine.js',
    '0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n); // periodic',
    '0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1)); // periodic',
    'workbench',
    /^AssertionError: .*'spectrum',/m
  ],
  // Regression tests for the three defects found by the counter-audit (29 Dec 2026).
  [
    'counter-audit 1: complex comparison (256-QAM grid y + 1e-4 at points 0 and 255)',
    'public/signal/reference.js',
    'y: (2 * Math.floor(i / 16) - 15) / k\n',
    'y: (2 * Math.floor(i / 16) - 15) / k + (i === 0 || i === 255 ? 1e-4 : 0)\n',
    'science',
    /^FAIL qam256 .*square grid closed form/m
  ],
  [
    'counter-audit 2a: workbench results list one scenario short',
    'scripts/export-workbench.mjs',
    'console.log(JSON.stringify(results));',
    'console.log(JSON.stringify(results.slice(0, -1)));',
    'workbench',
    /^ValueError: zip\(\) argument 2 is shorter than argument 1/m
  ],
  // Models formerly at L3: each fault must be caught (their independent checks were verified to
  // catch it alone, with the re-implementation checks removed, on 29 Dec 2026).
  [
    'compressor: ratio scaled by 1.01',
    'public/signal/reference.js',
    'y: v <= s.threshold ? v : s.threshold + (v - s.threshold) / s.ratio',
    'y: v <= s.threshold ? v : s.threshold + (v - s.threshold) / (s.ratio * 1.01)',
    'science',
    /^FAIL compressor/m
  ],
  [
    'epicycles: second harmonic −3.01 instead of −3',
    'public/signal/reference.js',
    'x: Math.cos(t) + s.a * Math.cos(-3 * t),',
    'x: Math.cos(t) + s.a * Math.cos(-3.01 * t),',
    'science',
    /^FAIL epicycles/m
  ],
  [
    'quantization: step 2/L instead of 2/(L − 1)',
    'public/signal/models.js',
    'step = 2 / (levels - 1);',
    'step = 2 / levels;',
    'science',
    /^FAIL quantization/m
  ],
  [
    'reconstruct: sinc kernel scaled by 0.999',
    'public/signal/reference.js',
    'm.sinc(s.fs * t - k), 0)',
    'm.sinc(s.fs * t - k) * 0.999, 0)',
    'science',
    /^FAIL reconstruct/m
  ],
  [
    'step: impulse one sample late',
    'public/signal/reference.js',
    'y = Array.from({ length: 48 }, (_, i) => (i === s.delay ? s.amp : 0));',
    'y = Array.from({ length: 48 }, (_, i) => (i === s.delay + 1 ? s.amp : 0));',
    'science',
    /^FAIL step/m
  ],
  // Same defect families found by the follow-up search (vacuous passes).
  [
    'vacuous pass: a case that executes no check (sine skipped)',
    'scripts/validate-science.py',
    "    id = case.split('__')[0]\n",
    "    id = case.split('__')[0]\n    if id == 'sine':\n        return\n",
    'science',
    /^FAIL sine .*no check executed/m
  ],
  [
    'vacuous pass: empty Monte Carlo BER series',
    'public/signal/research/comms.js',
    'if (run.errors > 0)',
    'if (run.errors < 0)',
    'science',
    /^FAIL ber .*property over an empty set/m
  ],
  [
    'counter-audit 2b: advanced results list one scenario short',
    'scripts/validate-advanced.py',
    'cases:cases.map(c=>',
    'cases:cases.slice(0,-1).map(c=>',
    'advanced',
    /^ValueError: zip\(\) argument 2 is shorter than argument 1/m
  ]
];

const python = () => process.env.PYTHON || 'python3';

function copyProject() {
  const dir = mkdtempSync(join(tmpdir(), 'signal-lab-mutation-'));
  for (const p of ['public', 'scripts', 'package.json'])
    cpSync(p, join(dir, p), { recursive: true });
  return dir;
}

function validate(dir, suite) {
  const run = spawnSync(python(), ['-W', 'error', VALIDATORS[suite].script, '--check'], {
    cwd: dir,
    encoding: 'utf8'
  });
  return { ...run, output: (run.stdout ?? '') + '\n' + (run.stderr ?? '') };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  // 1. Baseline: the unmodified project must pass every validator used, with its summary line.
  const base = copyProject();
  for (const suite of new Set(MUTATIONS.map(m => m[4]))) {
    const run = validate(base, suite);
    if (run.error || run.status !== 0 || !VALIDATORS[suite].pass.test(run.stdout ?? '')) {
      console.log(`BASELINE FAILED (${suite}): ${run.error?.message || 'status ' + run.status}`);
      console.log((run.output || '').trim().split('\n').slice(-3).join('\n'));
      console.log('environment broken: no mutation result can be trusted');
      rmSync(base, { recursive: true, force: true });
      process.exit(2);
    }
    console.log(`baseline ${suite}: pass`);
  }
  rmSync(base, { recursive: true, force: true });

  // 2. Mutations: each must fail with status 1 and its expected signature.
  let failures = 0;
  for (const [name, file, find, replace, suite, signature] of MUTATIONS) {
    const dir = copyProject();
    const src = readFileSync(join(dir, file), 'utf8');
    if (src.split(find).length !== 2) {
      console.log(`ERROR  ${name}: injection point not found exactly once in ${file}`);
      failures++;
      rmSync(dir, { recursive: true, force: true });
      continue;
    }
    writeFileSync(join(dir, file), src.replace(find, replace));
    const run = validate(dir, suite);
    const failed = (run.stdout ?? '').split('\n').filter(l => l.startsWith('FAIL')).length;
    const caught = !run.error && run.status === 1 && signature.test(run.output);
    console.log(
      `${caught ? 'CAUGHT' : 'MISSED'} ${name} (${suite}: status ${run.status}, ${failed} FAIL line(s))`
    );
    if (!caught) failures++;
    rmSync(dir, { recursive: true, force: true });
  }
  console.log(
    failures ? `${failures} mutation(s) not detected` : `all ${MUTATIONS.length} mutations detected`
  );
  process.exit(failures ? 1 : 0);
}

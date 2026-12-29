// Targeted mutation testing of the validation suites. Each mutation injects a
// small, physically meaningful fault into a temporary copy of the project and
// runs the relevant validator, which must FAIL (non-zero exit). The repository
// itself is never modified. Usage: node scripts/mutation.mjs   (needs NumPy/SciPy)
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const MUTATIONS = [
  [
    'analytic signal: positive-frequency gain 2 -> 1.98',
    'public/core/dsp.js',
    'const h = k < n / 2 ? 2 :',
    'const h = k < n / 2 ? 1.98 :',
    'science'
  ],
  [
    'RBJ peaking: alpha uses 2.02 Q',
    'public/core/dsp.js',
    "alpha = type === 'peaking' ? sn / (2 * q)",
    "alpha = type === 'peaking' ? sn / (2.02 * q)",
    'science'
  ],
  [
    'analysis window: Hann replaced by a 0.51/0.49 window',
    'public/signal/models.js',
    '? 0.5 - 0.5 * Math.cos((TAU * i) / p)',
    '? 0.51 - 0.49 * Math.cos((TAU * i) / p)',
    'science'
  ],
  [
    'Kalman gain: R scaled by 1.05',
    'public/signal/reference.js',
    'K = Pv / (Pv + s.R);',
    'K = Pv / (Pv + 1.05 * s.R);',
    'science'
  ],
  [
    'Goertzel: coefficient frequency off by 0.2 %',
    'public/signal/research/estimation.js',
    'coeff = 2 * Math.cos((2 * Math.PI * k) / N);',
    'coeff = 2 * Math.cos((2 * Math.PI * k * 1.002) / N);',
    'science'
  ],
  [
    'Q function: argument scaled by 1.01',
    'public/signal/research/comms.js',
    'export const qfunc = x => 0.5 * erfc(x / Math.SQRT2);',
    'export const qfunc = x => 0.5 * erfc((1.01 * x) / Math.SQRT2);',
    'science'
  ],
  [
    'workbench spectrum: symmetric instead of periodic Hann',
    'public/workbench/engine.js',
    '0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n); // periodic',
    '0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1)); // periodic',
    'workbench'
  ]
];
const validators = {
  science: 'scripts/validate-science.py',
  workbench: 'scripts/validate-workbench.py'
};

if (import.meta.url === `file://${process.argv[1]}`) {
  let failures = 0;
  for (const [name, file, find, replace, suite] of MUTATIONS) {
    const dir = mkdtempSync(join(tmpdir(), 'signal-lab-mutation-'));
    for (const p of ['public', 'scripts', 'package.json'])
      cpSync(p, join(dir, p), { recursive: true });
    const src = readFileSync(join(dir, file), 'utf8');
    if (src.split(find).length !== 2) {
      console.log(`ERROR  ${name}: injection point not found exactly once in ${file}`);
      failures++;
      rmSync(dir, { recursive: true, force: true });
      continue;
    }
    writeFileSync(join(dir, file), src.replace(find, replace));
    const run = spawnSync(process.env.PYTHON || 'python3', [validators[suite], '--check'], {
      cwd: dir,
      encoding: 'utf8'
    });
    const failed = run.stdout.split('\n').filter(l => l.startsWith('FAIL')).length;
    const caught = run.status !== 0;
    console.log(`${caught ? 'CAUGHT' : 'MISSED'} ${name} (${suite}: ${failed} failing case(s))`);
    if (!caught) failures++;
    rmSync(dir, { recursive: true, force: true });
  }
  console.log(
    failures ? `${failures} mutation(s) not detected` : `all ${MUTATIONS.length} mutations detected`
  );
  process.exit(failures ? 1 : 0);
}

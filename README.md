# Engineering Labs — Mehdi Abdelhak

Interactive engineering experiments for a professional portfolio. The first release is **Signal Lab**, a dependency-free browser DSP laboratory (FR/EN). All calculations run locally: no API, account, tracking, paid hosting dependency or audio playback.

## Run locally
Requires Node.js 20+.
```bash
npm test
npm run build
npm run dev
```
Open http://127.0.0.1:4173/ and then Signal Lab. The build outputs static files in `dist/`.

## Scope of v0.1.0
- Radix-2 FFT and normalized one-sided amplitude spectrum
- Sampling and aliasing of a pure sine
- One-pole causal IIR, complementary high-pass and exact discrete frequency response
- Full linear convolution and moving-average kernel
- AM/FM time-domain signals and amplitude spectra
- Normalized square 4/16/64-QAM, seeded Gaussian noise and nearest-neighbor symbol detection

The models are intentionally educational, not certified industrial simulations. See [validation](docs/VALIDATION.md).

## Architecture
```
public/
  index.html          # portfolio hub (roadmap, not completed projects)
  core/               # shared style, canvas plotter, numerical DSP
  signal/             # Signal Lab interface and experiment definitions
tests/                # Node built-in assertions; no test packages
docs/                 # roadmap, scientific assumptions, deployment guide
.github/workflows/    # CI runs tests and static build
```
The common styling, plotting interface, and module pattern can be reused by future labs. Each future lab must get domain-specific model tests.

## Deploy
Import a new repository into a personal Vercel project, use the included vercel.json and select the free plan only if eligible. Build: `npm run build`, output: `dist`. No environment variables. See [roadmap](docs/ROADMAP.md). No LinkedIn publication is authorized without explicit validation.

## Authorship and review
Prototype developed with AI assistance for Mehdi Abdelhak; the owner should review the code, scientific assumptions and project description before presenting it professionally. VIGIE and CyberAcademy are references to existing projects, not imported or represented as deployed here.

## Interface v0.2.0
The experimental landing page and Signal Lab use a light editorial shell and dark scientific instruments. Fourier decomposition is shown in three separated orthographic planes using the same two-tone equations. The cursor moves through a fixed 160 ms observation interval; this is a visual inspection aid rather than a physical 3D simulation. Existing numerical experiments and their validation are unchanged.

## Interface v0.3.0
18 interactive experiments are organized into 11 curriculum chapters. Chapters with no completed module are listed as planned in the curriculum page. The scientific equations are rendered using native semantic MathML, with a serif mathematical font stack (no third-party requests). Dedicated model tests cover sine power, Fourier series, window gain, quantization bounds, FIR properties, cross-correlation, pole-zero cancellation, noise, OFDM orthogonality and Doppler. The 70-experiment curriculum remains an ongoing target, not a completed release.

## Interface v1.0.0 — full interactive catalogue
70 experiments across 11 chapters. 52 additional modules use native MathML with the compact in-project renderer; the initial 18 retain explicit semantic MathML. New simulations cover signal primitives, FFT/CTFT/STFT, digitization, filters, systems, transforms, modulation, estimation, audio DSP (visual synthetic signals only), radar and antenna array factors. Dark mission-control theme is original, with accessible parameter controls and bilingual catalog.

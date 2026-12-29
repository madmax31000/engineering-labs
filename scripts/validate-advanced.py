"""Independent SciPy comparison for STFT density and Welch, plus executable Python export."""
import sys
import subprocess,json
from pathlib import Path
import numpy as np
from scipy import signal
import scipy
root=Path(__file__).resolve().parents[1]
cases=[]
for fs in [1000,48000]:
    for n in [256,512,1024]:
        for kind in ['tone','chirp','noise']:
            t=np.arange(4096)/fs
            x={'tone':lambda:0.3+np.sin(2*np.pi*fs*.125*t),'chirp':lambda:signal.chirp(t,fs*.02,t[-1],fs*.35),'noise':lambda:np.random.default_rng(42).normal(size=t.size)}[kind]()
            cases.append(dict(fs=fs,n=n,x=x.tolist(),kind=kind))
chain=[{'type':'dc'},{'type':'lowpass','fc':100,'q':2**-.5},{'type':'highpass','fc':20,'q':.8},{'type':'bandpass','fc':65,'q':2},{'type':'notch','fc':70,'q':5},{'type':'moving','n':7},{'type':'gain','db':6},{'type':'normalize'},{'type':'gain','db':30,'bypass':True}]
payload={'cases':cases,'chain':chain}
js="""import {timeFrequency,pipelineCode} from './public/workbench/advanced.js'; import {process as apply} from './public/workbench/engine.js'; let s='';for await(const c of process.stdin)s+=c;const {cases,chain}=JSON.parse(s);console.log(JSON.stringify({cases:cases.map(c=>{const r=timeFrequency(c.x,c.fs,c.n);return {...r,psd:Array.from(r.psd),density:Array.from(r.density)}}),code:pipelineCode(chain,1000),output:Array.from(apply(cases[0].x,1000,chain))}));"""
r=json.loads(subprocess.run(['node','--input-type=module','-e',js],input=json.dumps(payload),text=True,capture_output=True,check=True,cwd=root).stdout)
report=[]
for c,a in zip(cases, r['cases'], strict=True):
    # All fixtures have 4096 samples and fewer than 160 frames.
    n = c['n']
    if (a['n'], a['hop'], a['bins'], a['frames']) != (n, n//2, n//2+1, 1+(len(c['x'])-n)//(n//2)):
        raise AssertionError(f"STFT geometry mismatch for requested size {n}")
    f,t,p=signal.spectrogram(np.asarray(c['x']),fs=c['fs'],window='hann',nperseg=n,noverlap=n//2,detrend=False,scaling='density',mode='psd')
    fw,pw=signal.welch(np.asarray(c['x']),fs=c['fs'],window='hann',nperseg=n,noverlap=n//2,detrend=False,scaling='density')
    actual=np.array(a['density']).reshape(a['frames'],a['bins']).T
    assert p.size>0 and pw.size>0 and len(a['psd'])==pw.size,('empty or truncated spectrum',c['kind'],c['fs'],c['n'])
    np.testing.assert_allclose(actual,p,rtol=1e-8,atol=1e-12)
    np.testing.assert_allclose(a['psd'],pw,rtol=1e-8,atol=1e-12)
    report.append({'case':f"{c['kind']}-{c['fs']}-{c['n']}",'observations':int(p.size+pw.size),'max_abs_error':float(max(np.max(abs(actual-p)),np.max(abs(a['psd']-pw))))})
ns={};exec(r['code'],ns)
actual=ns['signal_lab'](cases[0]['x']);assert len(actual)==len(cases[0]['x'])>0,'exported pipeline output length';np.testing.assert_allclose(actual,r['output'],rtol=1e-8,atol=1e-10)
report.append({'case':'export-python-all-stages','observations':len(actual),'max_abs_error':float(np.max(abs(actual-r['output'])))})
out={'scope':'synthetic numerical verification; no hardware calibration or external certification','reference':f'NumPy {np.__version__}; SciPy {scipy.__version__}','cases':len(report),'observations':sum(c['observations'] for c in report),'results':report}
if '--check' not in sys.argv: (root/'public/workbench/advanced-validation.json').write_text(json.dumps(out,indent=2)+'\n')
print(f"{out['cases']} scenarios; {out['observations']} observations; all passed")

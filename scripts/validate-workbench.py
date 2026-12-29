"""Independent SciPy/NumPy benchmarks, including file interchange.
Synthetic calibration data only; no physical-instrument certification."""
import sys
import json, tempfile, subprocess
from pathlib import Path
import numpy as np
import scipy
from scipy import signal
from scipy.io import wavfile
def stage_ref(x,fs,s):
    if s.get('bypass'): return x
    kind=s['type']
    if kind in ['lowpass','highpass']:
        # Butterworth reference for Q=1/sqrt(2).
        if abs(s['q']-2**-.5)<1e-12:
            return signal.sosfilt(signal.butter(2,s['fc'],btype=kind,fs=fs,output='sos'),x)
        w=2*np.pi*s['fc']/fs; alpha=np.sin(w)/(2*s['q']); c=np.cos(w)
        b=np.array([(1-c)/2,1-c,(1-c)/2]) if kind=='lowpass' else np.array([(1+c)/2,-1-c,(1+c)/2])
        return signal.lfilter(b,[1+alpha,-2*c,1-alpha],x)
    if kind in ['bandpass','notch']:
        # SciPy's peak/notch bandwidth is defined by a digital 3 dB width;
        # use its exact corresponding bandwidth for the RBJ alpha parameter.
        w=2*np.pi*s['fc']/fs; alpha=np.sin(w)/(2*s['q']); q_eff=w/(2*np.arctan(alpha))
        b,a=(signal.iirpeak if kind=='bandpass' else signal.iirnotch)(w/np.pi,q_eff)
        return signal.lfilter(b,a,x)
    if kind=='moving':return signal.lfilter(np.ones(s['n'])/s['n'],[1],x)
    if kind=='dc':return x-np.mean(x)
    if kind=='gain':return x*10**(s['db']/20)
    if kind=='normalize':return x/np.max(np.abs(x)) if np.max(np.abs(x)) else x.copy()
    raise ValueError(kind)
def main():
    report=[]
    with tempfile.TemporaryDirectory() as td:
        tmp=Path(td);cases=[];expected={}
        def add(id,fs,x,stages,**extra):
            c=dict(id=id,fs=fs,input=x.tolist(),stages=stages,**extra);cases.append(c);expected[id]=x
        for fs in [1000,48000]:
            n=4096;t=np.arange(n)/fs;x=.2+.6*np.sin(2*np.pi*fs*.023*t)+.3*np.sin(2*np.pi*fs*.2*t)
            for typ in ['lowpass','highpass','bandpass','notch']:
                for fc,q in [(fs*.1,2**-.5),(fs*.01,5),(fs*.44,.2)]:
                    add(f'{typ}-{fs}-{fc}-{q}',fs,x,[dict(type=typ,fc=fc,q=q)])
        x=np.sin(2*np.pi*70*np.arange(2048)/2048)+.3
        add('moving',2048,x,[dict(type='moving',n=39)])
        add('gain',2048,x,[dict(type='gain',db=-17)])
        add('dc',2048,x,[dict(type='dc')])
        add('normalize',2048,x,[dict(type='normalize')])
        add('pipeline',2048,x,[dict(type='dc'),dict(type='lowpass',fc=200,q=2**-.5),dict(type='moving',n=9),dict(type='gain',db=6),dict(type='normalize'),dict(type='notch',fc=70,q=3,bypass=True)],start=400,fftSize=1024,window='rect',export=str(tmp/'pipeline'))
        add('zero',2048,np.zeros(1024),[dict(type='normalize')])
        pcm=np.round(x*12000).astype(np.int16);wavfile.write(tmp/'pcm.wav',2048,pcm)
        add('wav-pcm',2048,pcm.astype(float)/32768,[dict(type='gain',db=3)],wav=str(tmp/'pcm.wav'))
        stereo=np.stack([x*.2,x*.7],axis=1).astype(np.float32);wavfile.write(tmp/'stereo.wav',2048,stereo)
        add('wav-float-stereo',2048,stereo[:,1].astype(float),[],wav=str(tmp/'stereo.wav'),channel=1)
        np.savetxt(tmp/'input.csv',np.c_[np.arange(len(x))/2048,x],delimiter=',',header='time_s,value',comments='')
        add('csv-timestamp',2048,x,[dict(type='highpass',fc=10,q=2**-.5)],csv=str(tmp/'input.csv'))
        # French spreadsheet export: semicolon columns, decimal comma, accented header (v2).
        rows=['temps (s);tension (µV)']+[f'{i/2048:.12g};{v:.17g}'.replace('.',',') for i,v in enumerate(x)]
        (tmp/'input-fr.csv').write_text('\r\n'.join(rows),encoding='utf-8')
        add('csv-french-decimal-comma',2048,x,[dict(type='lowpass',fc=100,q=2**-.5)],csv=str(tmp/'input-fr.csv'))
        req=tmp/'cases.json';req.write_text(json.dumps({'cases':cases}))
        out=json.loads(subprocess.check_output(['node','scripts/export-workbench.mjs',str(req)]))
        for c,r in zip(cases, out, strict=True):
            x=expected[c['id']];y=x.copy();fs=c['fs']
            for s in c['stages']: y=stage_ref(y,fs,s)
            n=r['fft']['n'];start=r['fft']['start'];w=signal.get_window('hann',n) if c.get('window','hann')=='hann' else np.ones(n)
            spec=np.abs(np.fft.rfft(y[start:start+n]*w))/w.sum();spec[1:-1]*=2
            errors={}
            for name,a,b,tol in [('input',r['input'],x,1e-10),('output',r['output'],y,2e-8),('spectrum',r['fft']['amplitude'],spec,2e-8),('stats',[r['stats']['mean'],r['stats']['rms'],r['stats']['peak']],[y.mean(),np.sqrt(np.mean(y*y)),np.max(np.abs(y))],2e-8)]:
                a=np.asarray(a);b=np.asarray(b);assert a.shape==b.shape and a.size>0,(c['id'],name,'shape',a.shape,b.shape);error=float(np.max(np.abs(a-b)));assert np.allclose(a,b,atol=tol,rtol=tol),(c['id'],name,error);errors[name]={'max_abs_error':error,'atol':tol,'rtol':tol,'points':a.size}
            if c.get('export'):
                rate,z=wavfile.read(c['export']+'.wav');assert rate==fs;np.testing.assert_allclose(z,y,atol=1e-7,rtol=1e-7);csv=np.loadtxt(c['export']+'.csv',delimiter=',',skiprows=1);np.testing.assert_allclose(csv[:,0],np.arange(len(y))/fs);np.testing.assert_allclose(csv[:,1],x,atol=1e-9);np.testing.assert_allclose(csv[:,2],y,atol=2e-8);errors['exports']={'max_abs_error':float(np.max(np.abs(z-y))),'atol':1e-7,'rtol':1e-7,'points':4*y.size}
            report.append({'id':c['id'],'checks':errors});print('PASS',c['id'])
    points=sum(v['points'] for r in report for v in r['checks'].values())
    result={'passed':len(report),'points':points,'numpy':np.__version__,'scipy':scipy.__version__,'scope':'Independent numerical comparisons; synthetic calibration signals, no physical instrument calibration.','cases':report}
    if '--check' not in sys.argv: Path('public/workbench/validation.json').write_text(json.dumps(result,indent=2)+'\n')
    print(f'{len(report)} scenarios; {points} numerical observations')
if __name__=='__main__':main()

"""Independent numerical benchmark of every experiment's selected observable.
Run from project root: python scripts/validate-science.py.
Reference algorithms: NumPy FFT, SciPy signal, scipy.special, scipy.stats,
SciPy integration, and analytic engineering identities (see VALIDATION.md).
This is a numerical verification, not external peer review or certification."""
import json, subprocess, sys
from pathlib import Path
import numpy as np
from scipy import signal, special, stats, integrate
import scipy
data=json.loads(subprocess.check_output(['node','scripts/export-models.mjs']))
fixtures=data.pop('_noise')
checks={}
def compare(id,actual,expected,atol=1e-8,rtol=1e-8):
    a,b=np.asarray(actual,dtype=float),np.asarray(expected,dtype=float)
    if a.shape!=b.shape: raise AssertionError(f'{id}: shapes {a.shape} vs {b.shape}')
    err=float(np.max(np.abs(a-b)))
    if not np.allclose(a,b,atol=atol,rtol=rtol): raise AssertionError(f'{id}: max error {err:.6g}, tolerance {atol:g} + {rtol:g} relative')
    checks.setdefault(id,[]).append({'max_abs_error':err,'atol':atol,'rtol':rtol,'points':a.size})
def amp(x,fs):
    y=np.abs(np.fft.rfft(x))/len(x); y[1:-1]*=2
    return y
def t(n,fs):return np.arange(n)/fs
def sin(f,t):return np.sin(2*np.pi*f*t)
def cos(f,t):return np.cos(2*np.pi*f*t)
def met(r,n):return float(str(r['metrics'][n][1]).split(' ')[0])
def check(case,s,r):
    id=case.split('__')[0]
    def p(i=0,j=0,k='y'): return np.array([a[k] for a in r['plots'][i]['series'][j]['data']])
    def eq(a,b,atol=1e-8,rtol=1e-8): compare(case,a,b,atol,rtol)
    if id=='fourier':
        x=sin(s['f1'],t(s['n'],1024))+s['amp']*sin(s['f2'],t(s['n'],1024));eq(p(1),amp(x,1024)[:len(p(1))]);eq(p(),x[:len(p())])
    elif id=='sampling':
        tt=p(0,1,'x'); f=((s['f']+s['fs']/2)%s['fs'])-s['fs']/2;eq(p(0,1),sin(f,tt));eq(p(0,2),sin(s['f'],p(0,2,'x')))
    elif id=='filters':
        a=np.exp(-2*np.pi*s['fc']/1000);x=p(0,0);y=signal.lfilter([1-a],[1,-a],x);eq(p(0,1),y if s['mode']=='lp' else x-y)
        f,h=signal.freqz([1-a],[1,-a],worN=p(1,0,'x'),fs=1000);eq(p(1),20*np.log10(np.maximum(1e-4,np.abs(h if s['mode']=='lp' else 1-h))))
    elif id=='convolution': eq(p(1),np.convolve(p(),np.ones(s['len'])/s['len']))
    elif id=='modulation':
        tt=t(2048,2048);x=(1+s['index']*sin(s['fm'],tt))*cos(s['fc'],tt) if s['mode']=='AM' else np.cos(2*np.pi*s['fc']*tt+s['index']*sin(s['fm'],tt));eq(p(1),amp(x,2048)[:len(p(1))]);
        if s['mode']=='FM':eq(p(1)[s['fc']],abs(special.jv(0,s['index'])))
    elif id=='qam':
        pts=p(0,1,'x')+1j*p(0,1);rx=p(0,0,'x')+1j*p();eq(np.mean(np.abs(pts)**2),1);nearest=np.argmin(abs(rx[:,None]-pts[None,:]),axis=1);eq(met(r,2),100*np.mean(nearest!=np.arange(len(rx))%len(pts)),.0051,0)
    elif id=='sine':eq(p(),s['a']*np.sin(2*np.pi*s['f']*p(0,0,'x')+np.deg2rad(s['phase'])))
    elif id=='phasor':eq(p(0,2,'x')+0,np.array([s['a']*np.cos(np.deg2rad(s['phase']))]));eq(p(0,2),np.array([s['a']*np.sin(np.deg2rad(s['phase']))]))
    elif id=='energy':eq(p(),np.cumsum(p(1)**2)/1000)
    elif id=='series':
        n=2*np.arange(s['n'])+1;eq(p(1),4/np.pi/n);eq(p(0,1),np.sum(4/np.pi/n[:,None]*np.sin(2*np.pi*s['f']*n[:,None]*p(0,1,'x')),axis=0))
    elif id=='window':
        w=signal.windows.hann(256,sym=True);eq(p(),w);eq(p(1),20*np.log10(np.maximum(1e-6,amp(w*sin(s['f'],t(256,256)),256)/w.mean())),1e-6)
    elif id=='quantization':
        q=2/(2**s['bits']-1);expected=-1+q*np.floor((p()+1)/q+.5);eq(p(0,1),expected);eq(p(1),expected-p())
    elif id=='fir':
        h=signal.firwin(s['n'],s['fc'],fs=512,window='hamming');eq(p(),h);eq(p(1),np.abs(signal.freqz(h,worN=p(1,0,'x'),fs=512)[1]))
    elif id=='correlation':eq(p(1),signal.correlate(p(),p(0,1),mode='full'));eq(p(1,0,'x'),signal.correlation_lags(len(p()),len(p(0,1))))
    elif id=='polezero':
        phi=np.deg2rad(s['angle']);z=s['rz']*np.exp(1j*phi);pole=s['rp']*np.exp(1j*phi);eq(p(1),np.abs(signal.freqz([1,-z],[1,-pole],worN=p(1,0,'x'),fs=1000)[1]))
    elif id=='noise':
        x=p(0,1);y=p();noise=y-x;eq(met(r,0),10*np.log10(np.mean(x*x)/np.mean(noise*noise)),.0051,0);eq(p(1),amp(y,512))
    elif id=='ofdm':
        carriers=np.stack([p(0,i) for i in range(s['n'])]);eq(carriers@carriers.T/carriers.shape[1],np.eye(s['n'])*.5);eq(p(0,s['n']),carriers.sum(axis=0))
    elif id=='doppler':
        fd=2*s['v']*s['fc']*1e9/299792458;eq(p(),cos(fd,p(0,0,'x')));eq(p(0,1),sin(fd,p(0,1,'x')))
    elif id=='standard':eq(p(),signal.square(2*np.pi*s['f']*p(0,0,'x')));eq(p(1),amp(p(),512))
    elif id=='step':
        n=p(0,0,'x');eq(p(),s['amp']*(n>=s['delay']));eq(p(1),s['amp']*(n==s['delay']))
    elif id=='symmetry':
        x=p();eq(p(0,1),(x+x[::-1])/2);eq(p(0,2),(x-x[::-1])/2)
    elif id=='exponential':
        tt=p(0,0,'x');eq(p(),np.exp(-tt/s['tau'])*cos(s['f'],tt));eq(p(0,1),np.exp(-tt/s['tau']))
    elif id=='complexmix':eq(p(),sin(s['f']-s['df']/2,p(0,0,'x'))+sin(s['f']+s['df']/2,p(0,0,'x')))
    elif id=='ctft':eq(p(1),s['T']*np.sinc(p(1,0,'x')*s['T']))
    elif id=='stft':
        N=s['n'];H=N//4;window=signal.windows.hann(N,sym=True)
        f,tt,Z=signal.stft(p(),fs=512,window=window,nperseg=N,noverlap=N-H,boundary=None,padded=False)
        magnitude=np.abs(Z);magnitude[1:-1]*=2;eq(p(1,0,'z'),20*np.log10(np.maximum(1e-4,magnitude.T.ravel())),1e-7)
    elif id=='epicycles':
        q=np.deg2rad(s['phase']);z=np.exp(1j*q)+s['a']*np.exp(-3j*q);eq([p(0,2,'x')[0],p(0,2)[0]],[z.real,z.imag])
    elif id=='dft':
        x=cos(s['f'],t(64,64));z=np.fft.fft(x)[s['bin']];eq([met(r,0),met(r,1)],[z.real,z.imag],.0051,0);eq(p(1),amp(x,64))
    elif id=='zeropad':
        x=sin(40,t(128,512))+sin(40+s['df'],t(128,512));z=np.pad(x,(0,s['n']-128));eq(p(),amp(z,512)[:len(p())]*s['n']/128)
    elif id=='pcm':
        levels=2**s['bits']-1;q=int(np.floor((s['value']+1)*levels/2+.5));eq(p(),[int(x) for x in format(q,f"0{s['bits']}b")]);eq(met(r,2),-1+2*q/levels,.000051,0)
    elif id=='reconstruct':
        k=np.arange(len(p(0,2)));eq(p(0,1),np.sinc(s['fs']*p(0,1,'x')[:,None]-k)@p(0,2))
    elif id=='upsample':
        L=s['L'];x=sin(s['f'],t(128,128));y=np.zeros(128*L);y[::L]=x;eq(p(),y[:len(p())]);eq(p(1),amp(y,128*L))
    elif id=='decimation':
        M=s['M'];x=sin(8,t(512,512))+.7*sin(100,t(512,512));h=signal.firwin(63,.4*512/M,fs=512);y=signal.lfilter(h,[1],x)[::M];eq(p(),y);eq(p(1),amp(y,512/M))
    elif id in ('bandpass','notch'):
        w=2*np.pi*s['fc'];q=s['q'];b=[w/q,0] if id=='bandpass' else [1,0,w*w];eq(p(),np.abs(signal.freqs(b,[1,w/q,w*w],worN=2*np.pi*p(0,0,'x'))[1]))
    elif id=='butterworth':
        b,a=signal.butter(s['n'],2*np.pi*s['fc'],analog=True);eq(p(),np.abs(signal.freqs(b,a,worN=2*np.pi*p(0,0,'x'))[1]))
    elif id=='chebyshev':
        b,a=signal.cheby1(s['n'],s['ripple'],1,analog=True);eq(p(),np.abs(signal.freqs(b,a,worN=p(0,0,'x'))[1]))
    elif id=='adaptive':
        x=sin(.13,np.arange(100));eq(p(),s['gain']*(1-np.cumprod(1-s['mu']*x*x)))
    elif id=='movingavg':eq(p(),signal.lfilter(np.ones(s['N'])/s['N'],[1],p(0,1)))
    elif id=='stepresponse':
        wn=s['wn'];_,y=signal.step(([wn**2],[1,2*s['zeta']*wn,wn**2]),T=p(0,0,'x'));eq(p(),y)
    elif id=='stability':eq(p(),signal.lfilter([1],[1,-s['a']],np.r_[1.,np.zeros(len(p())-1)]))
    elif id=='invariance':
        x=np.r_[np.zeros(s['k']),np.arange(30)>=5];x[s['k']+12:]=0;eq(p(),np.convolve(x,np.ones(s['L'])/s['L']));eq(p(0,1),p())
    elif id=='superposition':
        tt=p(0,0,'x');eq(p(),2*(s['a']*sin(3,tt)+s['b']*cos(5,tt)));eq(p(0,1),p())
    elif id=='laplace':
        # Numerical quadrature, rather than re-evaluating the JS closed form.
        eq(p(1),[integrate.quad(lambda tt:np.exp(-(ss+s['a'])*tt),0,np.inf)[0] for ss in p(1,0,'x')])
    elif id=='ztransform':eq(p(),np.cumsum((s['a']/s['radius'])**np.arange(30)))
    elif id=='haar':
        x=sin(s['f'],t(64,64))+s['edge']*(np.arange(64)>=32);a,b=p(),p(1);recon=np.empty(64);recon[::2]=(a+b)/np.sqrt(2);recon[1::2]=(a-b)/np.sqrt(2);eq(recon,x);eq(np.sum(a*a+b*b),np.sum(x*x))
    elif id=='hilbert':eq(p(0,1),signal.hilbert(p()).imag)
    elif id=='pm':
        tt=p(0,0,'x');eq(p(),np.cos(2*np.pi*80*tt+s['index']*cos(s['fm'],tt)));eq(p(1),amp(p(),1024))
    elif id=='dsb':
        y=p(1);expected=np.zeros_like(y);expected[80-s['fm']]=expected[80+s['fm']]=s['index']/2;eq(y,expected)
    elif id=='ssb':
        y=p(1);expected=np.zeros_like(y);expected[80+s['fm']]=s['index'];eq(y,expected)
    elif id=='envelope':eq(p(0,1),np.abs(signal.hilbert(p())))
    elif id in ('ask','fsk','bpsk'):
        bits=p(0,1);tt=p(0,0,'x');f=np.where(bits==1,18,8);expected=bits*cos(10,tt) if id=='ask' else np.cos(2*np.pi*f*tt) if id=='fsk' else (2*bits-1)*cos(10,tt);eq(p(),expected)
    elif id=='qam256':
        x=p(0,0,'x');y=p();eq(np.mean(x*x+y*y),1);eq(len(np.unique(x+1j*y)),256)
    elif id=='eye':
        b=np.array([1 if (i*17+i*i*3)%23<10 else -1 for i in range(64)]);x=np.repeat(b,32);a=np.exp(-2*np.pi*s['bw']/256);y=signal.lfilter([1-a],[1,-a],x);eq(np.stack([p(0,i) for i in range(30)]),np.stack([y[(i+4)*32:(i+6)*32] for i in range(30)]))
    elif id=='hamming':
        H=np.array([[1,0,1,0,1,0,1],[0,1,1,0,0,1,1],[0,0,0,1,1,1,1]])
        rx=p().astype(int);c=p(0,1).astype(int);eq(H@c%2,np.zeros(3));eq(np.dot(H@rx%2,[1,2,4]),s['err']);eq(c[[2,4,5,6]],[int(v) for v in format(s['word'],'04b')])
    elif id=='autocorrelation':
        x=sin(s['f'],t(256,256));v=signal.correlate(x,x);lags=signal.correlation_lags(len(x),len(x));eq(p(),v[abs(lags)<128]/v[len(x)-1])
    elif id=='wiener':
        x=p(0,2);z=p(0,1);g=np.mean(x*x)/(np.mean(x*x)+np.mean((z-x)**2));eq(p(),g*z)
    elif id=='kalman':
        z=p();x=0;P=1;y=[]
        for v in z:
            pred=P+s['Q'];K=pred/(pred+s['R']);x=(1-K)*x+K*v;P=(1-K)*pred;y.append(x)
        eq(p(0,2),y)
    elif id=='psd':
        N=s['N'];x=s['amp']*sin(40,t(1024,512))+.5*np.asarray(fixtures['12']);f,y=signal.welch(x,fs=512,window=signal.windows.hann(N,sym=True),nperseg=N,noverlap=N//2,detrend=False);eq(p(),10*np.log10(np.maximum(1e-12,y)),1e-7)
    elif id=='montecarlo':
        x=np.asarray(fixtures['92'])*s['sigma'];eq(p(0,1),stats.norm.pdf(p(0,1,'x'),scale=s['sigma']));eq(met(r,0),x.mean(),.00051,0);eq(met(r,1),x.var(),.00051,0)
    elif id=='equalizer':eq(p(0,1)/p(),10**(np.array([s['low'],s['mid'],s['high']])/20))
    elif id=='denoise':
        y=p(0,1);z=np.fft.fft(y);z[abs(z)/len(y)<s['threshold']]=0;eq(p(),np.fft.ifft(z).real)
    elif id=='pitch':
        x=sin(s['f'],t(2048,2048))+s['harm']*sin(2*s['f'],t(2048,2048));eq(p(),amp(x,2048));eq(p(0,1,'x'),np.array([s['f']]))
    elif id=='compressor':
        x=p(0,1,'x');eq(p(0,1),x-np.maximum(x-s['threshold'],0)*(1-1/s['ratio']))
    elif id=='audiofft':
        x=sin(s['f'],t(4096,4096))+s['a']*sin(2*s['f'],t(4096,4096))+s['a']/2*sin(3*s['f'],t(4096,4096));eq(p(1),amp(x,4096))
    elif id=='chirp':eq(p(),signal.chirp(p(0,0,'x'),f0=s['f0'],f1=s['f1'],t1=1))
    elif id=='fmcw':
        fd=2*s['range']*s['bw']*1e9/299792458;eq(p(),cos(fd,p(0,0,'x')));eq(met(r,1),299792458/(2*s['bw']*1e6),.0051,0);eq(p(1),amp(p(),512000))
    elif id=='beamforming':
        theta=np.deg2rad(p(0,0,'x'));delta=np.sin(theta)-np.sin(np.deg2rad(s['theta']));x=delta/2;expected=np.abs(np.sinc(s['N']*x)/np.sinc(x));eq(p(),expected)
    elif id=='matched':
        seq=np.array([1 if (i*i+3*i)%7<3 else -1 for i in range(16)]);eq(p(1),signal.correlate(p(),seq));eq(p(1,0,'x'),signal.correlation_lags(len(p()),len(seq)))
    else: raise AssertionError('No benchmark for '+id)

failures={}
for id,v in data.items():
    try: check(id,v['state'],v['result']);print('PASS',id)
    except Exception as e: failures[id]=str(e);print('FAIL',id,e)
passed=[id for id in data if id in checks and id not in failures]
models={id.split('__')[0] for id in data};passed_models={id.split('__')[0] for id in passed}-{id.split('__')[0] for id in failures}
report={'numpy':np.__version__,'scipy':scipy.__version__,'total_models':len(models),'passed_models':len(passed_models),'total_cases':len(data),'passed_cases':len(passed),'failed':failures,'points_checked':sum(c['points'] for id in passed for c in checks[id]),'cases':{id:checks[id] for id in passed},'scope':'Selected numerical observables, defaults plus selected stress cases and documented noise-free cases; not peer review.'}
Path('public/signal/validation.json').write_text(json.dumps(report,indent=2)+'\n')
print(f"{len(passed_models)}/{len(models)} models; {len(passed)}/{len(data)} cases; {report['points_checked']} numerical observations")
sys.exit(bool(failures))

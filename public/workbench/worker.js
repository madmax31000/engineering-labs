import {process,statistics,spectrumAt,waveEnvelope} from './engine.js';
self.onmessage=e=>{const {id,input,fs,origin,stages,start,length,fftSize,window}=e.data;try{
 const output=process(input,fs,stages),a=spectrumAt(input,fs,start,fftSize,window),b=spectrumAt(output,fs,start,fftSize,window);
 const response={id,output,stats:[statistics(input),statistics(output)],spectra:[a,b],waves:[waveEnvelope(input,fs,start,length,1600,origin),waveEnvelope(output,fs,start,length,1600,origin)]};
 self.postMessage(response,[output.buffer,a.amplitude.buffer,b.amplitude.buffer]);
}catch(error){self.postMessage({id,error:error.message})}};

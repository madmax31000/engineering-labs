import {plot} from '../core/plot.js';
import {MAX_FILE,MAX_STAGES,readWav,readCsv,channelData,demo,csvExport,wavExport} from './engine.js';
const $=id=>document.getElementById(id);
let lang=localStorage.getItem('signal-language')==='en'?'en':'fr';
const tr=(a,b)=>lang==='en'?b:a;
const types={lowpass:['Passe-bas','Low-pass'],highpass:['Passe-haut','High-pass'],bandpass:['Passe-bande','Band-pass'],notch:['Coupe-bande','Notch'],moving:['Moyenne glissante','Moving average'],gain:['Gain','Gain'],dc:['Retrait de la composante DC','DC removal'],normalize:['Normalisation crête','Peak normalization']};
const errors={invalid_number:['Valeur non finie ou hors plage numérique.','Non-finite or out-of-range value.'],invalid_rate:['Fréquence d’échantillonnage invalide (0,01 Hz–10 MHz).','Invalid sample rate (0.01 Hz–10 MHz).'],too_short:['Au moins 16 échantillons sont nécessaires.','At least 16 samples are required.'],too_long:['Limite de 524 288 échantillons par canal dépassée.','Limit of 524,288 samples per channel exceeded.'],too_large:['Le fichier dépasse 32 Mo.','File exceeds 32 MB.'],wav_format:['Structure WAV invalide, format non reconnu ou tronqué.','Invalid, unrecognized or truncated WAV structure.'],wav_unsupported:['WAV non pris en charge : PCM 8/16/24/32 bits ou float32 mono/stéréo.','Unsupported WAV: mono/stereo PCM 8/16/24/32-bit or float32 required.'],csv_numeric:['CSV : valeurs numériques décimales avec point, sans cellule vide.','CSV: numeric values with decimal point, no empty cells.'],csv_columns:['CSV : une colonne valeur, deux colonnes temps/valeur ou le CSV de comparaison exporté.','CSV: one value column, time/value columns, or exported comparison CSV.'],csv_time:['Temps non croissants ou échantillonnage irrégulier (tolérance 0,1 %).','Non-increasing time or irregular sampling (0.1% tolerance).'],filter_bounds:['Le filtre exige 10⁻⁶ Fs ≤ f ≤ (0,5 − 10⁻⁶) Fs et 0,1 ≤ Q ≤ 50.','Filter requires 10⁻⁶ Fs ≤ f ≤ (0.5 − 10⁻⁶) Fs and 0.1 ≤ Q ≤ 50.'],moving_bounds:['Nombre d’échantillons entier entre 1 et 4096.','Window length must be an integer from 1 to 4096.'],gain_bounds:['Gain de −60 à +60 dB.','Gain must be −60 to +60 dB.'],wav_rate:['L’export WAV exige une fréquence entière (Hz).','WAV export requires an integer sample rate (Hz).'],wav_range:['Amplitude trop élevée pour float32.','Amplitude too large for float32.'],too_many_stages:['Maximum 12 opérations.','Maximum 12 operations.'],file_read:['Impossible de lire ce fichier.','Unable to read this file.'],worker:['Le moteur de calcul a rencontré une erreur.','The calculation engine encountered an error.']};
const errorText=e=>errors[e]?.[lang==='fr'?0:1]||tr('Erreur de calcul ou de fichier.','Calculation or file error.');
const fmt=(x,n=4)=>x===null?'—':Math.abs(x)>=1e5||Math.abs(x)>0&&Math.abs(x)<.001?x.toExponential(3):Number(x.toPrecision(n)).toLocaleString(lang==='fr'?'fr-FR':'en-US',{maximumSignificantDigits:n});
const number=(x,n=4)=>Number(x.toPrecision(n));
let source=demo(),sourceName='',channel=0,stages=[],result=null,revision=0,fileToken=0,timer,workerError=false,fileError=null,processError=null;
const worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'});
const defaultStage=type=>({type,bypass:false,...(['lowpass','highpass','bandpass','notch'].includes(type)?{fc:number(source.fs*.08,6),q:0.70710678}:type==='moving'?{n:8}:type==='gain'?{db:0}:{})});
function defaultChain(){return [{...defaultStage('dc')},{...defaultStage('lowpass'),fc:80}]}
stages=defaultChain();
function showError(id,code){$(id).hidden=!code;$(id).textContent=code?errorText(code):''}
function updateLabels(){document.documentElement.lang=lang;document.querySelectorAll('[data-fr]').forEach(e=>e.textContent=e.dataset[lang]);for(const l of ['fr','en'])$(l).setAttribute('aria-pressed',String(l===lang));
 $('file').setAttribute('aria-label',tr('Importer un fichier WAV ou CSV','Import a WAV or CSV file'));$('stage-select').setAttribute('aria-label',tr('Type de traitement','Processing type'));$('window').setAttribute('aria-label',tr('Fenêtre FFT','FFT window'));$('freq-zoom').setAttribute('aria-label',tr('Étendue fréquentielle','Frequency extent'));$('db-span').setAttribute('aria-label',tr('Dynamique affichée','Displayed dynamic range'));$('wave').setAttribute('aria-label',tr('Signal temporel avant et après','Before and after waveform'));$('spectrum').setAttribute('aria-label',tr('Spectre avant et après','Before and after spectrum'));
 const selected=$('stage-select').value;$('stage-select').replaceChildren();for(const [v,n] of Object.entries(types)){const o=document.createElement('option');o.value=v;o.textContent=n[lang==='fr'?0:1];$('stage-select').append(o)}if(selected&&types[selected])$('stage-select').value=selected;
 sourceInfo();renderStages();showError('file-error',fileError);showError('process-error',processError);if(result)renderResult(result);else schedule();}
function sourceInfo(){
 $('source-name').textContent=source.format==='DEMO'?tr('Signal synthétique de calibration','Synthetic calibration signal'):sourceName;
 $('source-format').textContent=source.format==='DEMO'?tr('30 Hz + 240 Hz + DC · données synthétiques','30 Hz + 240 Hz + DC · synthetic data'):source.format==='WAV'?'WAV · '+source.bits+' bit · '+(source.channels===2?tr('stéréo','stereo'):tr('mono','mono')):'CSV · '+tr('mesures importées','imported measurements');
 $('sample-rate').textContent=fmt(source.fs,8)+' Hz';$('sample-count').textContent=source.signals[0].length.toLocaleString(lang==='fr'?'fr-FR':'en-US');$('source-duration').textContent=fmt(source.signals[0].length/source.fs,6)+' s';
 $('channel-wrap').hidden=source.channels!==2;$('channel').replaceChildren();
 if(source.channels===2){for(const [value,title] of (source.comparison?[['0',tr('Entrée','Input')],['1',tr('Sortie','Output')]]:[['0',tr('Gauche','Left')],['1',tr('Droite','Right')],['mix',tr('Moyenne L/R','L/R average')]])){let o=document.createElement('option');o.value=value;o.textContent=title;$('channel').append(o)}$('channel').value=channel;}
}
function renderStages(){
 $('stages').replaceChildren();$('add').disabled=stages.length>=MAX_STAGES;$('clear').disabled=!stages.length;
 stages.forEach((s,i)=>{const article=document.createElement('article');article.className='stage'+(s.bypass?' bypassed':'');let label=types[s.type][lang==='fr'?0:1];
 const titles=[tr('Monter','Move up'),tr('Descendre','Move down'),tr('Supprimer','Remove')];
 const controls=['↑','↓','×'].map((m,k)=>'<button type="button" data-action="'+k+'" title="'+titles[k]+'" aria-label="'+titles[k]+' '+label+'" '+(k===0&&i===0||k===1&&i===stages.length-1?'disabled':'')+'>'+m+'</button>').join('');
 article.innerHTML='<div class="stage-title"><strong><span class="stage-index">'+String(i+1).padStart(2,'0')+'</span>'+label+'</strong><div class="stage-actions">'+controls+'</div></div><div class="stage-fields"></div><label class="stage-bypass"><input type="checkbox" '+(s.bypass?'checked':'')+'><span>'+tr('Désactiver','Bypass')+'</span></label>';
 const fields=article.querySelector('.stage-fields');const addField=(key,name,min,max,step)=>{const l=document.createElement('label');l.textContent=name;const input=document.createElement('input');input.type='number';input.min=min;input.max=max;input.step=step;input.value=s[key];input.setAttribute('aria-label',name+' — '+label);input.addEventListener('input',()=>{s[key]=input.value===''?NaN:+input.value;schedule()});l.append(input);fields.append(l)};
 if('fc'in s){addField('fc',tr('Fréquence (Hz)','Frequency (Hz)'),source.fs*1e-6,source.fs*(.5-1e-6),'any');addField('q','Q',.1,50,'any')}
 if('n'in s)addField('n',tr('Échantillons','Samples'),1,4096,1);
 if('db'in s)addField('db',tr('Gain (dB)','Gain (dB)'),-60,60,'any');
 if(!fields.children.length)fields.hidden=true;
 article.querySelector('input[type=checkbox]').onchange=e=>{s.bypass=e.target.checked;article.classList.toggle('bypassed',s.bypass);schedule()};
 article.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>{const a=Number(b.dataset.action);if(a===2)stages.splice(i,1);else{const j=i+(a===0?-1:1);[stages[i],stages[j]]=[stages[j],stages[i]]}renderStages();schedule()});
 $('stages').append(article);
 });
}
function setSource(s,name){source=s;sourceName=name;channel=s.comparison?1:0;stages=s.format==='DEMO'?defaultChain():[];$('position').value=0;$('view').value=s.format==='DEMO'?'.1':'all';fileError=null;sourceInfo();showError('file-error',null);renderStages();schedule()}
$('demo').onclick=()=>{fileToken++;setSource(demo(),'')};
$('file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const token=++fileToken,rate=$('csv-rate').value;fileError=null;showError('file-error',null);
 try{if(f.size>MAX_FILE)throw Error('too_large');const s=f.name.toLowerCase().endsWith('.wav')?readWav(await f.arrayBuffer()):readCsv(await f.text(),rate);if(token!==fileToken)return;setSource(s,f.name);}
 catch(e){if(token!==fileToken)return;fileError=e.message;showError('file-error',fileError);}
};
$('channel').onchange=e=>{channel=e.target.value;schedule()};$('clear').onclick=()=>{stages=[];renderStages();schedule()};$('add').onclick=()=>{if(stages.length<MAX_STAGES){stages.push(defaultStage($('stage-select').value));renderStages();schedule()}};
for(const id of ['view','position','fft-size','window'])$(id).oninput=schedule;for(const id of ['freq-zoom','db-span'])$(id).onchange=()=>{if(result)renderResult(result)};
function setExport(enabled){for(const id of ['export-csv','export-wav','export-json'])$(id).disabled=!enabled;$('export-wav').disabled=!enabled||!Number.isInteger(source.fs)}
function schedule(){
 revision++;result=null;setExport(false);processError=null;showError('process-error',null);$('status').textContent=tr('Calcul en cours…','Processing…');clearTimeout(timer);const id=revision;
 timer=setTimeout(()=>{if(workerError){$('status').textContent=errorText('worker');return}const input=channelData(source,channel),n=input.length,fs=source.fs,length=$('view').value==='all'?n:Math.min(n,Math.max(16,Math.round(Number($('view').value)*fs))),start=Math.round((n-length)*Number($('position').value)/1000);
 $('position').disabled=length===n;worker.postMessage({id,input,fs,origin:source.origin,stages,start,length,fftSize:+$('fft-size').value,window:$('window').value});
 $('position-text').value=fmt(source.origin+start/fs,6)+' s';},85);
}
worker.onerror=()=>{workerError=true;processError='worker';showError('process-error',processError);$('status').textContent=errorText('worker');setExport(false)};
worker.onmessage=e=>{const r=e.data;if(r.id!==revision)return;if(r.error){result=null;processError=r.error;showError('process-error',processError);$('status').textContent=tr('Résultat indisponible','Result unavailable');$('stats').replaceChildren();for(const id of ['wave','spectrum']){const c=$(id);c.getContext('2d').clearRect(0,0,c.width,c.height)}$('fft-info').textContent='';return}result=r;renderResult(r);setExport(true)};
function renderResult(r){
 const names=[tr('Moyenne','Mean'),'RMS',tr('Crête absolue','Absolute peak'),tr('Pic spectral (hors DC)','Spectral peak (excl. DC)')],keys=['mean','rms','peak'],u=source.unit;
 $('stats').replaceChildren();for(let i=0;i<4;i++){const div=document.createElement('div');div.className='wb-stat';const span=document.createElement('span');span.textContent=names[i];const strong=document.createElement('strong'),small=document.createElement('small');const val=j=>i===3?(r.spectra[j].peakHz===null?'—':fmt(r.spectra[j].peakHz,6)+' Hz'):fmt(r.stats[j][keys[i]],5)+' '+u;strong.textContent=val(1);small.textContent=val(0);div.append(span,strong,small);$('stats').append(div)}
 const colors=['#84b1cc','#f9ba76'];const series=r.waves.map((data,i)=>({data,color:colors[i],width:i===0?1:1.55,alpha:i===0?.8:1}));plot($('wave'),series,{xlabel:'t (s)',ylabel:u});
 const curves=r.spectra.map((s,i)=>({data:Array.from(s.amplitude,(v,k)=>({x:k*s.df,y:20*Math.log10(Math.max(1e-12,v))})),color:colors[i],width:i===0?1:1.55,alpha:i===0?.8:1}));
 const fmax=source.fs/2*Number($('freq-zoom').value),span=Number($('db-span').value);let peakDb=-240;for(const c of curves)for(const p of c.data)if(p.x<=fmax)peakDb=Math.max(peakDb,p.y);const top=Math.ceil(peakDb/10)*10;plot($('spectrum'),curves,{xlim:[0,fmax],ylim:[top-span,top],xlabel:'f (Hz)',ylabel:'dB re 1 '+u});const a=r.spectra[0];$('fft-info').textContent='N = '+a.n+' · Δf = '+fmt(a.df,6)+' Hz · '+tr('Bloc','Block')+' '+fmt(source.origin+a.start/source.fs,6)+'–'+fmt(source.origin+(a.start+a.n)/source.fs,6)+' s · '+($('window').value==='hann'?'Hann':tr('Rectangulaire','Rectangular'));
 $('status').textContent=tr('Calcul terminé · ','Processing complete · ')+stages.filter(s=>!s.bypass).length+' '+tr('opération(s)','operation(s)');
}
function download(data,type,ext){const blob=new Blob([data],{type}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='signal-lab-result.'+ext;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000)}
$('export-csv').onclick=()=>{if(result)download(csvExport(channelData(source,channel),result.output,source.fs,source.origin),'text/csv;charset=utf-8','csv')};
$('export-wav').onclick=()=>{if(result)try{download(wavExport(result.output,source.fs),'audio/wav','wav')}catch(e){processError=e.message;showError('process-error',processError)}};
$('export-json').onclick=()=>{if(!result)return;download(JSON.stringify({version:'1.2.0',source:{name:sourceName||'synthetic calibration',format:source.format,fs:source.fs,channel,origin_s:source.origin,samples:result.output.length,unit:source.unit},chain:stages,statistics:{input:result.stats[0],output:result.stats[1]},fft:{n:result.spectra[0].n,df_hz:result.spectra[0].df,start_sample:result.spectra[0].start,window:$('window').value,input_peak_hz:result.spectra[0].peakHz,output_peak_hz:result.spectra[1].peakHz}},null,2),'application/json','json')};
for(const l of ['fr','en'])$(l).onclick=()=>{lang=l;localStorage.setItem('signal-language',l);updateLabels()};
let resizeFrame=0;new ResizeObserver(()=>{cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(()=>{if(result)renderResult(result)})}).observe($('wave'));
updateLabels();

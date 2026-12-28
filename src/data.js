export const STORAGE = {
  get(key, fallback) { try { return JSON.parse(localStorage.getItem('mineshield:'+key)) ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem('mineshield:'+key, JSON.stringify(value)); return true; } catch { return false; } }
};
export function rng(seed=42){let a=seed>>>0;return ()=>{a=(Math.imul(1664525,a)+1013904223)>>>0;return a/4294967296;};}
export const metrics = {
 methane:{label:'Methane',unit:'% vol',base:.42,limit:1}, co:{label:'Carbon monoxide',unit:'ppm',base:8,limit:35},
 oxygen:{label:'Oxygen',unit:'% vol',base:20.7,limit:19.5}, temperature:{label:'Temperature',unit:'°C',base:29.4,limit:39},
 vibration:{label:'Vibration',unit:'mm/s',base:1.3,limit:4}, water:{label:'Water level',unit:'cm',base:15,limit:45}
};
export const mines = {
 underground:{name:'Underground test gallery',desc:'Conceptual coal gallery · Dhanbad corridor',workers:24,nodes: [
 {id:'A',name:'Shaft A',x:70,y:100,exit:true},{id:'B',name:'Junction 1',x:180,y:100},{id:'C',name:'Working face',x:315,y:100},{id:'D',name:'Refuge',x:455,y:100,exit:true},
 {id:'E',name:'Ventilation',x:180,y:220},{id:'F',name:'Pump bay',x:315,y:220},{id:'G',name:'Shaft B',x:455,y:220,exit:true},{id:'H',name:'Loading bay',x:315,y:345},{id:'I',name:'Service drift',x:180,y:345},{id:'J',name:'Entry',x:70,y:345,exit:true}],edges:[['A','B',110],['B','C',135],['C','D',140],['B','E',120],['C','F',120],['E','F',135],['F','G',140],['F','H',125],['H','I',135],['I','E',125],['I','J',110]],start:'C',hazards:{gas:'D',water:'B',fire:'F',collapse:'D'}},
 open:{name:'Opencast bench test zone',desc:'Conceptual mineral bench · Singhbhum corridor',workers:18,nodes:[
 {id:'A',name:'Assembly A',x:70,y:100,exit:true},{id:'B',name:'North ramp',x:180,y:100},{id:'C',name:'Bench 2',x:315,y:100},{id:'D',name:'East ramp',x:455,y:100,exit:true},
 {id:'E',name:'Haul road',x:180,y:220},{id:'F',name:'Pit floor',x:315,y:220},{id:'G',name:'Assembly B',x:455,y:220,exit:true},{id:'H',name:'Drainage',x:315,y:345},{id:'I',name:'South ramp',x:180,y:345},{id:'J',name:'Gate',x:70,y:345,exit:true}],edges:[['A','B',110],['B','C',135],['C','D',140],['B','E',120],['C','F',120],['E','F',135],['F','G',140],['F','H',125],['H','I',135],['I','E',125],['I','J',110]],start:'C',hazards:{gas:'D',water:'B',fire:'F',collapse:'D'}}
};
export const scenarios = { normal:'Normal operations',gas:'Gas spike',water:'Water ingress',fire:'Thermal anomaly',collapse:'Ground movement' };
export function readings(tick=0, scenario='normal', mine='underground'){
 const r=rng(872+tick*49+(mine==='open'?74:0));const out={};
 for(const [k,m] of Object.entries(metrics)) out[k]=m.base+(r()-.5)*({methane:.16,co:4,oxygen:.25,temperature:2,vibration:.6,water:6}[k]);
 const spikes={gas:{methane:1.74,co:48,oxygen:19.1},water:{water:73},fire:{temperature:47,co:51},collapse:{vibration:7.2}};
 Object.assign(out,spikes[scenario]||{});return Object.fromEntries(Object.entries(out).map(([k,v])=>[k,Number(v.toFixed(2))]));
}
export function isAlert(k,v){return k==='oxygen'?v<metrics[k].limit:v>metrics[k].limit;}
export function sampleDataset(mine='underground', seed=73){
 const r=rng(seed), rows=[]; let trend=0;
 for(let i=0;i<240;i++){const periodic=Math.sin(i/12), pulse=Math.max(0,Math.sin((i-75)/27));trend+=.014+(r()-.5)*.16;
 rows.push({timestamp:new Date(Date.UTC(2026,0,1,0,i*15)).toISOString(),methane:+(.35+.07*periodic+.18*pulse+r()*.08).toFixed(3),co:+(7+2*periodic+5*pulse+r()*2).toFixed(2),oxygen:+(20.8-.2*pulse-r()*.14).toFixed(2),temperature:+(28+trend+1.3*periodic+2*pulse+(r()-.5)*.6+(mine==='open'?2:0)).toFixed(2),vibration:+(1.2+.35*pulse+r()*.25).toFixed(3),water:+(12+trend*2+5*pulse+r()*2).toFixed(2)});}
 return rows;
}
export function parseCSV(text){
 const rows=[];let row=[],cell='',quoted=false;for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}else if(c===','&&!quoted){row.push(cell);cell='';}else if(c==='\n'&&!quoted){row.push(cell.replace(/\r$/,''));if(row.some(x=>x.trim()))rows.push(row);row=[];cell='';}else cell+=c;}if(quoted)throw Error('Unclosed quoted field.');row.push(cell.replace(/\r$/,''));if(row.some(x=>x.trim()))rows.push(row);
 if(rows.length<41)throw Error('Provide a header and at least 40 readings.');if(rows.length>5001)throw Error('Maximum 5,000 readings.');const cols=rows.shift().map(x=>x.trim().replace(/^\uFEFF/,''));if(cols.some(x=>!x)||new Set(cols).size!==cols.length)throw Error('Column names must be unique and non-empty.');
 const time=cols.find(k=>['timestamp','date','time'].includes(k.toLowerCase()));if(!time)throw Error('Include a timestamp, date, or time column.');const numeric=cols.filter(k=>k!==time&&rows.every(r=>r.length===cols.length&&r[cols.indexOf(k)].trim()!==''&&Number.isFinite(Number(r[cols.indexOf(k)]))));
 if(!numeric.length)throw Error('No complete numeric columns found.');
 const data=rows.map(r=>{const t=Date.parse(r[cols.indexOf(time)]);if(!Number.isFinite(t))throw Error('Invalid timestamp. Use ISO dates.');return {timestamp:new Date(t).toISOString(),...Object.fromEntries(numeric.map(k=>[k,Number(r[cols.indexOf(k)])]))};}).sort((a,b)=>a.timestamp.localeCompare(b.timestamp));
 if(data.some((r,i)=>i&&r.timestamp===data[i-1].timestamp))throw Error('Timestamps must be unique.');
 return {data, numeric};
}
export function download(name,text,type='text/csv'){const url=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export function toCSV(rows){const keys=Object.keys(rows[0]||{});const quote=v=>'"'+String(v??'').replaceAll('"','""')+'"';return [keys.map(quote).join(','),...rows.map(r=>keys.map(k=>quote(r[k])).join(','))].join('\n');}

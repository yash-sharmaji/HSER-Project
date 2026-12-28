const encoder=new TextEncoder();
export async function hash(text){const h=await globalThis.crypto.subtle.digest('SHA-256',encoder.encode(text));return [...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,'0')).join('');}
export async function addEntry(ledger,type,detail){const entry={index:ledger.length+1,timestamp:new Date().toISOString(),type,detail,previous:ledger.at(-1)?.hash||'GENESIS'};return [...ledger,{...entry,hash:await hash(JSON.stringify(entry))}];}
export async function verifyLedger(ledger){for(let i=0;i<ledger.length;i++){const {hash:h,...entry}=ledger[i];if(entry.index!==i+1||entry.previous!==(i?ledger[i-1].hash:'GENESIS')||await hash(JSON.stringify(entry))!==h)return {valid:false,index:i+1};}return {valid:true,count:ledger.length};}

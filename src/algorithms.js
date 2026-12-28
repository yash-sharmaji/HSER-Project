import {rng} from './data.js';
export function safestRoute(mine, blocked=[], penalties={}){
 const ids=mine.nodes.map(n=>n.id), dist=Object.fromEntries(ids.map(id=>[id,Infinity])), prev={}, pending=new Set(ids.filter(id=>!blocked.includes(id)));if(!pending.has(mine.start))return null;dist[mine.start]=0;
 while(pending.size){const u=[...pending].sort((a,b)=>dist[a]-dist[b])[0];if(!Number.isFinite(dist[u]))break;pending.delete(u);if(mine.nodes.find(n=>n.id===u).exit){const path=[u];while(prev[path[0]])path.unshift(prev[path[0]]);return {path,cost:dist[u],distance:path.slice(1).reduce((s,v,i)=>s+mine.edges.find(([a,b])=>(a===v&&b===path[i])||(b===v&&a===path[i]))[2],0)};}
 for(const [a,b,d] of mine.edges){const v=a===u?b:b===u?a:null;if(!v||!pending.has(v))continue;const w=d*(1+(penalties[v]||0));if(dist[u]+w<dist[v]){dist[v]=dist[u]+w;prev[v]=u;}}}return null;
}
export function antRoute(mine,blocked=[],penalties={},seed=21){const rand=rng(seed),pher=new Map(),key=(a,b)=>[a,b].sort().join('-');let best=null;
 for(let iteration=0;iteration<40;iteration++){for(let ant=0;ant<20;ant++){let path=[mine.start],cost=0,distance=0;if(blocked.includes(mine.start))return null;
 for(let i=0;i<mine.nodes.length;i++){const u=path.at(-1);if(mine.nodes.find(n=>n.id===u).exit){if(!best||cost<best.cost)best={path:[...path],cost,distance};for(let j=1;j<path.length;j++){const k=key(path[j-1],path[j]);pher.set(k,(pher.get(k)||1)+200/Math.max(1,cost));}break;}
 const choices=mine.edges.flatMap(([a,b,d])=>{const v=a===u?b:b===u?a:null;return v&&!blocked.includes(v)&&!path.includes(v)?[{v,d,w:(pher.get(key(u,v))||1)/Math.pow(d*(1+(penalties[v]||0)),2)}]:[];});if(!choices.length)break;let r=rand()*choices.reduce((s,c)=>s+c.w,0);let ch=choices.at(-1);for(const c of choices){r-=c.w;if(r<=0){ch=c;break;}}path.push(ch.v);distance+=ch.d;cost+=ch.d*(1+(penalties[ch.v]||0));}}
 for(const [k,v] of pher)pher.set(k,Math.max(.1,v*.86));}return best;}
export function optimizePlacement(mine, count, radius, seed=11){
 const nodes=mine.nodes,targets=nodes.flatMap(n=>[{x:n.x,y:n.y},...mine.edges.filter(e=>e[0]===n.id).flatMap(([,b])=>{const v=nodes.find(n=>n.id===b);return [.25,.5,.75].map(p=>({x:n.x+(v.x-n.x)*p,y:n.y+(v.y-n.y)*p}));})]);
 count=Math.min(nodes.length,Math.max(1,+count));radius=+radius;const rand=rng(seed),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const measure=ids=>{const counts=targets.map(t=>ids.filter(id=>dist(nodes.find(n=>n.id===id),t)<=radius).length);let covered=counts.filter(x=>x>0).length, redundant=counts.filter(x=>x>1).length;return {ids:[...ids],coverage:covered/targets.length,redundancy:redundant/targets.length,score:covered+redundant*.2};};
 let greedy=[];while(greedy.length<count){const pick=nodes.filter(n=>!greedy.includes(n.id)).sort((a,b)=>measure([...greedy,b.id]).score-measure([...greedy,a.id]).score)[0];greedy.push(pick.id);}
 function sample(){let ids=nodes.map(n=>n.id);for(let i=ids.length-1;i>0;i--){let j=Math.floor(rand()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]];}return ids.slice(0,count);}
 let pop=Array.from({length:36},()=>measure(sample()));pop.push(measure(greedy));const progress=[];
 for(let gen=0;gen<60;gen++){pop.sort((a,b)=>b.score-a.score);progress.push(pop[0].coverage);const elite=pop.slice(0,8);const next=[...elite];while(next.length<36){const a=elite[Math.floor(rand()*elite.length)].ids,b=elite[Math.floor(rand()*elite.length)].ids;let c=[...new Set([...a.slice(0,Math.ceil(count/2)),...b,...sample()])].slice(0,count);if(rand()<.5&&count<nodes.length){const avail=nodes.filter(n=>!c.includes(n.id));c[Math.floor(rand()*c.length)]=avail[Math.floor(rand()*avail.length)].id;}next.push(measure(c));}pop=next;}
 pop.sort((a,b)=>b.score-a.score);return {optimized:pop[0],greedy:measure(greedy),baseline:measure(nodes.slice(0,count).map(n=>n.id)),progress,sampleCount:targets.length,cost:count*4500};
}

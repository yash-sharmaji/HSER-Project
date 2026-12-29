export function escapeHTML(value){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
export function plot(canvas, series, options={}){
 if(!canvas)return;const width=canvas.clientWidth||540,height=canvas.clientHeight||245;const dpr=Math.min(devicePixelRatio||1,2);canvas.width=width*dpr;canvas.height=height*dpr;const ctx=canvas.getContext('2d');ctx.scale(dpr,dpr);
 const pad={l:65,r:18,t:22,b:40},w=width-pad.l-pad.r,h=height-pad.t-pad.b;const all=series.flatMap(s=>s.values).filter(Number.isFinite);if(!all.length)return;let min=Math.min(...all),max=Math.max(...all);if(max===min){min-=.5;max+=.5;}const margin=(max-min)*.12;min-=margin;max+=margin;if(options.domain){[min,max]=options.domain;}const len=options.length||Math.max(...series.map(s=>s.values.length));const x=i=>pad.l+i*w/Math.max(1,len-1), y=v=>pad.t+(max-v)*h/(max-min);
 ctx.font='14px system-ui';ctx.textBaseline='middle';for(let i=0;i<5;i++){const v=max-i*(max-min)/4,yy=y(v);ctx.strokeStyle='#e4e8eb';ctx.beginPath();ctx.moveTo(pad.l,yy);ctx.lineTo(width-pad.r,yy);ctx.stroke();ctx.fillStyle='#526273';ctx.textAlign='right';ctx.fillText(v.toFixed(max-min<3?2:1),pad.l-8,yy);}
 // Fill the primary series only, keeping comparisons readable.
 const primary=series[0];
 if(primary.values.length>1){
  const gradient=ctx.createLinearGradient(0,pad.t,0,pad.t+h);
  gradient.addColorStop(0,primary.color+'42');gradient.addColorStop(1,primary.color+'05');
  ctx.beginPath();ctx.moveTo(x(0),pad.t+h);
  primary.values.forEach((v,i)=>ctx.lineTo(x(i),y(v)));
  ctx.lineTo(x(primary.values.length-1),pad.t+h);ctx.closePath();ctx.fillStyle=gradient;ctx.fill();
 }
 for(const s of series){ctx.strokeStyle=s.color;ctx.lineWidth=2;ctx.setLineDash(s.dash||[]);ctx.beginPath();s.values.forEach((v,i)=>{if(i===0)ctx.moveTo(x(i),y(v));else ctx.lineTo(x(i),y(v));});ctx.stroke();ctx.setLineDash([]);}
 ctx.fillStyle='#526273';ctx.textAlign='center';const labels=options.labels||[];for(let i=0;i<4;i++){const n=Math.round(i*(len-1)/3);let label=labels[n]?new Date(labels[n]).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'}):String(n+1);if(i===0)ctx.textAlign='left';else if(i===3)ctx.textAlign='right';else ctx.textAlign='center';ctx.fillText(label,x(n),height-13);}
 const hover=canvas._hoverIndex;
 if(Number.isInteger(hover)&&hover>=0&&hover<len){
  ctx.strokeStyle='#83949e';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x(hover),pad.t);ctx.lineTo(x(hover),pad.t+h);ctx.stroke();
  const items=series.filter(s=>Number.isFinite(s.values[hover]));
  const details=items.map((s,i)=>(s.label||('Series '+(series.indexOf(s)+1)))+': '+s.values[hover].toFixed(2));
  ctx.font='13px system-ui';const tw=Math.min(width-12,Math.max(100,...details.map(t=>ctx.measureText(t).width+20)));
  const tx=Math.max(6,Math.min(width-tw-6,x(hover)+10));ctx.fillStyle='#ffffff';ctx.strokeStyle='#bdcbd2';ctx.fillRect(tx,pad.t+5,tw,details.length*20+12);ctx.strokeRect(tx,pad.t+5,tw,details.length*20+12);ctx.textAlign='left';ctx.fillStyle='#18354c';details.forEach((t,i)=>ctx.fillText(t,tx+9,pad.t+20+i*20,tw-18));
 }
 canvas.onpointermove=ev=>{const b=canvas.getBoundingClientRect();canvas._hoverIndex=Math.max(0,Math.min(len-1,Math.round((ev.clientX-b.left-pad.l)/w*(len-1))));plot(canvas,series,options)};
 canvas.onpointerleave=()=>{canvas._hoverIndex=null;plot(canvas,series,options)};
}
// Distance-based interpolation keeps the moving marker on the actual drawn route.
export function routePosition(mine,route,fraction){
 const nodes=route?.path.map(id=>mine.nodes.find(n=>n.id===id))||[];
 if(!nodes.length||nodes.some(n=>!n))return null;
 const lengths=nodes.slice(1).map((n,i)=>Math.hypot(n.x-nodes[i].x,n.y-nodes[i].y));
 let distance=Math.max(0,Math.min(1,fraction))*lengths.reduce((a,b)=>a+b,0);
 for(let i=0;i<lengths.length;i++){if(distance<=lengths[i]&&lengths[i]>0){const t=distance/lengths[i];return {x:nodes[i].x+(nodes[i+1].x-nodes[i].x)*t,y:nodes[i].y+(nodes[i+1].y-nodes[i].y)*t};}distance-=lengths[i];}
 return {x:nodes.at(-1).x,y:nodes.at(-1).y};
}
export function drawMine(canvas,mine,{route=null,blocked=[],selected=[],radius=0,start=mine.start,elapsed=null}={}){
 if(!canvas)return;const width=canvas.clientWidth||570,height=canvas.clientHeight||360,dpr=Math.min(devicePixelRatio||1,2);canvas.width=width*dpr;canvas.height=height*dpr;const c=canvas.getContext('2d');c.scale(dpr,dpr);c.fillStyle='#f4f7f8';c.fillRect(0,0,width,height);
 const scale=Math.min((width-24)/530,(height-20)/400),ox=(width-530*scale)/2,oy=(height-400*scale)/2;c.translate(ox,oy);c.scale(scale,scale);
 c.strokeStyle='#e5eaeb';c.lineWidth=.6;for(let x=10;x<530;x+=25){c.beginPath();c.moveTo(x,0);c.lineTo(x,400);c.stroke();}for(let y=0;y<400;y+=25){c.beginPath();c.moveTo(0,y);c.lineTo(530,y);c.stroke();}
 const find=id=>mine.nodes.find(n=>n.id===id);
 const animated=elapsed!==null;
 const visible=selected.filter((id,i)=>!animated||elapsed>=i*180);
 for(const [i,id] of visible.entries()){const n=find(id);const growth=animated?Math.min(1,Math.max(0,(elapsed-i*180)/850)):1;const rr=radius*(1-Math.pow(1-growth,3));c.fillStyle='rgba(49,118,82,.13)';c.strokeStyle='rgba(49,118,82,.45)';c.lineWidth=1;c.beginPath();c.arc(n.x,n.y,rr,0,Math.PI*2);c.fill();c.stroke();if(animated&&growth===1){const pulse=(elapsed/1800+i*.19)%1;c.strokeStyle="rgba(49,118,82,"+(.35*(1-pulse))+")";c.beginPath();c.arc(n.x,n.y,Math.max(10,radius*pulse),0,Math.PI*2);c.stroke();}}
 for(const [a,b] of mine.edges){const p=find(a),q=find(b);c.lineCap='round';c.strokeStyle=blocked.includes(a)||blocked.includes(b)?'#e6b3ad':'#ccd5d9';c.lineWidth=15;c.beginPath();c.moveTo(p.x,p.y);c.lineTo(q.x,q.y);c.stroke();c.strokeStyle=blocked.includes(a)||blocked.includes(b)?'#ae3d32':'#8f9ea7';c.lineWidth=2;c.setLineDash([5,7]);c.stroke();c.setLineDash([]);}
 if(route){c.strokeStyle='#27835b';c.lineWidth=5;c.beginPath();route.path.forEach((id,i)=>{const n=find(id);i?c.lineTo(n.x,n.y):c.moveTo(n.x,n.y)});c.stroke();}
 for(const n of mine.nodes){const hazard=blocked.includes(n.id),isSelected=visible.includes(n.id);if(animated&&hazard){c.fillStyle="rgba(185,64,53,"+(.13+.08*Math.sin(elapsed/240))+")";c.beginPath();c.arc(n.x,n.y,19+4*Math.sin(elapsed/240),0,Math.PI*2);c.fill();}c.fillStyle=hazard?'#b94035':n.exit?'#24664c':n.id===start?'#173c5c':isSelected?'#348460':'#fff';c.strokeStyle=hazard?'#b94035':n.exit?'#24664c':'#768a98';c.lineWidth=1.5;c.beginPath();c.arc(n.x,n.y,10,0,Math.PI*2);c.fill();c.stroke();c.fillStyle=hazard||n.exit||n.id===start||isSelected?'white':'#263b4b';c.font='bold 13px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText(hazard?'!':n.exit?'E':isSelected?'S':n.id===start?'W':n.id,n.x,n.y);c.font='15px system-ui';c.fillStyle='#314658';c.fillText(n.name,n.x,n.y+23);}
 if(animated&&route){
  const f=(elapsed%5200)/5200;const pos=routePosition(mine,route,Math.min(1,f*1.18));
  if(pos){c.fillStyle='#fff';c.beginPath();c.arc(pos.x,pos.y,8,0,Math.PI*2);c.fill();c.strokeStyle='#176740';c.lineWidth=3;c.stroke();c.fillStyle='#176740';c.beginPath();c.arc(pos.x,pos.y,3,0,Math.PI*2);c.fill();}
 }
 c.textAlign='left';c.font='14px system-ui';c.fillStyle='#617181';c.fillText('Conceptual layout / not to scale',12,385);
}

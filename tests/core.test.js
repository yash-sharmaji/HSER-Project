import test from 'node:test';
import assert from 'node:assert/strict';
import {mines,readings,isAlert,sampleDataset,parseCSV,toCSV} from '../src/data.js';
import {safestRoute,antRoute,optimizePlacement} from '../src/algorithms.js';
import {evaluateModels,defaultModels} from '../src/ml.js';
import {addEntry,verifyLedger} from '../src/ledger.js';
test('normal and hazard scenarios differ consistently',()=>{assert.equal(isAlert('methane',readings(1).methane),false);assert.equal(isAlert('methane',readings(1,'gas').methane),true)});
test('routes avoid blocked exits and disconnected origin',()=>{const m=mines.underground;assert.equal(safestRoute(m).path.at(-1),'D');const r=safestRoute(m,['D']);assert.ok(!r.path.includes('D'));assert.equal(safestRoute(m,['C']),null);assert.ok(!antRoute(m,['D']).path.includes('D'))});
test('placement is reproducible and includes greedy baseline',()=>{const a=optimizePlacement(mines.open,4,100),b=optimizePlacement(mines.open,4,100);assert.deepEqual(a,b);assert.equal(a.optimized.ids.length,4);assert.ok(a.optimized.score>=a.greedy.score);assert.ok(a.optimized.coverage<=1)});
test('CSV roundtrip, rejects short and duplicate timestamp data',()=>{const d=sampleDataset();const p=parseCSV(toCSV(d));assert.deepEqual(p.data,d);assert.throws(()=>parseCSV('timestamp,a\n2026-01-01,1'));assert.throws(()=>parseCSV(toCSV([...d,d[0]])))});
test('evaluation scores are computed on chronological holdout',()=>{const d=sampleDataset(),r=evaluateModels(d,'temperature',defaultModels,75);assert.equal(r.split,180);assert.equal(r.actual.length,60);assert.equal(r.labels[0],d[180].timestamp);for(const x of r.results){assert.equal(x.forecast.length,60);const rmse=Math.sqrt(x.forecast.reduce((s,v,i)=>s+(v-r.actual[i])**2,0)/60);assert.ok(Math.abs(rmse-x.rmse)<1e-9)}assert.ok(r.results.every((x,i)=>i===0||x.rmse>=r.results[i-1].rmse))});
test('ledger verification detects changed event',async()=>{let a=await addEntry([],'Test','One');a=await addEntry(a,'Test','Two');assert.equal((await verifyLedger(a)).valid,true);a[0].detail='changed';assert.equal((await verifyLedger(a)).valid,false)});
import {summaries,notices,citizenPages} from '../src/citizen.js';
test('citizen summaries are derived from synthetic notices',()=>{assert.equal(summaries().reduce((n,r)=>n+r.illustrative_notices,0),notices.length);assert.equal(summaries().length,5)});
test('all public routes render meaningful content',()=>{for(const fn of Object.values(citizenPages)){const html=fn();assert.match(html,/<h1>/);assert.ok(html.length>500);}});
import {roleFor,published} from '../api/portal.js';
import {similar} from '../src/similarity.js';
import {sensorNotice} from '../src/citizen.js';
test('only exact owner gets moderator',()=>{
 assert.equal(roleFor({email:'ysharma8502@gmail.com'}),'Moderator');
 assert.equal(roleFor({email:'other',admin:true}),'Admin');
 assert.equal(roleFor({email:'other',role:'Moderator'}),'Citizen');
});
test('projection excludes private data and unapproved text',()=>{
 const r={region:'east',category:'Other',status:'Pending',summary:'Private',members:{email:'person'},details:'sensitive'};
 assert.deepEqual(published(r),{region:'east',category:'Other',status:'Pending',summary:''});
 assert.equal(published({...r,status:'Verified'}).summary,'Private')
});
test('similarity handles punctuation and small edits',()=>{
 assert.ok(similar('Smoke rising near the old pump','Smoke rising near the old pumps!'));
 assert.ok(!similar('Smoke near ramp','Water in pit'));
});
test('alert appears once and clears',()=>{
 const before=notices.length;
 for(let i=0;i<2;i++)sensorNotice('east',[['water',72,'cm']]);
 assert.equal(notices.length,before+1);sensorNotice('east',[]);assert.equal(notices.length,before)
});
import {routePosition} from '../src/visuals.js';
import {canResearch} from '../src/accounts.js';
test('route pointer interpolates along route segments without crossing blocked nodes',()=>{
 const m=mines.underground,r=safestRoute(m,['D']);
 const a=m.nodes.find(n=>n.id===r.path[0]),b=m.nodes.find(n=>n.id===r.path.at(-1));
 assert.deepEqual(routePosition(m,r,0),{x:a.x,y:a.y});
 assert.deepEqual(routePosition(m,r,1),{x:b.x,y:b.y});
 assert.equal(routePosition(m,null,.5),null);
 for(let k=0;k<=20;k++){const point=routePosition(m,r,k/20);assert.ok(r.path.slice(1).some((id,i)=>{let a=m.nodes.find(n=>n.id===r.path[i]),b=m.nodes.find(n=>n.id===id);return Math.abs(Math.hypot(point.x-a.x,point.y-a.y)+Math.hypot(point.x-b.x,point.y-b.y)-Math.hypot(a.x-b.x,a.y-b.y))<1e-6}));}
});
test('public homepage has just one contact section and no redundant cards',()=>{const html=citizenPages.home();assert.equal((html.match(/id="contacts"/g)||[]).length,1);assert.ok(!html.includes('Community participation')&&!html.includes('Research at MineShield'));assert.equal(canResearch(),false)});
import {googleIdentity,challenge,randomToken,secureEqual} from '../server/google.js';
import {sessionCookie} from '../server/auth.js';
test('Google identity requires verified authoritative email and matching nonce',()=>{
 const n=randomToken(),valid={sub:'12345',email:'ysharma8502@gmail.com',email_verified:true,nonce:n};
 assert.deepEqual(googleIdentity(valid,n),{email:valid.email,sub:valid.sub});
 assert.equal(googleIdentity({...valid,email_verified:false},n),null);
 assert.equal(googleIdentity(valid,'wrong'),null);
 assert.equal(googleIdentity({...valid,email:'someone@nitjsr.ac.in'},n),null);
 assert.equal(googleIdentity({...valid,email:'someone@nitjsr.ac.in',hd:'nitjsr.ac.in'},n)?.email,'someone@nitjsr.ac.in');
 assert.equal(googleIdentity({...valid,email:'someone@nitjsr.ac.in',hd:'another.org'},n),null);
 assert.equal(challenge(n).length,43);assert.ok(secureEqual(n,n));assert.ok(!secureEqual(n,''));
 assert.match(sessionCookie('token',28800),/Secure; HttpOnly; Path=\/; SameSite=Strict/);
});
import {linkGoogleUser} from '../server/google.js';
test('Google account linking does not reset existing admin or account ID',async()=>{
 const record={_id:'existing-id',email:'admin@gmail.com',admin:true,subscribed:true};
 const users={findOne:async()=>null,findOneAndUpdate:async(filter,update,opts)=>{
  assert.equal(filter.email,record.email);assert.equal(update.$setOnInsert.admin,false);
  assert.equal(update.$set.googleSub,'google-123');assert.equal(opts.upsert,true);
  assert.deepEqual(Object.keys(update.$set),['googleSub']);
  return {...record,...update.$set};
 }};
 const result=await linkGoogleUser(users,{email:record.email,sub:'google-123'});
 assert.equal(result._id,record._id);assert.equal(result.admin,true);assert.equal(result.subscribed,true);
 await assert.rejects(()=>linkGoogleUser({...users,findOne:async()=>({...record,email:'other@gmail.com'})},{email:record.email,sub:'google-123'}));
});

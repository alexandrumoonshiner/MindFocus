import test from 'node:test';
import assert from 'node:assert/strict';
import {MIN,emptyBundle,canonical,mergeBundles,projectPlan,projectSessions,timeline,currentState,totals,historyFor,suggestContext,DEFAULT_SETTINGS,exportMarkdown,localDateKey,validateBundle} from '../core.mjs';
import {encrypt,decrypt,decodeBundle} from '../crypto.mjs';
import {synchronize} from '../sync.mjs';
const m=MIN,T=new Date(2026,11,22,9).getTime();
let seq=0;
function event(kind,time,fields={},dev='PC',id){
 return {schemaVersion:1,eventId:id||'event-'+(++seq),deviceId:dev,sequence:++seq,timestamp:time,createdAt:time,kind,...fields};
}
const ach=(id,context='Professional',t=T-60*m)=>event('AchievementCreated',t,{entityId:id,patch:{description:id,context,progress:0}});
const session=(type,start,min,fields={},dev='PC')=>event('SessionStarted',start,{sessionId:'session-'+(++seq),type,plannedMinutes:min,labelSnapshot:type,...(['Start','Focus'].includes(type)?{achievementId:'A',context:'Professional'}:type==='Switch'?{recurrenceId:'R',context:'Professional'}:type==='Break'?{breakText:'News',exerciseId:'walk',estimateMinutes:null}:{}),...fields},dev);
const bundle=(...events)=>({...emptyBundle(),events});
test('Plan categories, manual progress, Closed dates, reopening and non-conflicting fields',()=>{
 const a=ach('A'),p=ach('P','Personal'),u=event('AchievementUpdated',T,{entityId:'A',patch:{progress:100}}),v=event('AchievementUpdated',T+1,{entityId:'A',patch:{description:'Updated'}}),r=event('AchievementUpdated',T+2,{entityId:'A',patch:{progress:75}});
 let projected=projectPlan([a,p,u,v]);let x=projected.achievements.find(e=>e.id==='A');assert.equal(x.progress,100);assert.equal(x.completedAt,T);assert.equal(x.updatedAt,T+1);assert.equal(x.description,'Updated');assert.equal(projected.achievements.length,2);
 x=projectPlan([a,p,u,v,r]).achievements.find(e=>e.id==='A');assert.equal(x.progress,75);assert.equal(x.completedAt,null);
});
test('Day Boxing weekday/weekend and night',()=>{
 assert.equal(suggestContext(new Date(2026,11,22,10).getTime()),'Professional');
 assert.equal(suggestContext(new Date(2026,11,22,17,30).getTime()),'Transition');
 assert.equal(suggestContext(new Date(2026,11,22,18).getTime()),'Personal');
 assert.equal(suggestContext(new Date(2026,11,27,10).getTime()),'Personal');
 assert.equal(suggestContext(new Date(2026,11,22,23).getTime()),'Free');
});
test('Expiry while closed creates only five minutes of neutral time; no automatic continuation',()=>{
 const f=session('Focus',T,30);
 assert.equal(currentState([f],T+29*m).type,'Active');assert.equal(currentState([f],T+32*m).type,'Neutral');assert.equal(currentState([f],T+35*m).type,'Unaccounted');
 const x=timeline([f],T,T+42*m,T+42*m).rows;
 assert.deepEqual(x.map(s=>[s.category,(s.end-s.start)/m]),[['Productive',30],['Neutral',5],['Unaccounted',7]]);
});
test('Early manual end creates no cool-off',()=>{
 const f=session('Focus',T,30),end=event('SessionEnded',T+12*m,{sessionId:f.sessionId,reason:'manual'});
 const x=timeline([f,end],T,T+25*m,T+25*m).rows;
 assert.deepEqual(x.map(s=>[s.category,(s.end-s.start)/m]),[['Productive',12],['Unaccounted',13]]);
});
test('A later device initiation truncates older sequence and cool-off is recalculated',()=>{
 const f=session('Focus',T,60),b=session('Break',T+35*m,5,{breakText:'News'},'iPhone'),r=session('Start',T+42*m,5);
 const merged=mergeBundles(bundle(f,r),bundle(b,f));assert.equal(merged.events.length,3);
 const rows=timeline(merged.events,T,T+50*m,T+50*m).rows;
 assert.deepEqual(rows.map(s=>[s.category,(s.end-s.start)/m]),[['Productive',35],['Conscious',5],['Neutral',2],['Productive',5],['Neutral',3]]);
 assert.equal(projectSessions(merged.events,T+50*m).sessions[0].status,'Interrupted');
});
test('Break retroactive estimate never overwrites ATL, neutral or earlier estimates',()=>{
 const f=session('Focus',T,15),b=session('Break',T+30*m,5,{estimateMinutes:30}),b2=session('Break',T+45*m,5,{estimateMinutes:25});
 const p=timeline([f,b,b2],T,T+55*m,T+55*m);
 assert.equal(p.eligible.get(b.sessionId),10*m);assert.equal(p.eligible.get(b2.sessionId),5*m);
 const total=totals(p.rows);assert.equal(Object.values(total).reduce((a,b)=>a+b),55*m);assert.equal(total.Unintended,15*m);assert.equal(total.Neutral,15*m);assert.equal(total.Productive,15*m);
});
test('Identical timestamps and conflicting ID variants are deterministic and auditable',()=>{
 const f=session('Focus',T,30,{},'A-PC'),b=session('Break',T,5,{},'B-phone');
 const x=projectSessions([b,f],T+40*m);assert.equal(x.sessions[0].sessionId,f.sessionId);assert.equal(x.ignored.length,1);
 const variant={...f,labelSnapshot:'alternate',createdAt:f.createdAt+1};
 const l=mergeBundles(bundle(f),bundle(variant,b)),r=mergeBundles(bundle(variant,b),bundle(f));
 assert.equal(canonical(l),canonical(r));assert.equal(l.conflicts.length,1);assert.equal(l.events.find(e=>e.eventId===f.eventId).labelSnapshot,f.labelSnapshot);
});
test('Reset/Shutdown truncate active interval but do not claim duration',()=>{
 const f=session('Focus',T,30),r=event('Reset',T+8*m,{untilNow:'Slow',fromNow:'Next'}),sd=event('Shutdown',T+10*m,{narrative:'Done'});
 const p=timeline([f,r,sd],T,T+20*m,T+20*m);
 assert.equal(p.points.length,2);assert.equal(p.sessions[0].end,T+8*m);assert.equal(p.rows[1].category,'Unaccounted');
});
test('Rest reflection remains linked, no change to duration or cool-off',()=>{
 const r=session('Rest',T,15),n=event('RestRecorded',T+28*m,{sessionId:r.sessionId,narrative:'Walked'});
 const p=projectSessions([r,n],T+30*m);assert.equal(p.sessions[0].narrative,'Walked');assert.equal(p.sessions[0].end,T+15*m);assert.equal(p.cool[0].end,T+20*m);
});
test('History excludes unrecorded overnight gaps and exports all categories and reflections',()=>{
 const day=localDateKey(T),tomorrow=localDateKey(T+24*60*m),r=session('Rest',T,15),re=event('RestRecorded',T+20*m,{sessionId:r.sessionId,narrative:'Read a book'}),reset=event('Reset',T+30*m,{untilNow:'Before',fromNow:'After'});
 const h=historyFor([r,re,reset],day,tomorrow,T+14*60*m,false);assert.equal(Object.values(h.totals).reduce((a,b)=>a+b),16*60*m);
 const md=exportMarkdown([r,re,reset],day,tomorrow,T+14*60*m);assert.match(md,/Read a book/);assert.match(md,/Until now: Before/);assert.match(md,/Cool-off/);
});
test('Bundle validation rejects invalid data before projection or upload',()=>{
 assert.throws(()=>validateBundle({schemaVersion:2,events:[],conflicts:[]}));
 assert.throws(()=>validateBundle(bundle({...session('Rest',T,15),plannedMinutes:99})));
});
test('Authenticated encryption, unique IV/salt, wrong password and tamper rejection',async()=>{
 const b=bundle(ach('A')),p='long-test-passphrase';
 const a=await encrypt(b,p),c=await encrypt(b,p);
 assert.notEqual(a.iv,c.iv);assert.notEqual(a.salt,c.salt);assert.ok(!JSON.stringify(a).includes('AchievementCreated'));
 assert.deepEqual(await decodeBundle(a,p),b);
 await assert.rejects(decodeBundle(a,'wrong phrase'));
 const bad={...a,ciphertext:a.ciphertext.replace(/^./,a.ciphertext[0]==='A'?'B':'A')};await assert.rejects(decodeBundle(bad,p));
});
test('Manual Sync merges concurrent remote writes via SHA conflict retry; encrypted only',async()=>{
 const p='test-sync-passphrase',f=session('Focus',T,60),b=session('Break',T+35*m,5,{},'iPhone'),r=session('Rest',T+50*m,15);
 let remote={sha:'v1',envelope:await encrypt(bundle(b),p)},attempts=0;
 const client={verify:async()=>{},get:async()=>remote,put:async(envelope,sha)=>{
  assert.equal(sha,remote.sha);assert.equal(envelope.format,'mindfocus-encrypted');assert(!JSON.stringify(envelope).includes('Focus'));
  if(++attempts===1){remote={sha:'v2',envelope:await encrypt(bundle(b,r),p)};return {conflict:true};}
  remote={sha:'v3',envelope};return{ok:true,sha:'v3'};
 }};
 const result=await synchronize({client,secret:p,readLocal:async()=>bundle(f)});
 assert.equal(attempts,2);assert.equal(result.bundle.events.length,3);assert.equal((await decodeBundle(remote.envelope,p)).events.length,3);
 const again=await synchronize({client,secret:p,readLocal:async()=>result.bundle});assert.equal(again.uploaded,false);assert.equal(attempts,2);
});
test('New remote requires approval; wrong secret cannot overwrite',async()=>{
 let puts=0;const b=bundle(ach('A')),client={verify:async()=>{},get:async()=>null,put:async()=>{puts++;return{ok:true,sha:'1'};}};
 await assert.rejects(synchronize({client,secret:'phrase secret',readLocal:async()=>b,confirmCreate:async()=>false}));assert.equal(puts,0);
 const result=await synchronize({client,secret:'phrase secret',readLocal:async()=>b,confirmCreate:async()=>true});assert.equal(puts,1);assert.equal(result.bundle.events.length,1);
 client.get=async()=>({sha:'1',envelope:await encrypt(b,'another password')});
 await assert.rejects(synchronize({client,secret:'phrase secret',readLocal:async()=>b}));assert.equal(puts,1);
});
test('Cross-midnight sessions split for daily display without changing effective duration',()=>{
 const t=new Date(2026,11,22,23,50).getTime(),f=session('Focus',t,30);
 const from=localDateKey(t),to=localDateKey(t+48*60*m),h=historyFor([f],from,to,t+40*m,true);
 const chunks=h.rows.filter(x=>x.type==='Focus');
 assert.equal(chunks.length,2);assert.equal(chunks.reduce((sum,c)=>sum+c.end-c.start,0),30*m);
 assert.equal(chunks[0].effectiveMs,30*m);assert.equal(chunks[1].effectiveMs,30*m);
});
test('GitHub API client enforces private repo, uses SHA, reads encrypted base64, and refuses public repository',async()=>{
 const {createGithubClient}=await import('../sync.mjs');
 const b=bundle(ach('A')),enc=await encrypt(b,'passphrase client');
 const connection={owner:'owner',repo:'private-data',branch:'main',path:'folder/data.enc.json'},requests=[];
 const client=createGithubClient(connection,'test-only-token',async(url,opts)=>{
  requests.push({url,opts});
  if(url.endsWith('/owner/private-data'))return new Response(JSON.stringify({private:true}),{status:200});
  if(opts.method==='PUT'){const body=JSON.parse(opts.body);assert.equal(body.sha,'sha1');assert.equal(body.branch,'main');assert.equal(JSON.parse(Buffer.from(body.content,'base64').toString('utf8')).format,'mindfocus-encrypted');return new Response(JSON.stringify({content:{sha:'sha2'}}),{status:200});}
  return new Response(JSON.stringify({type:'file',sha:'sha1',encoding:'base64',content:Buffer.from(JSON.stringify(enc)).toString('base64')}),{status:200});
 });
 await client.verify();const r=await client.get();assert.equal(r.sha,'sha1');assert.deepEqual(await decodeBundle(r.envelope,'passphrase client'),b);
 const result=await client.put(enc,r.sha);assert.equal(result.sha,'sha2');
 assert(requests.every(x=>x.opts.headers.Authorization==='Bearer test-only-token'));
 assert(requests[1].url.includes('/contents/folder/data.enc.json?ref=main'));
 const pub=createGithubClient(connection,'test-only-token',async()=>new Response(JSON.stringify({private:false}),{status:200}));
 await assert.rejects(pub.verify(),/private/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {MIN,emptyBundle,canonical,mergeBundles,projectPlan,projectSessions,timeline,currentState,totals,historyFor,suggestContext,DEFAULT_SETTINGS,exportMarkdown,localDateKey,validateBundle,migrateBundle,VERSION,reflectionTarget,reflectionsForRow,projectReflections,pendingChecks,residentTimer,createExpiryMonitor} from '../core.mjs';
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
 assert.throws(()=>validateBundle({schemaVersion:99,events:[],conflicts:[]}));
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

const newEvent=(kind,time,fields={},dev='PC')=>({...event(kind,time,fields,dev),schemaVersion:VERSION});
const modernSession=(type,t,min,fields={},dev='PC')=>({...session(type,t,min,fields,dev),schemaVersion:VERSION});
test('v1 to v2 migration preserves every legacy event and rejects future schemas',()=>{
 const f=session('Focus',T,30),r=session('Rest',T+40*m,15),n=event('RestRecorded',T+56*m,{sessionId:r.sessionId,narrative:'Legacy reflection'});
 const old={schemaVersion:1,events:[f,r,n],conflicts:[]};const fresh=migrateBundle(old);
 assert.equal(fresh.schemaVersion,VERSION);assert.deepEqual(fresh.events,old.events);assert.deepEqual(migrateBundle(fresh),fresh);
 assert.equal(mergeBundles(old,fresh).events.length,3);assert.equal(pendingChecks(projectSessions(fresh.events,T+60*m)).length,0);
 assert.throws(()=>migrateBundle({schemaVersion:5,events:[],conflicts:[]}));
 assert.throws(()=>validateBundle({schemaVersion:1,events:[modernSession('Between',T,210)],conflicts:[]}));
 const h=historyFor(fresh.events,localDateKey(T),localDateKey(T+24*60*m),T+60*m);
 assert.equal(h.reflections[0].text,'Legacy reflection');
});
test('Between is ATL Conscious for 210 minutes, custom title, natural and early end',()=>{
 const b=modernSession('Between',T,210,{labelSnapshot:'Sala end to end'});
 assert.equal(currentState([b],T+60*m).session.category,'Conscious');
 const end=newEvent('SessionEnded',T+180*m,{sessionId:b.sessionId,reason:'manual'});
 assert.deepEqual(timeline([b],T,T+220*m,T+220*m).rows.map(r=>[r.type,(r.end-r.start)/m]),[['Between',210],['Cool-off',5],['Unaccounted',5]]);
 assert.deepEqual(timeline([b,end],T,T+220*m,T+220*m).rows.map(r=>[r.type,(r.end-r.start)/m]),[['Between',180],['Unaccounted',40]]);
 assert.equal(mergeBundles(bundle(b)).events[0].labelSnapshot,'Sala end to end');
});
test('Resident countdown and elapsed remain based on absolute timestamps',()=>{
 const f=modernSession('Focus',T,30);
 assert.deepEqual(residentTimer(currentState([f],T+12*m),T+12*m),{label:'FOCUS',category:'Productive',ms:18*m,countdown:true});
 assert.equal(residentTimer(currentState([f],T+32*m),T+32*m).ms,3*m);
 const x=residentTimer(currentState([f],T+75*m),T+75*m);
 assert.equal(x.label,'UNACCOUNTED');assert.equal(x.ms,40*m);assert.equal(x.countdown,false);
 const reset=newEvent('Reset',T+32*m,{untilNow:'a',fromNow:'b'});
 assert.equal(residentTimer(currentState([f,reset],T+36*m),T+36*m).ms,4*m);
});
test('Session Check and deferral are metadata only; most recent edit wins, first at equal instant',()=>{
 const f=modernSession('Focus',T,30),at=T+60*m,p=projectSessions([f],at);
 assert.equal(pendingChecks(p).length,1);assert.equal(pendingChecks(p)[0].checkStatus,'Unverified');
 const later=newEvent('SessionCheckDeferred',T+36*m,{sessionId:f.sessionId});
 assert.equal(pendingChecks(projectSessions([f,later],at)).length,0);
 const checked=newEvent('SessionChecked',T+40*m,{sessionId:f.sessionId,checkStatus:'On Track'},'A-PC');
 const duplicate=newEvent('SessionChecked',T+40*m,{sessionId:f.sessionId,checkStatus:'Off Track'},'B-phone');
 const revised=newEvent('SessionChecked',T+45*m,{sessionId:f.sessionId,checkStatus:'Partially On Track'},'B-phone');
 assert.equal(projectSessions([f,checked,duplicate],at).sessions[0].checkStatus,'On Track');
 assert.equal(projectSessions([f,checked,duplicate,revised],at).sessions[0].checkStatus,'Partially On Track');
 assert.equal(projectSessions([f,checked,duplicate,revised],at).sessions[0].end,T+30*m);
 assert.deepEqual(totals(timeline([f,later,checked,duplicate,revised],T,at,at).rows),totals(timeline([f],T,at,at).rows));
});
test('Gap reflections keep immutable original anchors after sync splits, exports once, independent notes survive',()=>{
 const f=modernSession('Focus',T,30),at=T+60*m;
 const row=timeline([f],T,at,at).rows.at(-1),target=reflectionTarget(row);
 const ref=newEvent('BlockReflected',at,{reflectionId:'gap-note',target,text:'Original note'});
 const b=modernSession('Between',T+40*m,10,{labelSnapshot:'Travel'},'phone');
 const second=newEvent('BlockReflected',at+1,{reflectionId:'independent',target,text:'Independent note'},'phone');
 const edit=newEvent('BlockReflected',at+2,{reflectionId:'gap-note',target:{...target,start:T+42*m},text:'Revised note'},'phone');
 const end=at+3*m,day=localDateKey(T),to=localDateKey(T+24*60*m);
 const merged=mergeBundles(bundle(f,ref),bundle(b,second,edit));
 const h=historyFor(merged.events,day,to,end,true),refs=h.reflections;
 assert.equal(refs.length,2);assert.deepEqual(refs.find(x=>x.reflectionId==='gap-note').target,target);
 assert(h.rows.filter(r=>reflectionsForRow(refs,r).some(x=>x.reflectionId==='gap-note')).length>=3);
 assert.deepEqual(totals(h.rows),historyFor([f,b],day,to,end,true).totals);
 const md=exportMarkdown(merged.events,day,to,end,true);assert.equal(md.split('Revised note').length,2);assert.equal(md.split('Independent note').length,2);
});
test('Cool-off reflection is independent from active session, orphan preserved after remote truncation',()=>{
 const f=modernSession('Focus',T,30),at=T+60*m;
 const cool=timeline([f],T,at,at).rows[1],ref=newEvent('BlockReflected',at,{reflectionId:'cool-note',target:reflectionTarget(cool),text:'Quiet'});
 const early=newEvent('SessionEnded',T+25*m,{sessionId:f.sessionId,reason:'manual'},'phone');
 const h=historyFor([f,ref,early],localDateKey(T),localDateKey(T+24*60*m),at,true);
 assert.equal(h.orphanReflections.length,1);assert.equal(h.orphanReflections[0].text,'Quiet');
 assert.match(exportMarkdown([f,ref,early],localDateKey(T),localDateKey(T+24*60*m),at,true),/Quiet/);
});
test('Legacy Rest reflection can be edited without duplicating text or changing interval',()=>{
 const r=session('Rest',T,15),legacy=event('RestRecorded',T+21*m,{sessionId:r.sessionId,narrative:'Old rest text'});
 const sessions=projectSessions([r,legacy],T+25*m).sessions;
 const ref=projectReflections([r,legacy],sessions,T+25*m)[0];
 const edit=newEvent('BlockReflected',T+26*m,{reflectionId:ref.reflectionId,target:ref.target,text:'New rest text'});
 const md=exportMarkdown([r,legacy,edit],localDateKey(T),localDateKey(T+24*60*m),T+30*m);
 assert.match(md,/New rest text/);assert(!md.includes('Old rest text'));
});
test('Foreground expiration monitor emits once for each of the seven timers and ignores suspension/manual end',()=>{
 for(const type of ['Intention','Start','Focus','Switch','Between','Break','Rest']){
  const duration={Intention:15,Start:5,Break:5,Rest:15}[type]||30,f=modernSession(type,T,duration),end=T+duration*m,monitor=createExpiryMonitor();
  assert.equal(monitor(currentState([f],end-500),end-500),false);assert.equal(monitor(currentState([f],end+100),end+100),true);assert.equal(monitor(currentState([f],end+101),end+101),false);
  const hidden=createExpiryMonitor();hidden(currentState([f],end-500),end-500);hidden(currentState([f],end-200),end-200,false);assert.equal(hidden(currentState([f],end+100),end+100),false);
  const manual=newEvent('SessionEnded',end-100,{sessionId:f.sessionId,reason:'manual'}),m2=createExpiryMonitor();m2(currentState([f],end-500),end-500);assert.equal(m2(currentState([f,manual],end+100),end+100),false);
 }
});
test('Remote schema 1 migrates to schema 2 with no duplicate events, then repeat sync does not write',async()=>{
 const b={schemaVersion:1,events:[ach('A')],conflicts:[]},secret='test legacy secret',remote={sha:'old',envelope:await encrypt(b,secret)};
 let puts=0;const client={verify:async()=>{},get:async()=>remote,put:async(envelope,sha)=>{assert.equal(sha,remote.sha);remote.envelope=envelope;remote.sha='new';puts++;return{ok:true,sha:'new'};}};
 const result=await synchronize({client,secret,readLocal:async()=>b});assert.equal(puts,1);assert.equal(result.bundle.schemaVersion,VERSION);
 assert.deepEqual(result.bundle.events,b.events);assert.equal((await decodeBundle(remote.envelope,secret )).schemaVersion,VERSION);
 await synchronize({client,secret,readLocal:async()=>result.bundle});assert.equal(puts,1);
});
test('Sync errors identify repository, branch, read, write and network without revealing token',async()=>{
 const {createGithubClient}=await import('../sync.mjs'),c={owner:'owner',repo:'private',branch:'main',path:'x.json'},tok='secret-token';
 const mk=(fn)=>createGithubClient(c,tok,fn),resp=(status,value={})=>new Response(JSON.stringify(value),{status});
 await assert.rejects(mk(async()=>resp(404)).verify(),/Repository verification.*404/);
 const client=mk(async url=>url.includes('/branches/')?resp(404):resp(404));await assert.rejects(client.get(),/Branch verification.*404/);
 await assert.rejects(mk(async()=>resp(403)).get(),/Read encrypted file.*403/);
 await assert.rejects(mk(async()=>resp(403)).put({},null),/Upload encrypted file.*403/);
 await assert.rejects(mk(async()=>{throw new Error(tok)}).verify(),e=>e.message.includes('network')&&!e.message.includes(tok));
});

test('v1.2 daily lifecycle preserves legacy horizon, progress and retrospective reflections',async()=>{
 const {achievementDay,localDateKey,validEvent}=await import('../core.mjs');
 const t=+new Date(2026,11,22,10),day=localDateKey(t),next=localDateKey(t+86400000);
 const a=newEvent('AchievementCreated',t,{entityId:'goal12',patch:{description:'Project',context:'Professional',progress:0,horizon:'Multi Day'}});
 const b=newEvent('AchievementUpdated',t+60000,{entityId:'goal12',patch:{progress:40}});
 const r=newEvent('DailyAchievementReflected',t+86400000,{achievementId:'goal12',day,text:'Started despite resistance'});
 const done=newEvent('AchievementUpdated',t+86400000+60000,{entityId:'goal12',patch:{progress:100}});
 const events=[a,b,r,done];assert(events.every(validEvent));
 const d=achievementDay(events,day,t+2*86400000)[0];assert.equal(d.progress,40);assert.equal(d.previous,0);assert.equal(d.reflection,r.text);assert.equal(d.status,'Progressed');
 const d2=achievementDay(events,next,t+2*86400000)[0];assert.equal(d2.previous,40);assert.equal(d2.progress,100);assert.equal(d2.days,2);assert.equal(d2.progressDays,2);
 const old={schemaVersion:2,events:[{...a,schemaVersion:2,patch:{description:'Old',context:'Professional',progress:0}}],conflicts:[]};assert.equal(projectPlan(migrateBundle(old).events).achievements[0].horizon,null);
 assert.match(exportMarkdown(events,day, next,t+2*86400000),/Started despite resistance/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {anchorFor,dayNote,parkList,fastList,projectSessions,projectPlan,validateBundle,migrateBundle,mergeBundles,emptyBundle,exportMarkdown,MIN,localDateKey,dayOffset,TYPES,validEvent,achievementDay} from '../core.mjs';
let n=0;
const t=+new Date(2026,11,22,10),day=localDateKey(t),next=dayOffset(day,1);
const mk=(kind,timestamp,fields={})=>({...fields,kind,timestamp,createdAt:timestamp,eventId:'v2-'+(++n),deviceId:'phone',sequence:n,schemaVersion:4});
const bundle=(...events)=>validateBundle({...emptyBundle(),events});
const goal=mk('AchievementCreated',t-20000,{entityId:'g',patch:{description:'Budget',progress:15,context:'Professional',horizon:'Multi Day'}});
const focus=(type,start,minutes,id)=>mk('SessionStarted',start,{type,plannedMinutes:minutes,labelSnapshot:type,sessionId:id,achievementId:'g',context:'Professional'});
const capture=(id='p',at=t)=>mk('ParkCaptured',at,{text:'one\ntwo',sessionId:'s',sessionStart:t,type:'Focus',labelSnapshot:'Report',polarity:'Negative',parkId:id});
const review=(result,at=t+3000,fields={})=>mk('ParkReviewed',at,{result,parkId:'p',context:'Personal',note:'',...fields});
test('Anchor uses actual Start and Focus time, clips at midnight and leaves project progress manual',()=>{
 const midnight=+new Date(2026,11,23),anchor=mk('AnchorSet',t,{day,goalId:'g',minutes:10});
 const list=bundle(goal,anchor,focus('Start',t,5,'1'),focus('Focus',t+2*MIN,10,'2'),focus('Focus',midnight-MIN,5,'3')).events;
 const a=anchorFor(list,day,midnight+6*MIN);
 assert.equal(a.elapsed,13*MIN);assert.equal(a.percent,130);assert.equal(a.goal.progress,15);
 assert.equal(anchorFor(list,next,midnight+6*MIN),null);
 assert.equal(projectSessions(list,midnight+MIN).sessions.at(-1).status,'Active');
 assert.equal(achievementDay(list,day,midnight+6*MIN)[0].dailyFocusMs,11*MIN);
});
test('Fast Entry can become either entity with time and label retained through merge',()=>{
 for(const type of ['Start','Focus','Switch']){
  const fast=mk('FastAdded',t,{fastId:'x',title:'Draft'});
  const start=mk('SessionStarted',t,{sessionId:'s',type,plannedMinutes:5,labelSnapshot:'Draft',fastId:'x'});
  assert.equal(fastList(bundle(fast,start).events).length,1);
  for(const rec of [true,false]){
   const created=mk(rec?'RecurrenceCreated':'AchievementCreated',t+6*MIN,{entityId:'x',patch:rec?{label:'Daily',context:'Professional',active:true}:{description:'Task',progress:0,horizon:'Single Day',context:'Personal'}});
   const list=mergeBundles(bundle(created),bundle(fast,start)).events;
   assert.equal(fastList(list).length,0);
   const row=projectSessions(list,t+10*MIN).sessions[0];
   assert.equal(row[rec?'recurrenceId':'achievementId'],'x');assert.equal(row.effectiveMs,5*MIN);assert.equal(row.type,type);assert.equal(row.labelSnapshot,'Draft');
  }
 }
});
test('Park captures are points for all seven modes and do not cut sessions or change check eligibility',()=>{
 const s=focus('Focus',t,25,'s');
 const notes=TYPES.map((type,i)=>({...capture('p'+i,t+1000+i),type}));
 assert.equal(parkList(bundle(s,...notes).events,t+3000).length,7);
 assert.equal(projectSessions([s,...notes],t+6*MIN).sessions[0].effectiveMs,6*MIN);
 assert.equal(parkList([capture(),review('Open')],t+4000)[0].status,'Open');
 for(const k of ['Noise','Resolved directly']){
  const rows=parkList([capture(),review(k),review('Open',t+5000,{note:'Afterthought'})],t+6000);
  assert.equal(rows.length,1);assert.equal(rows[0].resolution,k);assert.equal(rows[0].closed,t+3000);assert.equal(rows[0].note,'Afterthought');
 }
});
test('Park handoff closes at first 100%, stays closed after reopening and synchronizes deterministically',()=>{
 const link=review('Transferred',t+5,{linkType:'Achievement',linkId:'g'});
 const finish=mk('AchievementUpdated',t+9,{entityId:'g',patch:{progress:100}});
 const reopen=mk('AchievementUpdated',t+13,{entityId:'g',patch:{progress:40}});
 const one=bundle(goal,capture(),link),two=bundle(finish,reopen);
 const both=mergeBundles(one,two);
 assert.deepEqual(both,mergeBundles(two,one,both));
 assert.equal(parkList(both.events,t+6)[0].status,'Transferred');
 assert.equal(parkList(both.events,t+23)[0].closed,t+9);
});
test('Interrupted Switch leaves a thought transferred. First finished Switch closes it. Reuse starts a new cycle',()=>{
 const link=review('Transferred',t+1,{linkType:'Recurrence',linkId:'r'});
 const sw=start=>mk('SessionStarted',start,{sessionId:'r'+start,type:'Switch',recurrenceId:'r',context:'Professional',labelSnapshot:'Mail',plannedMinutes:5});
 const list=bundle(capture(),link,sw(t+MIN),sw(t+2*MIN),capture('again',t+3*MIN),review('Transferred',t+3*MIN+10,{...{linkType:'Recurrence',linkId:'r'},parkId:'again'}),sw(t+9*MIN)).events;
 assert.equal(parkList(list,t+4*MIN)[0].status,'Transferred');
 assert.deepEqual(parkList(list,t+15*MIN).map(p=>p.closed),[t+7*MIN,t+14*MIN]);
});
test('Schema 3 upgrade keeps legacy Shutdown, later reflection is assigned by day without stopping current work',()=>{
 const old={schemaVersion:3,events:[{...mk('Shutdown',t,{narrative:'Legacy'}),schemaVersion:3}],conflicts:[]};
 const upgraded=migrateBundle(old);assert.deepEqual(old.events,upgraded.events);assert.equal(dayNote(old.events,day),'Legacy');
 const list=[...old.events,goal,capture(),focus('Focus',t+86400000,30,'x'),mk('DayReflected',t+86400010,{day,text:'Notes yesterday'})];
 assert.equal(projectSessions(list,t+86500000).sessions.at(-1).status,'Active');
 const md=exportMarkdown(list,day,next,t+86500000);
 assert.match(md,/Notes yesterday/);assert.match(md,/Interruptions: 1/);assert.match(md,/Negative/);
 assert.equal(validEvent({...capture(),schemaVersion:3}),false);
 assert.equal(validEvent({...capture(),polarity:'bad'}),false);
});

test('Encrypted schema 3 remote upgrade keeps activity, multiline text, project and private reflection on both devices',async()=>{
 const {encrypt,decodeBundle}=await import('../crypto.mjs');
 const {synchronize}=await import('../sync.mjs');
 const {canonical}=await import('../core.mjs');
 const secret='fixture secret example 991';
 const before={...emptyBundle(),schemaVersion:3,events:[{...goal,schemaVersion:3}]};
 const remote={sha:'first',envelope:await encrypt(before,secret)};
 let puts=0;
 const client={verify:async()=>{},get:async()=>remote,put:async(envelope,sha)=>{
  assert.equal(sha,remote.sha);
  assert(!JSON.stringify(envelope).includes('Review text'));
  Object.assign(remote,{sha:'v'+(++puts),envelope});return {ok:true,sha:remote.sha};
 }};
 const phone=bundle(capture(),mk('DayReflected',t+86400000,{day,text:'Review text'}));
 const pc=bundle(mk('AnchorSet',t,{day,goalId:'g',minutes:90}),focus('Focus',t,30,'s'));
 async function transfer(local){return (await synchronize({client,secret,readLocal:async()=>local})).bundle;}
 const first=await transfer(pc),second=await transfer(phone),third=await transfer(first);
 assert.equal(puts,2);assert.equal(canonical(third),canonical(second));
 assert.equal(canonical(third),canonical(await decodeBundle(remote.envelope,secret)));
 assert.equal(dayNote(third.events,day),'Review text');
 assert.equal(parkList(third.events,t+150000)[0].text,'one\ntwo');
 assert.equal(anchorFor(third.events,day,t+15*MIN).elapsed,15*MIN);
 assert.equal(third.events.filter(e=>e.kind==='AchievementCreated').length,1);
});
test('Capture timestamp is stable across a midnight save, filter outcomes by capture and closure day',()=>{
 const midnight=+new Date(2026,11,23);
 const thought={...capture('p',midnight-1500),createdAt:midnight+2000};
 const list=[thought,review('Noise',midnight+5000)];
 const note=parkList(list,midnight+10000)[0];
 assert.equal(localDateKey(note.timestamp),day);assert.equal(localDateKey(note.closed),next);
 assert.match(exportMarkdown(list,day,next,midnight+10000),/Noise/);
 assert.match(exportMarkdown(list,next,dayOffset(next,1),midnight+10000),/Interruptions: 0/);
});

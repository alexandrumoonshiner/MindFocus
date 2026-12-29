import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {VERSION,emptyBundle,projectSessions,historyFor,localDateKey,dayOffset,projectReflections} from '../core.mjs';
test('UI module initializes and renders Control, Plan, History and selection dialog in a DOM mock',async()=>{
 const nodes=new Map(),listeners={},dialogListeners={};let tick,beeps=0,ticks=0;const prefs=new Map();
 function node(selector){
  if(!nodes.has(selector))nodes.set(selector,{innerHTML:'',textContent:'',open:false,disabled:false,className:'',style:{},setAttribute(){},classList:{toggle(){}},focus(){},showModal(){this.open=true;},close(){this.open=false;},querySelector(){return null;},addEventListener(type,fn){if(selector==='#dialog')dialogListeners[type]=fn;}});
  return nodes.get(selector);
 }
 const oldWindow=globalThis.window,oldDoc=globalThis.document,oldInterval=globalThis.setInterval,oldNow=Date.now,oldFormData=globalThis.FormData,oldNav=Object.getOwnPropertyDescriptor(globalThis,'navigator');
 function prefsStorage(){return {getItem:k=>prefs.get(k),setItem:(k,v)=>prefs.set(k,v)};}
 let now=+new Date(2026,11,22,10,0,0);
 const fixture={...emptyBundle(),events:[{schemaVersion:VERSION,eventId:'a',kind:'AchievementCreated',deviceId:'mock',sequence:1,timestamp:now-60000,createdAt:now-60000,entityId:'goal',patch:{description:'Mock realization',context:'Personal',progress:10}}]};
 const dataUrl='data:text/javascript,'+encodeURIComponent('const s='+JSON.stringify({bundle:fixture,lastSync:null,connection:null,vault:null})+';let seq=1;export async function read(){return s};export async function append(kind,fields,timestamp=Date.now()){return appendMany([{kind,fields,timestamp}])};export async function appendMany(entries){for(const {kind,fields,timestamp=Date.now()} of entries)s.bundle.events.push({...fields,eventId:"e"+(++seq),deviceId:"mock",sequence:seq,schemaVersion:'+VERSION+',kind,timestamp,createdAt:Date.now()});return s};export async function metadata(){return s};export async function mergeLocal(){return s};export async function resetData(){return s};export const channel=null;');
 const hook=registerHooks({resolve(specifier,context,next){if(specifier.startsWith('./storage.mjs')&&context.parentURL?.endsWith('/app.mjs'))return {url:dataUrl,shortCircuit:true};return next(specifier,context);}});
 try{
  Date.now=()=>now;
  globalThis.FormData=class {constructor(form){this.values=form.values;}get(name){return this.values[name]??null;}has(name){return name in this.values;}};
  globalThis.window={localStorage:prefsStorage(),isSecureContext:true,indexedDB:{},scrollTo(){},addEventListener(){},AudioContext:class{state='running';get currentTime(){return 1+(now-+new Date(2026,11,22,10,0,0))/1000;}destination={};resume(){return Promise.resolve();}sampleRate=48000;createBuffer(n,len){return {getChannelData(){return new Float32Array(len)}};}createBufferSource(){return {connect(){},start(){ticks++;},stop(){},disconnect(){}};}createOscillator(){let freq=0;return {type:'sine',frequency:{setValueAtTime(v){freq=v;}},connect(){},start(){if(freq===880)beeps++;},stop(){}};}createGain(){return {connect(){},gain:{value:0,setValueAtTime(){},exponentialRampToValueAtTime(){}}};}}};
  globalThis.document={visibilityState:'visible',querySelector:node,querySelectorAll:()=>[],addEventListener:(type,fn)=>{listeners[type]=fn;}};
  globalThis.setInterval=fn=>{tick=fn;return 0;};
  Object.defineProperty(globalThis,'navigator',{value:{},configurable:true});
  await import('../app.mjs');
  await new Promise(resolve=>setImmediate(resolve));
  assert.match(node('#main').innerHTML,/Choose your next action/);assert.match(node('#main').innerHTML,/Between/);assert.equal(node('#resident-type').textContent,'UNACCOUNTED');assert(!node('#main').innerHTML.includes('Open plan'));
  const click=async dataset=>listeners.click({target:{closest:()=>({dataset,disabled:false})}});
  await click({view:'Plan'});assert.match(node('#main').innerHTML,/Mock realization/);assert.match(node('#main').innerHTML,/Daily Recurrence/);
  await click({view:'History'});assert.match(node('#main').innerHTML,/Above &amp; Below the Line/);assert.match(node('#main').innerHTML,/Unaccounted/);
  await click({view:'Control'});await click({action:'choose',type:'Start'});assert.match(node('#dialog-inner').innerHTML,/Mock realization/);assert.match(node('#dialog-inner').innerHTML,/Begin Start/);
  const submit=async values=>{const err={textContent:''},button={disabled:false,isConnected:true};const form={values,isConnected:true,querySelector(sel){return sel==='.form-error'?err:button;}};await dialogListeners.submit({preventDefault(){},target:form});assert.equal(err.textContent,'');};
  await click({action:'dialog-close'});
  await click({action:'menu'});assert.match(node('#dialog-inner').innerHTML,/Sync configuration/);await click({action:'dialog-close'});
  await click({action:'choose',type:'Between'});assert.match(node('#dialog-inner').innerHTML,/Activity \(optional\)/);await submit({label:'Gym end to end',duration:'custom',customMinutes:'210'});
  assert.equal(node('#resident-type').textContent,'BETWEEN');assert.match(node('#header-clock').textContent,/03:30:00/);
  await click({view:'Plan'});assert.equal(node('#resident-type').textContent,'BETWEEN');
  await click({view:'History'});assert.equal(node('#resident-type').textContent,'BETWEEN');
  await click({action:'timer-sound'});assert.equal([...prefs.values()][0],'on');assert.equal(beeps,3);
  now+=1000;tick();tick();assert.equal(ticks,1);
  document.visibilityState='hidden';listeners.visibilitychange();now+=1000;tick();assert.equal(ticks,1);
  now+=500;document.visibilityState='visible';listeners.visibilitychange();await new Promise(r=>setImmediate(r));
  now+=500;tick();assert.equal(ticks,1);
  now+=210*60000-3100;tick();now+=250;tick();assert.equal(beeps,3);assert.equal(node('#resident-type').textContent,'COOL-OFF');assert.match(node('#dialog-inner').innerHTML,/Session Check/);
  now+=1000;tick();assert.equal(ticks,1);
  await click({action:'timer-sound'});assert.equal([...prefs.values()][0],'off');
  now+=6*60000;tick();assert.equal(node('#resident-type').textContent,'UNACCOUNTED');assert.equal(beeps,3);assert.equal(node('#dialog').open,true);
  await submit({checkStatus:'On Track',reflection:'Gym travel and pack'});assert.equal(node('#dialog').open,false);
  await click({view:'Control'});await click({action:'choose',type:'Between'});await submit({label:'Errand',duration:'15'});
  now+=60000;tick();const id=(await (await import(dataUrl)).read()).bundle.events.filter(e=>e.kind==='SessionStarted').at(-1).sessionId;
  await click({action:'end-session',id});tick();assert.match(node('#dialog-inner').innerHTML,/Session Check/);assert.equal(node('#resident-type').textContent,'UNACCOUNTED');assert.equal(beeps,6);
  await click({action:'defer-check'});tick();assert.equal(node('#dialog').open,false);
  now+=2*60000;tick();await click({view:'History'});
  assert.match(node('#main').innerHTML,/Gym end to end/);assert.match(node('#main').innerHTML,/Session Check: On Track/);assert.match(node('#main').innerHTML,/Session Check: Unverified/);
  // Note the active gap, then allow time to move while the editor is open.
  const unaccounted=[...node('#main').innerHTML.matchAll(/data-action="history-edit" data-index="(\d+)" aria-label="Edit Unaccounted"/g)].at(-1);
  assert(unaccounted);await click({action:'history-edit',index:unaccounted[1]});now+=60000;tick();await submit({reflection:'Gap awareness'});
  const data=(await (await import(dataUrl)).read()).bundle.events;
  const refs=projectReflections(data,projectSessions(data,now).sessions);
  assert(refs.some(r=>r.text==='Gym travel and pack'));const gap=refs.find(r=>r.text==='Gap awareness');assert(gap);assert.equal(gap.target.end,now);
  assert.equal(beeps,6);assert.match(node('#main').innerHTML,/Reflection/);
  await click({view:'Plan'});await click({action:'edit-ach',id:'goal'});assert.match(node('#dialog-inner').innerHTML,/Time horizon/);await submit({description:'Mock realization',context:'Personal',progress:'40',horizon:'Multi Day'});
  await click({view:'Control'});await click({action:'choose',type:'Start'});assert.match(node('#dialog-inner').innerHTML,/Multi Day/);await click({action:'dialog-close'});
  await click({action:'choose',type:'Shutdown'});assert.match(node('#dialog-inner').innerHTML,/Daily Achievement Reflection/);await submit({narrative:'', 'review-goal':'Restart helped'});
  await click({view:'History'});assert.match(node('#main').innerHTML,/Restart helped/);await click({action:'daily-review',day:localDateKey(now)});assert.match(node('#dialog-inner').innerHTML,/Restart helped/);await submit({'review-goal':'Updated reflection'});assert.match(node('#main').innerHTML,/Updated reflection/);

  now+=1000;await click({view:'Control'});await click({action:'choose',type:'Rest'});assert.equal(node('#resident-type').textContent,'REST');
  now+=1000;tick();assert.equal(ticks,1);now+=15*60000-1100;tick();now+=200;tick();assert.equal(beeps,9);assert.equal(ticks,1);
 }finally{
  hook.deregister();Date.now=oldNow;globalThis.FormData=oldFormData;globalThis.window=oldWindow;globalThis.document=oldDoc;globalThis.setInterval=oldInterval;
  if(oldNav)Object.defineProperty(globalThis,'navigator',oldNav);else delete globalThis.navigator;
 }
});

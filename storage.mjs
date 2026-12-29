import {emptyBundle,mergeBundles,validEvent,VERSION,migrateBundle,validateBundle} from './core.mjs?v=1.31.0';
let dbPromise;
const uuid=()=>crypto.randomUUID();
const defaultState=()=>({bundle:emptyBundle(),deviceId:uuid(),sequence:0,vault:null,connection:null,lastSync:null,localAck:null});
export const channel=typeof BroadcastChannel!=='undefined'?new BroadcastChannel('mind-focus-local-v1'):null;
function db(){if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
 const req=indexedDB.open('MindFocus-v1',1);
 req.onupgradeneeded=()=>{const d=req.result;if(!d.objectStoreNames.contains('state'))d.createObjectStore('state');};
 req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(new Error('Close other Mind Focus tabs and try again.'));
 });return dbPromise;}
export async function mutate(fn,announce=true){
 const d=await db();
 const state=await new Promise((resolve,reject)=>{
  const tx=d.transaction('state','readwrite'),os=tx.objectStore('state'),req=os.get('root');let value;
  req.onsuccess=()=>{try{const original=req.result||defaultState();value=fn({...original,bundle:migrateBundle(original.bundle)});validateBundle(value.bundle);os.put(value,'root');}catch(e){reject(e);tx.abort();}};
  req.onerror=()=>reject(req.error);tx.oncomplete=()=>resolve(value);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error('Local save failed.'));
 });
 if(announce)channel?.postMessage({type:'updated'});
 return state;
}
export async function read(){const d=await db();const state=await new Promise((resolve,reject)=>{const r=d.transaction('state','readonly').objectStore('state').get('root');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});if(!state||state.bundle?.schemaVersion!==VERSION)return mutate(s=>s,false);validateBundle(state.bundle);return state;}
export async function appendMany(entries,at=Date.now()){
 if(!Array.isArray(entries)||!entries.length)throw new Error('Nothing to save.');
 return mutate(s=>{
  let sequence=s.sequence;
  const added=entries.map(({kind,fields={},timestamp=at})=>{
   const e={...fields,kind,eventId:uuid(),schemaVersion:VERSION,deviceId:s.deviceId,sequence:++sequence,timestamp,createdAt:Date.now(),timezone:Intl.DateTimeFormat().resolvedOptions().timeZone,offsetMinutes:-new Date(timestamp).getTimezoneOffset()};
   if(!validEvent(e))throw new Error('Invalid event. Nothing was saved.');return e;
  });
  return {...s,sequence,bundle:{...s.bundle,events:[...s.bundle.events,...added]}};
 });
}
export async function append(kind,fields={},at=Date.now()){return appendMany([{kind,fields,timestamp:at}],at);}
export async function mergeLocal(bundle,extra={}){return mutate(s=>({...s,...extra,bundle:mergeBundles(s.bundle,bundle)}));}
export async function metadata(patch){return mutate(s=>({...s,...patch}));}
export async function resetData(){return mutate(s=>({...defaultState(),deviceId:s.deviceId,sequence:s.sequence,vault:s.vault,connection:s.connection}));}

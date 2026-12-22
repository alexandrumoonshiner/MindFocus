import {emptyBundle,mergeBundles,validEvent,VERSION} from './core.mjs';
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
  req.onsuccess=()=>{try{value=fn(req.result||defaultState());os.put(value,'root');}catch(e){reject(e);tx.abort();}};
  req.onerror=()=>reject(req.error);tx.oncomplete=()=>resolve(value);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error('Local save failed.'));
 });
 if(announce)channel?.postMessage({type:'updated'});
 return state;
}
export async function read(){const d=await db();const state=await new Promise((resolve,reject)=>{const r=d.transaction('state','readonly').objectStore('state').get('root');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});return state||mutate(s=>s,false);}
export async function append(kind,fields={},at=Date.now()){
 return mutate(s=>{
  const e={...fields,kind,eventId:uuid(),schemaVersion:VERSION,deviceId:s.deviceId,sequence:s.sequence+1,timestamp:at,createdAt:Date.now(),timezone:Intl.DateTimeFormat().resolvedOptions().timeZone,offsetMinutes:-new Date(at).getTimezoneOffset()};
  if(!validEvent(e))throw new Error('Invalid event. Nothing was saved.');
  return {...s,sequence:e.sequence,bundle:{...s.bundle,events:[...s.bundle.events,e]}};
 });
}
export async function mergeLocal(bundle,extra={}){return mutate(s=>({...s,...extra,bundle:mergeBundles(s.bundle,bundle)}));}
export async function metadata(patch){return mutate(s=>({...s,...patch}));}
export async function resetData(){return mutate(s=>({...defaultState(),deviceId:s.deviceId,sequence:s.sequence,vault:s.vault,connection:s.connection}));}

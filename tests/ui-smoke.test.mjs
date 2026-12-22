import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {VERSION,emptyBundle} from '../core.mjs';
test('UI module initializes and renders Control, Plan, History and selection dialog in a DOM mock',async()=>{
 const nodes=new Map(),listeners={};
 function node(selector){
  if(!nodes.has(selector))nodes.set(selector,{innerHTML:'',textContent:'',open:false,disabled:false,className:'',style:{},classList:{toggle(){}},focus(){},showModal(){this.open=true;},close(){this.open=false;},querySelector(){return null;},addEventListener(){}});
  return nodes.get(selector);
 }
 const oldWindow=globalThis.window,oldDoc=globalThis.document,oldInterval=globalThis.setInterval,oldNav=Object.getOwnPropertyDescriptor(globalThis,'navigator');
 const now=Date.now();
 const fixture={...emptyBundle(),events:[{schemaVersion:VERSION,eventId:'a',kind:'AchievementCreated',deviceId:'mock',sequence:1,timestamp:now-60000,createdAt:now-60000,entityId:'goal',patch:{description:'Mock realization',context:'Personal',progress:10}}]};
 const dataUrl='data:text/javascript,'+encodeURIComponent('const s='+JSON.stringify({bundle:fixture,lastSync:null,connection:null,vault:null})+';export async function read(){return s};export async function append(){return s};export async function metadata(){return s};export async function mergeLocal(){return s};export async function resetData(){return s};export const channel=null;');
 const hook=registerHooks({resolve(specifier,context,next){if(specifier==='./storage.mjs'&&context.parentURL?.endsWith('/app.mjs'))return {url:dataUrl,shortCircuit:true};return next(specifier,context);}});
 try{
  globalThis.window={isSecureContext:true,indexedDB:{},scrollTo(){},addEventListener(){}};
  globalThis.document={visibilityState:'visible',querySelector:node,querySelectorAll:()=>[],addEventListener:(type,fn)=>{listeners[type]=fn;}};
  globalThis.setInterval=()=>0;
  Object.defineProperty(globalThis,'navigator',{value:{},configurable:true});
  await import('../app.mjs');
  await new Promise(resolve=>setImmediate(resolve));
  assert.match(node('#main').innerHTML,/Choose your next action/);
  const click=async dataset=>listeners.click({target:{closest:()=>({dataset,disabled:false})}});
  await click({view:'Plan'});assert.match(node('#main').innerHTML,/Mock realization/);assert.match(node('#main').innerHTML,/Daily Recurrence/);
  await click({view:'History'});assert.match(node('#main').innerHTML,/Above &amp; Below the Line/);assert.match(node('#main').innerHTML,/Unaccounted/);
  await click({view:'Control'});await click({action:'choose',type:'Start'});assert.match(node('#dialog-inner').innerHTML,/Mock realization/);assert.match(node('#dialog-inner').innerHTML,/Begin Start/);
 }finally{
  hook.deregister();globalThis.window=oldWindow;globalThis.document=oldDoc;globalThis.setInterval=oldInterval;
  if(oldNav)Object.defineProperty(globalThis,'navigator',oldNav);else delete globalThis.navigator;
 }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {createTickPlayer} from '../timer-sound.mjs';
import {TYPES} from '../core.mjs';

function audio(){
 const loops=[],tones=[];
 const ctx={sampleRate:44100,currentTime:4,state:'running',destination:{},
  createBuffer(ch,length,rate){
   const data=new Float32Array(length);
   return {getChannelData:()=>data,duration:length/rate,sampleRate:rate};
  },
  createBufferSource(){
   const node={connect(){},disconnect(){},start(t,offset){this.t=t;this.offset=offset;},stop(t){this.stopAt=t??0;}};
   loops.push(node);return node;
  },
  createOscillator(){
   const node={connect(){},disconnect(){},frequency:{setValueAtTime(v){node.freq=v;}},start(t){this.t=t;},stop(t){this.stopAt=t??0;}};
   tones.push(node);return node;
  },
  createGain(){return {connect(){},disconnect(){},gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}}};}
 };
 return {ctx,loops,tones};
}
const active=(id='a',type='Focus')=>({type:'Active',session:{sessionId:id,type,start:0,plannedEnd:60000}});
const completed={type:'Neutral',projection:{sessions:[{sessionId:'a',natural:true,plannedEnd:60000}]}};
test('Audio clock runs to deadline without background callbacks in every countdown mode',()=>{
 for(const type of TYPES){
  const {ctx,loops,tones}=audio(),update=createTickPlayer();
  update(ctx,active('a',type),0,true);
  assert.equal(loops.length,1);
  const loop=loops[0],data=loop.buffer.getChannelData(0);
  assert.equal(loop.loop,true);assert.equal(loop.buffer.duration,2);
  assert.equal(loop.t,5);assert.equal(loop.stopAt,63.995);
  assert(data.slice(0,2500).some(x=>x!==0));assert(data.slice(44100,46600).some(x=>x!==0));
  assert(data.slice(2600,44100).every(x=>x===0));
  assert.deepEqual(tones.map(n=>n.t),[64,64.35,64.7]);
  assert(tones.every(n=>n.freq===880));
  // Browser does not run JS again until 10 seconds after expiry.
  ctx.currentTime=74;update(ctx,completed,70000,true);
  assert.equal(tones.length,3);assert.equal(loop.stopAt,63.995);
 }
});
test('Sound OFF cancels ticks only and ON restores the correct alternating phase',()=>{
 const {ctx,loops,tones}=audio(),update=createTickPlayer();
 update(ctx,active(),0,true);
 ctx.currentTime=5.1;update(ctx,active(),1100,false);
 assert.equal(loops[0].stopAt,0);assert(tones.every(n=>n.stopAt>64));
 update(ctx,active(),1100,true);assert.equal(loops[1].offset,1);assert.equal(loops[1].t,6);
 update(ctx,active(),1100,true);assert.equal(loops.length,2);assert.equal(tones.length,3);
});
test('Interruption, session replacement and page exit cancel obsolete audio',()=>{
 const {ctx,loops,tones}=audio(),update=createTickPlayer();
 update(ctx,active(),0,true);
 ctx.currentTime=9;update(ctx,active('b'),5000,true);
 assert.equal(loops[0].stopAt,0);assert(tones.slice(0,3).every(n=>n.stopAt===0));
 update(ctx,{type:'Unaccounted',projection:{sessions:[]}},5500,true);
 assert(tones.every(n=>n.stopAt===0));assert.equal(loops[1].stopAt,0);
 update(ctx,active('c'),6000,true);update(ctx,null,6100,true);
 assert(tones.every(n=>n.stopAt===0));
});
test('Context suspension and clock drift discard stale audio, with no late alarm',()=>{
 const {ctx,loops,tones}=audio(),update=createTickPlayer();
 update(ctx,active(),0,true);ctx.currentTime=5;
 update(ctx,active(),25000,true);assert.equal(loops[0].stopAt,0);assert.equal(loops[1].t,6);
 ctx.state='suspended';update(ctx,active(),26000,true);
 assert(tones.every(n=>n.stopAt===0));ctx.state='running';update(ctx,completed,61000,true);
 assert.equal(tones.length,6);assert.equal(loops.length,2);
});

test('Focus alternates mechanical sounds, marks each 300s, slider affects only ticks',()=>{
 const {ctx,loops,tones}=audio(),update=createTickPlayer();
 const s=active('long','Focus');s.session.plannedEnd=900000;
 let volume;const create=ctx.createGain;
 ctx.createGain=()=>{volume=create();return volume;};
 update(ctx,s,0,true,.15);
 const loop=loops[0],arr=loop.buffer.getChannelData(0),rate=loop.buffer.sampleRate;
 assert.equal(loop.loopEnd,300);assert.equal(loop.t+299,304);
 assert.notDeepEqual(arr.slice(rate,rate+60),arr.slice(299*rate,299*rate+60));
 assert.equal(volume.gain.value,.15);update(ctx,s,0,true,.8);
 assert.equal(volume.gain.value,.8);assert.equal(tones.length,3);
 update(ctx,s,0,false);assert.equal(loop.stopAt,0);
 ctx.currentTime=303.5;update(ctx,s,299500,true);
 assert.equal(loops[1].offset,299);assert.equal(loops[1].t,304);
 assert.equal(tones[0].t,904);assert.equal(tones.length,3);
});

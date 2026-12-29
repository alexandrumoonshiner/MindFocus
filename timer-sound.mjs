// Use the audio clock for the whole session. A hidden tab can have long gaps
// between JS callbacks, so the UI only reconciles the schedule on changes.
function mechanicalPair(ctx){
 const rate=ctx.sampleRate;
 const buffer=ctx.createBuffer(1,2*rate,rate);
 const data=buffer.getChannelData(0);
 for(const [second,frequency] of [[0,1550],[1,1170]]){
  for(let i=0;i<Math.ceil(rate*.058);i++){
   const t=i/rate,phase=2*Math.PI*frequency*t;
   const hit=Math.sin(phase)+.42*Math.sin(phase*2.37)+.23*Math.sin(phase*3.1);
   data[second*rate+i]=.092*Math.min(1,t/.001)*Math.exp(-115*t)*hit;
  }
 }
 return buffer;
}

function scheduleAlarm(ctx,end){
 const tones=[];
 try{
  for(const [offset,length] of [[0,.2],[.35,.2],[.7,.7]]){
   const t=end+offset,osc=ctx.createOscillator(),gain=ctx.createGain();
   tones.push(osc);
   osc.type='sine';
   osc.frequency.setValueAtTime(880,t);
   gain.gain.setValueAtTime(.0001,t);
   gain.gain.exponentialRampToValueAtTime(.22,t+.015);
   gain.gain.exponentialRampToValueAtTime(.0001,t+length-.01);
   osc.connect(gain);gain.connect(ctx.destination);
   osc.onended=()=>{osc.disconnect();gain.disconnect();};
   osc.start(t);osc.stop(t+length);
  }
  return tones;
 }catch(error){tones.forEach(stop);throw error;}
}
function stop(node){
 if(!node)return;
 try{node.stop();}catch{}
 try{node.disconnect();}catch{}
}
export function createTickPlayer(){
 let schedule=null,buffer=null,context=null;
 function cancel(){
  if(!schedule)return;
  stop(schedule.loop);
  schedule.tones.forEach(stop);
  schedule=null;
 }
 function update(ctx,state,now,enabled){
  if(ctx?.state!=='running'){cancel();return;}
  const session=state?.type==='Active'?state.session:null;
  if(schedule){
   const same=session?.sessionId===schedule.id&&session.start===schedule.start&&session.plannedEnd===schedule.end;
   const drift=(schedule.deadline-ctx.currentTime)*1000-(schedule.end-now);
   const completed=now>=schedule.end&&state?.projection.sessions.some(s=>s.sessionId===schedule.id&&s.natural&&s.plannedEnd===schedule.end);
   if(completed&&Math.abs(drift)<500){
    // Leave the native stop and the final three tones intact through Cool-off.
    schedule=null;
   }else if(!same||context!==ctx||Math.abs(drift)>=500)cancel();
  }
  if(!session||now>=session.plannedEnd)return;
  if(context!==ctx){context=ctx;buffer=null;}
  const audioNow=ctx.currentTime;
  if(!schedule){
   const deadline=audioNow+(session.plannedEnd-now)/1000;
   schedule={id:session.sessionId,start:session.start,end:session.plannedEnd,
    deadline,tones:scheduleAlarm(ctx,deadline),loop:null};
  }
  if(!enabled){
   stop(schedule.loop);schedule.loop=null;return;
  }
  if(schedule.loop)return;
  // Skip missed seconds. The first click is at start + 1s, the last at end - 1s.
  const second=Math.floor((now-session.start)/1000)+1;
  const next=session.start+second*1000;
  if(next>=session.plannedEnd)return;
  buffer??=mechanicalPair(ctx);
  const loop=ctx.createBufferSource();
  loop.buffer=buffer;loop.loop=true;loop.loopStart=0;loop.loopEnd=2;
  loop.connect(ctx.destination);
  loop.onended=()=>loop.disconnect();
  schedule.loop=loop;
  loop.start(schedule.deadline-(session.plannedEnd-next)/1000,second%2===1?0:1);
  loop.stop(schedule.deadline-.005);
 }
 return function reconcile(ctx,state,now,enabled){
  try{update(ctx,state,now,enabled);}catch{cancel();}
 };
}

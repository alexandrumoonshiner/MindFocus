// Alternate two short, damped mechanical clicks using the existing audio context.
export function createTickPlayer(){
 const buffers=new Map();
 let source=null, boundary=null;
 function stop(){
  if(source){try{source.stop();}catch{} source=null;}
 }
 function sample(ctx,high){
  if(buffers.has(high))return buffers.get(high);
  const buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.058),ctx.sampleRate);
  const data=buffer.getChannelData(0);
  const frequency=high?1550:1170;
  for(let i=0;i<data.length;i++){
   const t=i/ctx.sampleRate,phase=2*Math.PI*frequency*t;
   const hit=Math.sin(phase)+.42*Math.sin(phase*2.37)+.23*Math.sin(phase*3.1);
   data[i]=.092*Math.min(1,t/.001)*Math.exp(-115*t)*hit;
  }
  buffers.set(high,buffer);
  return buffer;
 }
 return function update(ctx,session,now,enabled){
  if(!enabled||!session||now>=session.plannedEnd||ctx?.state!=='running'){
   stop();boundary=null;return;
  }
  const elapsed=now-session.start,second=Math.floor(elapsed/1000);
  const key=session.sessionId+'|'+second;
  if(boundary===key)return;
  boundary=key;stop();
  if(second<1||elapsed%1000>400||session.plannedEnd-now<60)return;
  try{
   const next=ctx.createBufferSource();
   next.buffer=sample(ctx,second%2===1);
   next.connect(ctx.destination);
   next.onended=()=>{next.disconnect();if(source===next)source=null;};
   source=next;next.start();
  }catch{stop();}
 };
}

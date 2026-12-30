import {createTickPlayer} from './timer-sound.mjs?v=2.0.1';
const playTick=createTickPlayer();
const soundKey='mindfocus.timerSound:'+new URL('.',import.meta.url).pathname;
let volume=1;
try{const v=window.localStorage.getItem(soundKey+'.volume');if(v!=null&&Number(v)>=0&&Number(v)<=1)volume=Number(v);}catch{}
let soundEnabled=false;
try{soundEnabled=window.localStorage.getItem(soundKey)==='on';}catch{}
function refreshSound(){
 const button=$('#timer-sound');$('#volume').value=String(Math.round(volume*100));
 button.setAttribute('aria-pressed',String(soundEnabled));
 button.title='Timer Sound '+(soundEnabled?'ON':'OFF')+' · Final alarm always enabled';
}
function updateSound(s){
 playTick(audioContext,s,Date.now(),soundEnabled,volume);
}
import {dayNote,clock,parkList,anchorFor,fastList,achievementDay,MIN,COOL,TYPES,FIXED,EXERCISES,CONTEXTS,DEFAULT_SETTINGS,CLASS,LABELS,projectPlan,projectSessions,currentState,suggestContext,historyFor,localDateKey,dateFromKey,dayOffset,weekStart,localMinuteOnDay,clockShort,contextTime,durationText,intervalNote,exportMarkdown,minutesValid,coherentSettings,mergeBundles,canonical,CHECK_STATUSES,pendingChecks,residentTimer,reflectionTarget,reflectionsForRow,projectReflections} from './core.mjs?v=2.0.1';
import {read,append,appendMany,metadata,mergeLocal,resetData,channel} from './storage.mjs?v=2.0.1';
import {encrypt,decrypt,decodeBundle} from './crypto.mjs?v=2.0.1';
import {DEFAULT_CONNECTION,validateConnection,createGithubClient,synchronize} from './sync.mjs?v=2.0.1';

const $=s=>document.querySelector(s), main=$('#main'), dlg=$('#dialog'), di=$('#dialog-inner');
const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const attr=escape;
let state,view='Control',historyMode='day',historyDay=localDateKey(),overnight=false,historyDetails=[],credentials=null,syncing=false,dialogHandler=null,dialogClose=null,saveBusy=false,toastTimer,observedKey='',lastTick=Date.now(),observedActive=null,localDate=localDateKey(),audioContext=null,lastPlanContext='',lastSyncMessage='',lastSyncError='',locallyDeferred=new Set(),promptIds=[];
let followupDismissed=new Set(),pinnedDetail=null;

const evs=()=>state.bundle.events, plan=()=>projectPlan(evs(),Date.now());
const getState=()=>currentState(evs(),Date.now());
const context=()=>suggestContext(Date.now(),plan().settings);
const shortDate=t=>new Date(t).toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'});
const dateOnly=t=>new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
const timeInput=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
const parseTime=s=>{const [h,m]=String(s).split(':').map(Number);return h*60+m;};
const timerText=(ms,countdown=true)=>{const s=Math.max(0,(countdown?Math.ceil:Math.floor)(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s%3600/60);return (h?String(h).padStart(2,'0')+':':'')+String(m).padStart(2,'0')+':'+String(s%60).padStart(2,'0');};
function toast(message,error=false){const box=$('#toast');box.textContent=message;box.className='visible'+(error?' error':'');clearTimeout(toastTimer);toastTimer=setTimeout(()=>box.className='',5000);}
function errorMessage(e){return e?.message||'Something went wrong. Your local data is unchanged.';}
function establishAudio(){
 try{
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
  if(!audioContext){
   audioContext=new AC();
   audioContext.onstatechange=()=>{if(state)updateSound(audioContext.state==='running'?getState():null);};
  }
  // Unlock from a real gesture, including keyboards and installed iPhone PWAs.
  if(audioContext.state!=='running')audioContext.resume().catch(()=>{});
  if(state&&audioContext.state==='running')updateSound(getState());
  if(!audioContext._primed){
   const osc=audioContext.createOscillator(),gain=audioContext.createGain();gain.gain.value=0;
   osc.connect(gain);gain.connect(audioContext.destination);osc.start();osc.stop(audioContext.currentTime+.015);audioContext._primed=true;
  }
 }catch{}
}
function observe(s=getState()){observedKey=stateKey(s);observedActive=s.type==='Active'?s.session.sessionId:null;lastPlanContext=context();}
const stateKey=s=>s.type+'|'+(s.session?.sessionId||'')+'|'+(s.session?.status||'');
function badge(){return '<span class="context-pill">'+escape(context())+'</span>';}
function setView(v,focus=false){view=v;document.querySelectorAll('.nav-button').forEach(b=>{b.classList.toggle('active',b.dataset.view===v);if(b.dataset.view===v)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});render();if(focus)main.focus({preventScroll:true});window.scrollTo(0,0);}
function renderHeader(s=getState()){
 refreshSound();const widget=$('#resident-timer'),v=residentTimer(s);
 widget.className='resident-timer '+v.category;
 $('#resident-type').textContent=v.label;
 $('#header-clock').textContent=timerText(v.ms,v.countdown);
 widget.setAttribute('aria-label',v.label+' '+timerText(v.ms,v.countdown)+(v.countdown?' remaining':' elapsed')+'. Open Control');
 $('#status-strip').innerHTML='<span>'+escape(shortDate(Date.now()))+'</span>';
}
function render(){
 if(!state)return;
 if(historyDay===localDate&&localDate!==localDateKey())historyDay=localDateKey();
 const s=getState();updateSound(s);renderHeader(s);
 if(view==='Control')renderControl(s);else if(view==='Plan')renderPlan(s);else renderHistory();
 renderAnchor(s);
 if(view==='Plan')renderInbox();
 if(view==='Control'&&s.type==='Active')main.innerHTML+='<button class="park-button" data-action="park" aria-label="Mind Park">Mind Park · '+parkList(evs()).filter(p=>p.sessionId===s.session.sessionId).length+'</button>';
 observe(s);updateClock(s);
}
function actionCard(type,desc,duration,icon,wide=false){
 return '<button class="action '+type.toLowerCase()+(wide?' wide':'')+'" data-action="choose" data-type="'+type+'"><span class="action-symbol" aria-hidden="true">'+icon+'</span><span class="action-text"><span class="action-name">'+type+'</span><span class="action-desc">'+desc+'</span></span>'+(duration?'<span class="action-duration">'+duration+'</span>':'')+'</button>';
}
function activeCard(s){
 const a=s.session,exercise=EXERCISES.find(e=>e.id===a.exerciseId);
 const title=a.type==='Break'?exercise?.name||'Break':a.labelSnapshot;
 return '<div class="control"><div class="control-head"><div><p class="eyebrow">'+escape(a.type)+'</p><h1>'+escape(a.type==='Break'?'Getting Back Above the Line':'In progress')+'</h1></div>'+badge()+'</div><section class="active-card '+(a.category==='Conscious'?'blue':'')+'"><h2>'+escape(title)+'</h2>'+(exercise?'<p class="exercise">'+escape(exercise.instruction)+'</p><p class="small muted">Set the screen aside. No further interaction is needed.</p>':'')+'<div class="timer" id="timer" aria-label="Time remaining">'+timerText(a.plannedEnd-Date.now())+'</div><div class="progress-track" aria-hidden="true"><div class="progress-fill" id="timer-progress"></div></div><p class="small muted">'+escape(a.plannedMinutes)+' min planned</p><div class="controls-row"><button data-action="end-session" data-id="'+attr(a.sessionId)+'" class="secondary">End session</button>'+(a.type==='Intention'?'<button data-view="Plan" class="primary">Review plan</button>':'')+'</div></section><div class="after-active">'+(['Focus','Start'].includes(a.type)?'<button data-action="choose" data-type="Switch">Switch</button><button data-action="choose" data-type="Break">Break</button>':'')+'<button data-action="activity-menu">Change activity</button></div></div>';
}
function followup(s){
 const a=s.session;if(!a||s.type==='Active'||followupDismissed.has(a.sessionId))return '';
 if(!a.natural||Date.now()-a.plannedEnd>30*MIN)return '';
 if(a.type==='Start'||a.type==='Focus'){
  const ent=plan().achievements.find(e=>e.id===a.achievementId&&e.progress<100);
  if(!ent&&(!a.fastId||!fastList(evs()).some(x=>x.fastId===a.fastId)))return '';
  return '<div class="notice"><div><h3>'+escape(a.type)+' completed</h3><p>'+escape(a.labelSnapshot)+'</p></div><button class="primary" data-action="follow-focus" data-id="'+attr(a.achievementId||a.fastId)+'">'+(a.type==='Start'?'Continue in Focus':'Focus again')+'</button>'+(a.type==='Focus'&&ent?'<button class="ghost" data-action="edit-ach" data-id="'+attr(a.achievementId)+'">Progress</button>':'')+'</div>';
 }
 if(a.type==='Switch'&&a.sourceAchievementId&&plan().achievements.some(e=>e.id===a.sourceAchievementId&&e.progress<100))return '<div class="notice"><div><h3>Switch completed</h3><p>Return to your chosen realization.</p></div><button class="primary" data-action="follow-focus" data-id="'+attr(a.sourceAchievementId)+'">Return to Focus</button></div>';
 return '';
}
function renderControl(s){
 if(s.type==='Active'){main.innerHTML=activeCard(s);return;}
 const hasIntention=s.projection.sessions.some(x=>x.type==='Intention'&&localDateKey(x.start)===localDateKey());
 main.innerHTML='<div class="control"><div class="control-head"><div><p class="eyebrow">Exercising agency</p><h1>Control</h1><p class="intro">'+(s.type==='Neutral'?'Cool-off — take a moment.':'Choose your next action.')+'</p></div>'+badge()+'</div>'+
 followup(s)+
 (!hasIntention?'<div class="notice"><div><h3>Intention</h3><p>Review your realizations for 15 minutes.</p></div><button data-action="intention" class="ghost">Review plan</button></div>':'')+
 '<div class="grid-actions">'+actionCard('Start','Getting started','5 min','▷')+actionCard('Focus','Staying on track','Choose time','◎')+actionCard('Switch','Productive mini break','Choose time','⇄')+actionCard('Between','Everyday activities','Choose time','↔')+actionCard('Break','Getting back above the line','5 min','↶')+actionCard('Rest','Taking a conscious pause','15 min','Ⅱ')+actionCard('Reset','Reclaiming the day','','↻',true)+'</div></div>';
}
function horizonIcon(a){const h=a.horizon||'Not specified';return '<svg class="horizon-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" role="img" aria-label="'+h+'"><title>'+h+'</title><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>'+ (a.horizon==='Single Day'?'<path d="m8 15 3 3 5-6"/>':a.horizon==='Multi Day'?'<path d="M7 15h10m-3-3 3 3-3 3"/>':'<path d="M9 14h6m-3 3h.01"/>')+'</svg>';}
function achCard(a,closed=false){
 return '<div class="list-item"><div class="list-row"><span class="list-name">'+horizonIcon(a)+escape(a.description)+'</span><button class="edit-btn" data-action="edit-ach" data-id="'+attr(a.id)+'">'+(closed?'Edit / reopen':'Edit')+'</button></div><div class="ach-meter"><div class="progress-track" role="progressbar" aria-valuenow="'+a.progress+'" aria-valuemax="100" aria-label="Manual progress"><div class="progress-fill" style="width:'+a.progress+'%"></div></div><span>'+a.progress+'%</span></div><div class="detail-meta">Created '+escape(dateOnly(a.createdAt))+' · Updated '+escape(contextTime(a.updatedAt))+(a.completedAt?'<br>Completed '+escape(contextTime(a.completedAt)):'')+'</div></div>';
}
function contextCard(c,content,add,showSuggested){
 return '<section class="context-card '+(showSuggested?'suggested':'')+'"><div class="context-header"><h3>'+c+'</h3>'+(showSuggested?'<span class="context-tag">Suggested now</span>':'')+'</div>'+content+'<button class="ghost" data-action="'+add+'" data-context="'+c+'">+ Add</button></section>';
}
function renderPlan(s){
 const p=plan(),ctx=context(),order=ctx==='Personal'?['Personal','Professional']:CONTEXTS;
 const currentIntention=s.type==='Active'&&s.session.type==='Intention';
 const closed=p.achievements.filter(a=>a.progress===100);
 main.innerHTML='<div class="page-head"><div><p class="eyebrow">Defining intention</p><h1>Plan</h1></div>'+badge()+'</div>'+
 '<div class="card plan-lead"><div><h2>Intention</h2><p>'+(currentIntention?'Review your realizations.':'Review and organize today’s direction.')+'</p></div><button class="primary" '+(currentIntention?'data-view="Control"':'data-action="intention"')+'>'+(currentIntention?'View timer':'Start 15 min')+'</button></div>'+
 '<div class="section-title"><h2>Desired Achievements</h2></div><div class="plan-context">'+order.map(c=>{const a=p.achievements.filter(a=>a.context===c&&a.progress<100);return contextCard(c,a.length?'<div>'+a.map(x=>achCard(x)).join('')+'</div>':'<p class="empty">No open realizations.</p>','add-ach',ctx===c);}).join('')+'</div>'+
 '<div class="section-title"><h2>Daily Recurrence</h2></div><p class="small muted" style="margin-bottom:10px">Productive mini breaks for Switch.</p><div class="plan-context">'+order.map(c=>{const rr=p.recurrences.filter(a=>a.context===c);return contextCard(c,rr.length?'<div>'+rr.map(r=>'<div class="rec-row '+(!r.active?'inactive':'')+'"><div><span class="list-name">'+escape(r.label)+'</span>'+(!r.active?'<p class="detail-meta">Inactive</p>':'')+'</div><button class="edit-btn" data-action="edit-rec" data-id="'+attr(r.id)+'">Edit</button></div>').join('')+'</div>':'<p class="empty">Add activities for this context.</p>','add-rec',ctx===c);}).join('')+'</div>'+
 '<div class="section-title"><h2>Closed</h2><span class="muted small">'+closed.length+' realized</span></div><section class="card closed">'+(closed.length?'<details><summary>View completed realizations</summary>'+closed.slice().sort((a,b)=>b.completedAt-a.completedAt).map(a=>'<div class="small muted" style="margin-top:9px">'+a.context+'</div>'+achCard(a,true)).join('')+'</details>':'<p class="empty">Completed realizations will appear here.</p>')+'</section>'+
 '';
}
function addDetail(obj){historyDetails.push(obj);return historyDetails.length-1;}
function rangeTitle(from,to){
 const d=new Date(+dateFromKey(from)),e=new Date(+dateFromKey(dayOffset(to,-1)));
 return historyMode==='day'?d.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'long',year:'numeric'}):d.toLocaleDateString('en-GB',{day:'numeric',month:'short'})+' – '+e.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
}
function chartDay(key,h,week=false){
 const full=overnight||historyParks.some(p=>localDateKey(p.timestamp)===key&&(p.timestamp<localMinuteOnDay(key,h.settings.reportStart)||p.timestamp>=localMinuteOnDay(key,h.settings.reportEnd)));
 const start=localMinuteOnDay(key,full?0:h.settings.reportStart),end=localMinuteOnDay(key,full?1440:h.settings.reportEnd);
 const width=end-start;if(width<=0)return '';
 const hourCount=full?24:(h.settings.reportEnd-h.settings.reportStart)/60;
 const tickN=6;
 const ticks=Array.from({length:tickN+1},(_,i)=>{const x=start+width*i/tickN;return {p:i/tickN*100,label:i===tickN&&full?'24:00':clockShort(x)};});
 const segs=h.fullRows.filter(x=>x.end>start&&x.start<end).map(s=>{
  const a=Math.max(s.start,start),z=Math.min(s.end,end),l=(a-start)/width*100,w=(z-a)/width*100;
  const detail=addDetail({row:{...s,start:a,end:z},h});
  return '<button class="segment '+s.category+'" style="left:'+l+'%;width:'+w+'%" data-action="history-detail" data-index="'+detail+'" title="'+attr(clockShort(a)+' – '+clockShort(z)+' '+LABELS[s.category])+'" aria-label="'+attr(clockShort(a)+' to '+clockShort(z)+' '+LABELS[s.category])+'"></button>';
 });
 const points=h.points.filter(p=>p.timestamp>=start&&p.timestamp<end).map(p=>'<button class="point-mark" style="left:'+((p.timestamp-start)/width*100)+'%" data-action="history-detail" data-index="'+addDetail({point:p,h})+'" aria-label="'+attr(p.kind+' at '+clockShort(p.timestamp))+'" title="'+attr(p.kind+' '+clockShort(p.timestamp))+'"></button>');
 return '<div class="week-row">'+(week?'<div class="chart-day">'+escape(dateFromKey(key).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'}))+'</div>':'')+'<div class="timeline-chart '+(week?'week-chart':'')+'"><div class="baseline"></div>'+ticks.map(t=>'<div class="gridline" style="left:'+t.p+'%"></div>').join('')+segs.join('')+points.join('')+parkMarkers(start,end)+'</div><div class="axis-labels">'+ticks.map(t=>'<span class="axis-label" style="left:'+t.p+'%">'+t.label+'</span>').join('')+'</div></div>';
}
function recordHTML(entry,h){
 const index=addDetail({...entry,h});
 if(entry.row){
  const r=entry.row;const title=r.type+(r.labelSnapshot&&r.labelSnapshot!==r.type?' · '+r.labelSnapshot:'');
  const note=intervalNote(r,h.eligible),refs=reflectionsForRow(h.reflections,r);
  const marker=[r.plannedMinutes?'Session Check: '+r.checkStatus:'',r.plannedMinutes?'Interruptions: '+(interruptionsBySession.get(r.sessionId)||0):'',refs.length?'Reflection'+(refs.length>1?'s ('+refs.length+')':''):''].filter(Boolean).join(' · ');
  return '<div class="record-wrap"><button class="record" data-action="history-detail" data-index="'+index+'"><span class="dot '+r.category+'"></span><span class="record-content"><span class="rec-name">'+escape(title)+'</span><span class="rec-note">'+escape(note||(refs.length?refs[0].text:LABELS[r.category]+(r.status?' · '+r.status:'')))+'</span>'+(marker?'<span class="record-marker">'+escape(marker)+'</span>':'')+'</span><span class="record-time">'+clockShort(r.start)+'–'+clockShort(r.end)+'<span class="record-dur" style="display:block">'+escape(durationText(r.end-r.start))+'</span></span></button><button class="edit-btn block-edit" data-action="history-edit" data-index="'+index+'" aria-label="Edit '+attr(title)+'">Edit</button></div>';
 }
 if(entry.reflection){const r=entry.reflection,t=r.target;return '<div class="record-wrap"><button class="record" data-action="history-detail" data-index="'+index+'"><span class="dot Point"></span><span class="record-content"><span class="rec-name">Reflection — '+escape(t.blockType)+'</span><span class="rec-note">'+escape(r.text)+'</span><span class="record-marker">Original interval: '+escape(contextTime(t.start))+' – '+escape(contextTime(t.end))+'</span></span></button><button class="edit-btn block-edit" data-action="history-edit" data-index="'+index+'">Edit</button></div>';

 }
 const p=entry.point||entry.change||entry.ignored;
 let name=p.kind,note='';
 if(entry.point){note=p.kind==='Reset'?'Until now: '+p.untilNow+' · From now: '+p.fromNow:p.narrative;}
 if(entry.change){const a=plan().achievements.concat(plan().recurrences).find(a=>a.id===p.entityId);name=p.kind.includes('Achievement')?'Achievement update':'Recurrence update';note=(a?.description||a?.label||'')+' · '+Object.entries(p.patch).map(([k,v])=>k+': '+v+(k==='progress'?'%':'')).join(', ');}
 if(entry.ignored){name='Concurrent event (audit)';note=(p.type||p.kind)+' — not counted';}
 return '<button class="record" data-action="history-detail" data-index="'+index+'"><span class="dot Point"></span><span class="record-content"><span class="rec-name">'+escape(name)+'</span><span class="rec-note">'+escape(note)+'</span></span><span class="record-time">'+clockShort(p.timestamp)+'</span></button>';
}
function renderHistory(){
 historyParks=parkList(evs());
 interruptionsBySession=new Map();
 for(const thought of historyParks)interruptionsBySession.set(thought.sessionId,(interruptionsBySession.get(thought.sessionId)||0)+1);
 historyDetails=[];
 const from=historyMode==='day'?historyDay:weekStart(historyDay),to=dayOffset(from,historyMode==='day'?1:7),h=historyFor(evs(),from,to,Date.now(),overnight);
 const entries=[...h.rows.map(r=>({time:r.start,row:r})),...h.orphanReflections.map(r=>({time:Math.max(h.from,r.target.start),reflection:r})),...h.points.map(p=>({time:p.timestamp,point:p})),...h.ignored.filter(e=>e.timestamp>=h.from&&e.timestamp<h.to).map(e=>({time:e.timestamp,ignored:e})),...evs().filter(e=>e.timestamp>=h.from&&e.timestamp<h.to&&(e.kind.startsWith('Achievement')||e.kind.startsWith('Recurrence'))).map(e=>({time:e.timestamp,change:e}))].sort((a,b)=>a.time-b.time);
 let last='',records='';
 for(const entry of entries){const key=localDateKey(entry.time);if(key!==last&&historyMode==='week'){records+='<p class="day-divider">'+escape(dateFromKey(key).toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'short'}))+'</p>';last=key;}records+=recordHTML(entry,h);}
 const days=Array.from({length:historyMode==='day'?1:7},(_,i)=>dayOffset(from,i));
 main.innerHTML='<div class="page-head"><div><p class="eyebrow">Developing awareness</p><h1>History</h1></div></div><div class="history-tools"><div class="segmented" aria-label="Period"><button class="'+(historyMode==='day'?'selected':'')+'" data-action="history-mode" data-mode="day">Day</button><button class="'+(historyMode==='week'?'selected':'')+'" data-action="history-mode" data-mode="week">Week</button></div><div class="date-nav"><button data-action="date-prev" aria-label="Previous period">‹</button><input id="history-date" type="date" aria-label="Choose date" value="'+historyDay+'" max="'+localDateKey()+'"><button data-action="date-next" '+(dayOffset(from,historyMode==='day'?1:7)>localDateKey()?'disabled':'')+' aria-label="Next period">›</button></div><button class="export-btn" data-action="export">Export '+(historyMode==='day'?'Day':'Week')+'</button></div><div class="history-title"><div><h2>Above &amp; Below the Line</h2><p>'+escape(rangeTitle(from,to))+'</p></div></div><label class="check"><input type="checkbox" id="overnight" '+(overnight?'checked':'')+'> Show full day and include overnight gaps</label><div class="chart-card">'+days.map(key=>chartDay(key,h,historyMode==='week')).join('')+
 '<div class="legend">'+['Productive','Conscious','Neutral','Unintended','Unaccounted'].map(c=>'<span class="key"><i class="dot '+c+'"></i>'+({Neutral:'Cool-off',Unintended:'Unintended (estimated)'}[c]||c)+'</span>').join('')+'<span class="key"><i class="dot Point"></i>Reflection</span><span class="key"><i class="dot" style="background:#ff6868"></i>Mind Park</span></div></div><div class="summary-grid">'+Object.entries(h.totals).map(([c,v])=>'<div class="summary-item"><span class="summary-label"><i class="dot '+c+'"></i>'+({Neutral:'Cool-off',Unintended:'Unintended (est.)'}[c]||c)+'</span><strong class="summary-value">'+escape(durationText(v))+'</strong></div>').join('')+'</div><p class="small muted">Unaccounted is unknown, not necessarily unproductive. Cool-off is neutral; estimates are separate.</p><div class="section-title"><h2>Achievement Progress</h2></div>'+days.filter(d=>d<=localDateKey()).map(d=>'<section class="card"><h3>'+d+'</h3>'+dailyReviewMarkup(d)+reviewButton(d)+'</section>').join('')+''+parkHistory(from,to)+'<div class="section-title"><h2>Chronology</h2></div><div class="history-list">'+(records||'<div class="card"><p class="empty">No entries for this period.</p></div>')+'</div>';
}
function closeDialog(invoke=true){
 if(!dlg.open)return;pinnedDetail=null;const cb=dialogClose;dialogClose=null;dialogHandler=null;dlg.close();if(invoke&&cb)cb();
}
function showDialog(title,body,handler=null,onClose=null){
 dialogHandler=handler;dialogClose=onClose;
 di.innerHTML='<div class="dialog-top"><h2 id="dialog-title">'+escape(title)+'</h2><button class="dialog-close" data-action="dialog-close" aria-label="Close dialog">×</button></div>'+body;
 if(!dlg.open)dlg.showModal();
 // Avoid auto-opening the iPhone keyboard on entry; explicit form action focuses naturally.
 di.querySelector('.dialog-close')?.focus({preventScroll:true});
}
function formMarkup(fields,submit='Save',extra=''){return '<form class="form">'+fields+extra+'<div class="form-error" role="alert"></div><div class="actions"><button type="button" class="ghost" data-action="dialog-close">Cancel</button><button type="submit" class="primary">'+submit+'</button></div></form>';}
const field=(label,inside,help='')=>'<label class="field">'+escape(label)+inside+(help?'<span class="help">'+escape(help)+'</span>':'')+'</label>';
const inputText=(name,val='',attrs='')=>'<input type="text" name="'+name+'" value="'+attr(val)+'" '+attrs+'>';
const textarea=(name,val='',attrs='')=>'<textarea name="'+name+'" '+attrs+'>'+escape(val)+'</textarea>';
const contextSelect=c=>'<select name="context">'+CONTEXTS.map(x=>'<option '+(x===c?'selected':'')+'>'+x+'</option>').join('')+'</select>';
async function commit(kind,fields,at=Date.now()){state=await append(kind,fields,at);render();return state;}
async function commitMany(entries){if(!entries.length)return state;state=await appendMany(entries);render();return state;}
async function beginSession(type,fields={},minutes=FIXED[type]){
 establishAudio();
 const current=getState();let labelSnapshot=type;
 if(type==='Start'||type==='Focus'){
  const ent=plan().achievements.find(e=>e.id===fields.achievementId&&e.progress<100);if(!ent)throw new Error('Choose an open realization.');
  fields={achievementId:ent.id,context:ent.context};labelSnapshot=ent.description;
 }
 if(type==='Switch'){
  const ent=plan().recurrences.find(e=>e.id===fields.recurrenceId&&e.active);if(!ent)throw new Error('Choose an active recurrent activity.');
  const source=current.session?.type==='Start'||current.session?.type==='Focus'?current.session.achievementId:current.session?.sourceAchievementId;
  fields={recurrenceId:ent.id,context:ent.context,...(source?{sourceAchievementId:source,sourceAchievementLabel:plan().achievements.find(a=>a.id===source)?.description||current.session?.labelSnapshot||source}:{})};labelSnapshot=ent.label;
 }
 if(type==='Between'){labelSnapshot=String(fields.label||'').trim()||'Between';fields={};}
 if(type==='Break'){
  const chosen=EXERCISES[Math.floor(crypto.getRandomValues(new Uint32Array(1))[0]/4294967296*EXERCISES.length)];
  fields={...fields,exerciseId:chosen.id};labelSnapshot='Break';
 }
 if(!minutesValid(minutes))throw new Error('Choose a duration from 1 to 1440 whole minutes.');
 await commit('SessionStarted',{sessionId:crypto.randomUUID(),type,labelSnapshot,plannedMinutes:minutes,...fields});
 closeDialog(false);setView(type==='Intention'?'Plan':'Control');
}
function selectedContext(){const c=context();return CONTEXTS.includes(c)?c:'Personal';}
function openEditAchievement(id,category=selectedContext(),after=null,origin=null){
 const a=plan().achievements.find(e=>e.id===id);
 showDialog(a?'Edit realization':'Add realization',formMarkup(
 field('Realization',textarea('description',a?.description||origin?.title?.slice(0,2000)||'','required maxlength="2000" placeholder="What do I want to achieve?"'))+
 field('Context',contextSelect(a?.context||category))+
 field('Time horizon','<select name="horizon" required><option value="" '+(!a?.horizon?'selected':'')+'>Choose horizon</option>'+['Single Day','Multi Day'].map(h=>'<option '+(a?.horizon===h?'selected':'')+'>'+h+'</option>').join('')+'</select>')+
 field('Progress (%)','<div class="form-grid"><input id="progress-range" type="range" min="0" max="100" step="1" value="'+(a?.progress??0)+'" aria-label="Progress slider"><input id="progress-number" type="number" name="progress" min="0" max="100" step="1" value="'+(a?.progress??0)+'" required></div>','100% moves the realization to Closed.'),a?'Save changes':'Add realization'),async fd=>{
  const description=String(fd.get('description')).trim(),c=String(fd.get('context')),progress=Number(fd.get('progress'));
  if(!description)throw new Error('Enter a realization.');
  const horizon=String(fd.get('horizon')||'');if(!['Single Day','Multi Day'].includes(horizon))throw new Error('Choose a time horizon.');
  const patch={description,context:c,progress,horizon},entityId=a?.id||crypto.randomUUID();
  await saveEntity(a?'AchievementUpdated':'AchievementCreated',entityId,patch,origin);closeDialog(false);toast(progress===100?'Realization completed.':'Realization saved.');
  if(after)after(entityId);
 });
 $('#progress-range').addEventListener('input',e=>$('#progress-number').value=e.target.value);
 $('#progress-number').addEventListener('input',e=>$('#progress-range').value=e.target.value);
}
function openEditRecurrence(id,category=selectedContext(),after=null,origin=null){
 const r=plan().recurrences.find(e=>e.id===id);
 showDialog(r?'Edit activity':'Add recurrent activity',formMarkup(
 field('Activity',textarea('label',r?.label||origin?.title?.slice(0,1000)||'','required maxlength="1000" placeholder="e.g. Mail Action"'))+
 field('Context',contextSelect(r?.context||category))+
 '<label class="check"><input type="checkbox" name="active" '+(r?.active!==false?'checked':'')+'> Active for Switch</label>',r?'Save changes':'Add activity'),async fd=>{
  const label=String(fd.get('label')).trim();if(!label)throw new Error('Enter an activity.');
  const entityId=r?.id||crypto.randomUUID();
  await saveEntity(r?'RecurrenceUpdated':'RecurrenceCreated',entityId,{label,context:String(fd.get('context')),active:fd.has('active')},origin);closeDialog(false);toast('Recurrent activity saved.');if(after)after(entityId);
 });
}
function groupedOptions(items,isRec,id){
 const ctx=context(),order=ctx==='Personal'?['Personal','Professional']:CONTEXTS;
 const preferred=items.find(a=>a.id===id)||items.find(a=>a.context===ctx)||items[0];
 return order.map(c=>{
  const group=items.filter(a=>a.context===c);return group.length?'<optgroup label="'+c+(ctx===c?' · suggested':'')+'">'+group.map(a=>'<option value="'+attr(a.id)+'" '+(a.id===preferred?.id?'selected':'')+'>'+escape(isRec?a.label:(a.horizon==='Single Day'?'▣ Single Day · ':a.horizon==='Multi Day'?'▤ Multi Day · ':'□ Not specified · ')+a.description+' — '+a.progress+'%')+'</option>').join('')+'</optgroup>':'';
 }).join('');
}
function durationField(type){
 const values=type==='Focus'?[15,25,45,60,90]:type==='Between'?[5,15,30,60,120]:[5,10,15,20];
 return field('Duration','<select name="duration" id="duration-choice">'+values.map(x=>'<option value="'+x+'" '+(x===(type==='Focus'?25:type==='Between'?30:15)?'selected':'')+'>'+x+' minutes</option>').join('')+'<option value="custom">Custom</option></select>')+'<div id="custom-duration" hidden>'+field('Custom minutes','<input type="number" name="customMinutes" min="1" max="1440" step="1" value="30">')+'</div>';
}
function chooseWork(type,preselected=null){
 const pending=fastList(evs()).find(x=>x.fastId===preselected);
 if(pending)return fastEntry(type,pending);
 const isRec=type==='Switch',items=isRec?plan().recurrences.filter(x=>x.active):plan().achievements.filter(x=>x.progress<100);
 const fastButton='<button type="button" class="secondary fast" data-action="fast" data-type="'+type+'">+ Fast Entry</button>';
 if(!items.length){
  showDialog(type,fastButton+'<p>'+(isRec?'Add a recurrent activity to start a productive mini break.':'Add an open realization to begin.')+'</p><div class="actions"><button class="primary" data-action="'+(isRec?'new-rec-for':'new-ach-for')+'" data-type="'+type+'">+ Add '+(isRec?'activity':'realization')+'</button></div>');
  return;
 }
 const source=type==='Switch'&&getState().session;const note=type==='Switch'&&source?.achievementId?'<p>Temporarily switch away from '+escape(source.labelSnapshot)+'.</p>':'';
 showDialog(type,note+fastButton+formMarkup(field(isRec?'Recurrent activity':'Desired achievement','<select name="entity" required>'+groupedOptions(items,isRec,preselected)+'</select>')+
 (type==='Start'?'<p class="small muted">Just five minutes. No result is required.</p>':durationField(type)),'Begin '+type),async fd=>{
  const id=String(fd.get('entity')),minutes=type==='Start'?5:fd.get('duration')==='custom'?Number(fd.get('customMinutes')):Number(fd.get('duration'));
  await beginSession(type,isRec?{recurrenceId:id}:{achievementId:id},minutes);
 });
 const c=$('#duration-choice');if(c)c.addEventListener('change',()=>$('#custom-duration').hidden=c.value!=='custom');
}
function openBetween(){
 showDialog('Between',formMarkup(field('Activity (optional)',textarea('label','','maxlength="2000" placeholder="e.g. Gym end to end"'))+durationField('Between'),'Begin Between'),async fd=>{
  const minutes=fd.get('duration')==='custom'?Number(fd.get('customMinutes')):Number(fd.get('duration'));
  await beginSession('Between',{label:String(fd.get('label')||'')},minutes);
 });
 const c=$('#duration-choice');if(c)c.addEventListener('change',()=>$('#custom-duration').hidden=c.value!=='custom');
}
function openBreak(){
 showDialog('Getting Back Above the Line',formMarkup(field('What am I interrupting?',textarea('breakText','','required maxlength="10000" placeholder="Describe the behavior in your own words."'))+
 field('How long? (optional)','<select name="estimate" id="estimate-choice"><option value="">Not estimated</option><option value="5">5 min</option><option value="15">15 min</option><option value="30">30 min</option><option value="60">60 min</option><option value="custom">Custom</option></select>','Only previously unaccounted time can be reclassified.')+
 '<div id="estimate-custom" hidden>'+field('Estimated minutes','<input type="number" name="estimateCustom" min="1" max="1440" step="1" value="10">')+'</div><p class="small muted">One exercise is selected at random for five minutes. Adapt it safely to your surroundings.</p>','Begin Break'),async fd=>{
 const breakText=String(fd.get('breakText')).trim();if(!breakText)throw new Error('Write what you are interrupting.');
 const e=fd.get('estimate'),estimateMinutes=e==='custom'?Number(fd.get('estimateCustom')):e?Number(e):null;
 if(estimateMinutes!==null&&!minutesValid(estimateMinutes))throw new Error('Enter a valid whole-minute estimate.');
 await beginSession('Break',{breakText,estimateMinutes},5);
 });
 $('#estimate-choice').addEventListener('change',e=>$('#estimate-custom').hidden=e.target.value!=='custom');
}
function dailyReviewMarkup(day){
 const rows=achievementDay(evs(),day);const summary='<p class="small muted">'+rows.filter(a=>a.status==='Completed').length+' completed · '+rows.filter(a=>a.status==='Progressed').length+' progressed · '+rows.filter(a=>a.horizon==='Single Day'&&a.progress<100).length+' Single Day open</p>';return summary+(['Completed','Progressed','Revised','No progress'].map(status=>{const group=rows.filter(a=>a.status===status);return group.length?'<h3>'+status+'</h3>'+group.map(a=>'<div class="list-item"><div class="list-name">'+horizonIcon(a)+escape(a.description)+'</div><button class="edit-btn" data-action="goal-note" data-day="'+day+'" data-id="'+attr(a.id)+'">Edit reflection</button><p class="small muted">'+a.previous+'% → '+a.progress+'% · '+a.days+' calendar day(s) · Focus today '+escape(durationText(a.dailyFocusMs))+'</p><div class="progress-track daily-progress"><div class="progress-fill" style="width:'+a.progress+'%"></div></div><p class="small muted">Created '+escape(localDateKey(a.createdAt))+(a.completedAt?' · Completed '+escape(localDateKey(a.completedAt)):'')+' · Total Focus '+escape(durationText(a.focusMs))+' / '+a.focusCount+' sessions · '+a.progressDays+' progress days</p>'+(a.reflection?'<p class="detail-text">'+escape(a.reflection)+'</p>':'')+'</div>').join(''):'';}).join('')||'<p class="empty">No achievements for this day.</p>');
}
function openReflection(type){
 showDialog('Reset',formMarkup(field('Until now',textarea('untilNow','','required maxlength="20000"'))+field('From now',textarea('fromNow','','required maxlength="20000"'))),async fd=>{
  const untilNow=String(fd.get('untilNow')).trim(),fromNow=String(fd.get('fromNow')).trim();
  if(!untilNow||!fromNow)throw new Error('Enter your reflection.');
  await commit('Reset',{untilNow,fromNow});closeDialog(false);setView('Control');
 });
}
function checkOptions(current='Unverified',required=false){
 return '<select name="checkStatus" '+(required?'required':'')+'>'+(current==='Unverified'?'<option value="" selected>'+(required?'Choose a response':'Unverified')+'</option>':'')+CHECK_STATUSES.map(x=>'<option '+(x===current?'selected':'')+'>'+x+'</option>').join('')+'</select>';
}
function currentPending(s=getState()){return pendingChecks(s.projection).filter(x=>!locallyDeferred.has(x.sessionId));}
function noteEvent(target,text,reflectionId=crypto.randomUUID()){return {kind:'BlockReflected',fields:{target,reflectionId,text}};}
async function deferChecks(ids){
 const distinct=[...new Set(ids)];for(const id of distinct)locallyDeferred.add(id);
 if(!distinct.length)return;
 promptIds=[];closeDialog(false);
 try{await commitMany(distinct.map(sessionId=>({kind:'SessionCheckDeferred',fields:{sessionId}})));toast('Session Check deferred to History.');}
 catch(e){for(const id of distinct)locallyDeferred.delete(id);toast(errorMessage(e),true);}
}
function openSessionCheck(session,remaining){
 const count=remaining.length;
 promptIds=remaining.map(x=>x.sessionId);
 const fields='<p class="check-session-title">'+escape(session.type)+(session.labelSnapshot!==session.type?' — '+escape(session.labelSnapshot):'')+'</p>'+
 '<div class="detail-grid"><div><span>Planned</span>'+session.plannedMinutes+' min</div><div><span>Actual</span>'+escape(durationText(session.effectiveMs))+'</div></div>'+
 field('Did you stay on track?',checkOptions('Unverified',true))+
 field(session.type==='Rest'?'What did I do? (Reflection, optional)':'Reflection (optional)',textarea('reflection','','maxlength="20000" placeholder="Reflect freely."'));
 showDialog('Session Check','<form class="form">'+fields+(count>1?'<p class="small muted">'+count+' sessions awaiting confirmation.</p>':'')+
 '<div class="form-error" role="alert"></div><div class="actions"><button type="button" class="ghost" data-action="defer-check">Later</button>'+(count>1?'<button type="button" class="ghost" data-action="defer-check-all">Later all</button>':'')+'<button type="submit" class="primary">Save</button></div></form>',async fd=>{
  const checkStatus=String(fd.get('checkStatus')||''),text=String(fd.get('reflection')||'').trim();
  if(!CHECK_STATUSES.includes(checkStatus))throw new Error('Choose a response or Later.');
  const latest=projectSessions(evs()).sessions.find(x=>x.sessionId===session.sessionId)||session;
  const entries=[{kind:'SessionChecked',fields:{sessionId:session.sessionId,checkStatus}}];if(text)entries.push(noteEvent(reflectionTarget(latest),text));
  await commitMany(entries);promptIds=[];closeDialog(false);toast('Session Check saved.');
 },()=>{deferChecks([session.sessionId]);});
}
function choose(type){
 if(type==='Intention')return beginSession('Intention');
 if(['Start','Focus','Switch'].includes(type))return chooseWork(type);
 if(type==='Between')return openBetween();
 if(type==='Break')return openBreak();
 if(type==='Rest')return beginSession('Rest');
 if(type==='Reset')return openReflection(type);
}
function openActivityMenu(){
 showDialog('Choose an activity','<div class="dialog-list">'+['Start','Focus','Switch','Between','Break','Rest','Reset','Intention'].map(t=>'<button data-action="choose" data-type="'+t+'">'+t+' <span class="muted">›</span></button>').join('')+'</div>');
}
function blockTitle(r){return r.type+(r.labelSnapshot&&r.labelSnapshot!==r.type?' · '+r.labelSnapshot:'');}
function detailsMarkup(r,h){
 const details=[['Category',LABELS[r.category]],['Included time',durationText(r.end-r.start)],['From',contextTime(r.start)],['To',contextTime(r.end)]];
 if(r.plannedMinutes)details.push(['Interruptions',String(parkList(evs()).filter(p=>p.sessionId===r.sessionId).length)]);
 if(r.plannedMinutes)details.push(['Planned',r.plannedMinutes+' min'],['Status',r.status],['Effective session',durationText(r.effectiveMs??r.end-r.start)],['Session Check',r.checkStatus]);
 if(r.context)details.push(['Context',r.context]);const note=intervalNote(r,h.eligible);
 return '<div class="detail-grid">'+details.map(([k,v])=>'<div><span>'+escape(k)+'</span>'+escape(v)+'</div>').join('')+'</div>'+(note?'<p class="detail-text">'+escape(note)+'</p>':'');
}
function noteMarkup(ref,index){
 const t=ref.target;return '<div class="reflection-entry"><div class="detail-meta">'+escape(t.blockType+' · '+contextTime(t.start)+' – '+contextTime(t.end))+'<br>Updated '+escape(contextTime(ref.updatedAt))+'</div><p class="detail-text">'+escape(ref.text)+'</p><button class="edit-btn" data-action="edit-note" data-index="'+index+'" data-ref="'+attr(ref.reflectionId)+'">Edit reflection</button></div>';
}
function openDetail(index){
 const e=historyDetails[index];if(!e)return;const h=e.h;pinnedDetail={index,entry:e};
 if(e.row){
  const r=e.row,refs=reflectionsForRow(h.reflections,r);
  showDialog(blockTitle(r),detailsMarkup(r,h)+refs.map(ref=>noteMarkup(ref,index)).join('')+
   '<div class="actions"><button class="primary" data-action="history-edit" data-index="'+index+'">Edit</button>'+(refs.length?'<button class="ghost" data-action="new-note" data-index="'+index+'">Add reflection</button>':'')+'</div>');
 }else if(e.reflection){
  showDialog('Reflection',noteMarkup(e.reflection,index));
 }else{
  const p=e.point||e.change||e.ignored;let note=e.point?(p.kind==='Reset'?'Until now\n'+p.untilNow+'\n\nFrom now\n'+p.fromNow:p.narrative):e.change?Object.entries(p.patch).map(([k,v])=>k+': '+v+(k==='progress'?'%':'')).join('\n'):('Concurrent '+(p.type||p.kind)+' retained in audit, not counted in timeline.');
  showDialog(p.kind,'<p>'+escape(contextTime(p.timestamp))+'</p><div class="detail-text">'+escape(note)+'</div>');
 }
}
function openBlockEditor(index,refId=null,newNote=false){
 const e=dlg.open&&pinnedDetail?.index===index?pinnedDetail.entry:historyDetails[index];if(!e||!e.row&&!e.reflection)return;
 // Capture stable data, not the changing visual row index; renders may occur while the editor is open.
 const row=e.row,initial=e.reflection||(!newNote&&row?reflectionsForRow(e.h.reflections,row).find(x=>refId?x.reflectionId===refId:true):null);
 const refs=projectReflections(evs(),projectSessions(evs()).sessions),ref=initial?(refs.find(x=>x.reflectionId===initial.reflectionId)||initial):null;
 const baseTarget=ref?.target||reflectionTarget(row);
 const canCheck=!!row?.plannedMinutes&&row.status!=='Active';
 const isLiveGap=row?.type==='Unaccounted'&&row.end===e.h.to;
 const oldCheck=canCheck?(projectSessions(evs()).sessions.find(x=>x.sessionId===row.sessionId)?.checkStatus||'Unverified'):null;
 const textField=field('Reflection (optional)',textarea('reflection',ref?.text||'','maxlength="20000" placeholder="What did I notice during this time?"'));
 const title=row?blockTitle(row):'Reflection';
 const info=row?detailsMarkup(row,e.h):'<p>'+escape(baseTarget.blockType+' · '+contextTime(baseTarget.start)+' – '+contextTime(baseTarget.end))+'</p>';
 // Existing reflection can be cleared intentionally; prior versions remain in encrypted audit.
 showDialog('Edit — '+title,info+formMarkup((canCheck?field('Session Check',checkOptions(oldCheck)):'')+textField,'Save changes'),async fd=>{
  const text=String(fd.get('reflection')||'').trim(),checkStatus=String(fd.get('checkStatus')||'');
  const entries=[];
  if(canCheck&&CHECK_STATUSES.includes(checkStatus)&&checkStatus!==oldCheck)entries.push({kind:'SessionChecked',fields:{sessionId:row.sessionId,checkStatus}});
  if((ref&&text!==ref.text)||(!ref&&text)){
   let target=baseTarget;
   if(!ref&&isLiveGap){
    const current=getState(),now=Date.now();
    if(current.type==='Unaccounted'&&current.unaccountedSince<=row.start)target={...baseTarget,end:Math.max(baseTarget.end,Math.min(now,+dateFromKey(dayOffset(localDateKey(row.start),1)),overnight?Infinity:localMinuteOnDay(localDateKey(row.start),e.h.settings.reportEnd)))};
   }
   entries.push(noteEvent(target,text,ref?.reflectionId||crypto.randomUUID()));
  }
  await commitMany(entries);closeDialog(false);toast(entries.length?'Changes saved.':'No changes.');
 });
}
function openMenu(){
 const result=lastSyncMessage||state.lastSyncResult||'',error=lastSyncError||state.lastSyncError||'';
 showDialog('Mind Focus','<p class="small muted">'+escape(state.lastSync?'Last sync '+contextTime(state.lastSync):'Not yet synchronized')+'</p>'+(result?'<p class="small muted">Last result: '+escape(result)+'</p>':'')+(error?'<p class="warning">'+escape(error)+'</p>':'')+'<div class="dialog-list"><button data-action="sync" '+(syncing?'disabled':'')+'>'+(syncing?'Syncing…':'Sync')+' <span class="muted">↻</span></button><button data-action="settings">Settings <span class="muted">›</span></button><button data-action="sync-settings">Sync configuration <span class="muted">›</span></button><button data-action="backup-export">Encrypted backup <span class="muted">›</span></button><button data-action="backup-restore">Restore backup <span class="muted">›</span></button>'+(credentials?'<button data-action="lock">Lock sync credentials</button>':'')+'<button data-action="about">About <span class="muted">v2.0</span></button></div>');
}
let interruptionsBySession=new Map(),historyParks=[],parkFilter='All',parkAll=false,anchorSecond=-1,liveAnchor=null;
const button2=(action,label,id='',cls='ghost')=>'<button type="button" class="'+cls+'" data-action="'+action+'" data-id="'+attr(id)+'">'+escape(label)+'</button>';
const select2=(name,values,current)=>'<select name="'+name+'">'+values.map(v=>'<option value="'+attr(v)+'" '+(current===v?'selected':'')+'>'+escape(v||'Not specified')+'</option>').join('')+'</select>';
function renderAnchor(s){
 const a=liveAnchor=anchorFor(evs(),localDateKey(),Date.now(),s.projection.sessions);
 const root=$('#anchor-strip');
 root.innerHTML=a?'<button data-action="anchor" class="anchor-mini" title="Edit anchor"><span>'+escape(a.goal.description)+' · '+a.goal.progress+'%</span><b id="anchor-elapsed"></b><i class="progress-track"><i id="mini-fill" class="progress-fill"></i></i><i class="progress-track"><i class="progress-fill" style="width:'+a.goal.progress+'%"></i></i></button>':
  (view==='Control'?button2('anchor','Choose anchor','','ghost'):'');
 if(view==='Plan')main.innerHTML='<div class="daily-set"><strong>Today’s anchor</strong>'+button2('anchor',a?'Edit anchor':'Choose anchor')+'</div>'+main.innerHTML;
 refreshAnchor(s);
}
function refreshAnchor(s){
 anchorSecond=Math.floor(Date.now()/1000);
 if(!liveAnchor)return;
 const a=liveAnchor;
 const start=+dateFromKey(localDateKey()),end=Date.now();
 const total=s.projection.sessions.reduce((n,x)=>x.achievementId===a.goal.id&&['Start','Focus'].includes(x.type)?n+Math.max(0,Math.min(end,x.end)-Math.max(start,x.start)):n,0);
 a.elapsed=total;a.percent=Math.floor(100*total/(a.minutes*MIN));
 const time=timerText(a.elapsed,false)+' / '+a.minutes+' min';
 $('#anchor-elapsed').textContent=time;
 $('#mini-fill').style.width=Math.min(100,a.percent)+'%';
}
function editAnchor(){
 const day=localDateKey(),a=anchorFor(evs(),day),goals=plan().achievements.filter(x=>x.progress<100||x.id===a?.goal.id);
 const reconnect=a&&a.goal.progress<100&&getState().type!=='Active'
  ?button2('reconnect','Reconnect · 5 min','','secondary'):'';
 showDialog('Today’s anchor · '+day,formMarkup(field('Achievement','<select name="goalId"><option value="">No anchor</option>'+goals.map(x=>'<option value="'+attr(x.id)+'" '+(x.id===a?.goal.id?'selected':'')+'>'+escape(x.description)+' · '+x.context+'</option>').join('')+'</select>')+field('Daily time commitment (minutes)','<input type="number" name="minutes" min="1" max="1440" required value="'+(a?.minutes||60)+'">','Actual Start and Focus time for this achievement today.'),'Save',reconnect),async fd=>{
  if(day!==localDateKey())throw new Error('The day changed. Reopen Anchor.');
  const goalId=fd.get('goalId')||null;
  if(goalId&&!goals.some(x=>x.id===goalId))throw new Error('Choose a listed achievement.');
  await commit('AnchorSet',{day,goalId,minutes:Number(fd.get('minutes'))});closeDialog(false);
 });
}
function fastEntry(type,pending=null){
 const input=pending?'<p>'+escape(pending.title)+'</p>':field('Title',textarea('title','','required maxlength="1000" rows="2" placeholder="What will I work on?"'));
 showDialog(type+' · Fast Entry',formMarkup(input+(type==='Start'?'<p>5 min</p>':durationField(type)),'Begin '+type),async fd=>{
  const title=pending?.title||String(fd.get('title')||'').trim();
  if(!title)throw new Error('Enter a title.');
  const plannedMinutes=type==='Start'?5:fd.get('duration')==='custom'?Number(fd.get('customMinutes')):Number(fd.get('duration'));
  if(!minutesValid(plannedMinutes))throw new Error('Enter 1 to 1440 whole minutes.');
  const fastId=pending?.fastId||crypto.randomUUID();
  await commitMany([...(pending?[]:[{kind:'FastAdded',fields:{fastId,title}}]),{kind:'SessionStarted',fields:{fastId,sessionId:crypto.randomUUID(),type,plannedMinutes,labelSnapshot:title}}]);
  closeDialog(false);setView('Control');
 });
 $('#duration-choice')?.addEventListener('change',e=>$('#custom-duration').hidden=e.target.value!=='custom');
 di.querySelector('textarea')?.focus();
}
function renderInbox(){
 const items=fastList(evs());
 if(items.length)main.innerHTML='<section class="card"><h2>Fast Entry</h2>'+items.map(x=>'<div class="pair"><span>'+escape(x.title)+'</span>'+button2('classify','Edit',x.fastId)+'</div>').join('')+'</section>'+main.innerHTML;
}
function classify(id){
 const item=fastList(evs()).find(x=>x.fastId===id);if(!item)return;
 chooseEntity({title:item.title,id});
}
function chooseEntity(origin){
 showDialog('Add to Plan','<p class="park-text">'+escape(origin.title)+'</p><div class="actions">'+['Achievement','Recurrence'].map(k=>'<button class="secondary" type="button" data-action="class-kind" data-kind="'+k+'">'+k+'</button>').join('')+'</div>',null,origin.back);
 di.querySelectorAll?.('[data-action="class-kind"]').forEach(b=>b.onclick=()=>{
  const edit=b.dataset.kind==='Achievement'?openEditAchievement:openEditRecurrence;
  edit(null,origin.context||selectedContext(),null,origin);
  dialogClose=origin.back||null;
 });
}
async function saveEntity(kind,id,patch,origin){
 if(!origin)return commit(kind,{entityId:id,patch});
 const entityId=origin.id;
 if(plan().achievements.concat(plan().recurrences).some(a=>a.id===entityId))throw new Error('Already added. Reopen Plan.');
 const list=[{kind,fields:{entityId,patch}}];
 if(origin.park){
  if(parkList(evs()).find(x=>x.parkId===origin.park.parkId)?.status!=='Open')throw new Error('This thought has already been processed.');
  list.push({kind:'ParkReviewed',fields:{...origin.park,context:patch.context,result:'Transferred',linkId:entityId,linkType:kind.startsWith('Achievement')?'Achievement':'Recurrence'}});
 }
 await commitMany(list);
}
function capturePark(){
 const at=Date.now(),s=currentState(evs(),at);if(s.type!=='Active')return;
 const a=s.session;
 showDialog('Mind Park','<form class="form"><p class="small muted">'+clock(at)+' · '+escape(a.type)+' · '+escape(a.labelSnapshot)+'</p>'+
 textarea('thought','','aria-label="Thought" required maxlength="20000" placeholder="What caught my attention?"')+
 '<div class="form-error" role="alert"></div><div class="park-pair"><button type="submit" class="negative" name="polarity" value="Negative">− Negative</button><button type="submit" class="positive" name="polarity" value="Positive">+ Positive</button></div><button type="button" data-action="dialog-close" class="ghost">Cancel</button></form>',async fd=>{
  const text=String(fd.get('thought')||'').trim(),polarity=fd.get('polarity');
  if(!text||!['Negative','Positive'].includes(polarity))throw new Error('Write the thought and select its polarity.');
  await commit('ParkCaptured',{parkId:crypto.randomUUID(),sessionId:a.sessionId,type:a.type,labelSnapshot:a.labelSnapshot,sessionStart:a.start,polarity,text,context:a.context||'',projectId:a.achievementId||a.recurrenceId||a.fastId||null},at);
  closeDialog(false);toast('Thought saved.');
 });
 di.querySelector('textarea')?.focus();
}
const parkTime=p=>clock(p.timestamp)+' · '+p.type+' · '+timerText(p.timestamp-p.sessionStart,false)+' elapsed';
function parkMarkers(start,end){
 return historyParks.filter(p=>p.timestamp>=start&&p.timestamp<end).map(p=>'<button class="interrupt" style="left:'+100*(p.timestamp-start)/(end-start)+'%" data-action="edit-park" data-id="'+attr(p.parkId)+'" title="Mind Park · '+clock(p.timestamp)+'" aria-label="Mind Park '+clock(p.timestamp)+'"></button>').join('');
}
function parkHistory(from,to){
 const period=historyParks.filter(p=>localDateKey(p.timestamp)>=from&&localDateKey(p.timestamp)<to);
 const filtered=(parkAll?historyParks:period).filter(p=>parkFilter==='All'||p.status===parkFilter).reverse();
 const count=fn=>period.filter(fn).length;
 const noiseClosed=historyParks.filter(p=>p.resolution==='Noise'&&localDateKey(p.closed)>=from&&localDateKey(p.closed)<to).length;
 return '<div class="section-title"><h2>Mind Park</h2></div><section class="card"><h3>Interruptions · '+period.length+' this '+historyMode+'</h3><p class="small muted">Positive '+count(x=>x.polarity==='Positive')+' · Negative '+count(x=>x.polarity==='Negative')+'</p><p class="small muted">Noise closed during this period · '+noiseClosed+'</p><p class="small muted">Outcomes of thoughts captured in this period · Noise '+count(x=>x.resolution==='Noise')+' · Direct '+count(x=>x.resolution==='Resolved directly')+' · Action '+count(x=>x.resolution==='Action completed')+'</p><div class="park-filters">'+['All','Open','Closed','Transferred'].map(k=>'<button class="'+(k===parkFilter?'secondary':'ghost')+'" aria-pressed="'+(k===parkFilter)+'" data-action="filter-park" data-filter="'+k+'">'+k+'</button>').join('')+'</div><label class="check"><input type="checkbox" id="park-all" '+(parkAll?'checked':'')+'> Browse all dates</label>'+
 filtered.map(p=>'<button class="park-row" data-action="edit-park" data-id="'+attr(p.parkId)+'"><small>'+localDateKey(p.timestamp)+' · '+parkTime(p)+'</small><span>'+escape(p.text)+'</span><small>'+p.polarity+' · '+p.status+(p.resolution?' · '+p.resolution:'')+(p.context?' · '+p.context:'')+'</small></button>').join('')+(filtered.length?'':'<p class="empty">No thoughts in this selection.</p>')+'</section>';
}
function editPark(id,draft=null){
 const p=parkList(evs()).find(x=>x.parkId===id);if(!p)return;
 const linked=p.linkId&&plan().achievements.concat(plan().recurrences).find(a=>a.id===p.linkId);
 const goals=plan().achievements.filter(x=>x.progress<100);
 const available=plan().recurrences.filter(x=>x.active);
 const group=(title,items)=>items.length?'<optgroup label="'+title+'">'+items.map(item=>
  '<option value="'+attr(title+':'+item.id)+'">'+escape(item.description||item.label)+' · '+escape(item.context)+'</option>'
 ).join('')+'</optgroup>':'';
 const picker=goals.length||available.length?field('Or link an existing item',
  '<select name="existing"><option value="">Select achievement or recurrence</option>'+
  group('Achievement',goals)+group('Recurrence',available)+'</select>')+
  '<button class="ghost" type="submit" name="result" value="Link">Link to Plan</button>':'';

 const info='<p class="small muted">'+localDateKey(p.timestamp)+' · '+parkTime(p)+'</p><p>'+escape(p.labelSnapshot)+' · '+p.polarity+'</p><p class="park-text">'+escape(p.text)+'</p><p>'+p.status+(p.resolution?' · '+p.resolution:'')+(p.closed?' · '+contextTime(p.closed):'')+'</p>';
 const choices=p.status==='Open'?'<div class="park-pair"><button class="secondary" type="submit" name="result" value="Noise">Noise</button><button class="secondary" type="submit" name="result" value="Resolved directly">Resolved directly</button></div><button class="secondary" type="submit" name="result" value="Plan">Add to Plan</button>'+
 picker:p.status==='Transferred'&&p.linkType==='Achievement'?'<button type="submit" name="result" value="Resolved directly" class="secondary">Resolved directly</button>':'';
 const linkButton=linked?button2('link-plan','Open in Plan · '+(linked.description||linked.label),linked.id):'';
 showDialog('Mind Park',info+formMarkup(field('Context',select2('context',['',...CONTEXTS],draft?.context??p.context))+field('Remark (optional)',textarea('note',draft?.note??p.note,'maxlength="20000"')), 'Save',choices+linkButton),async fd=>{
  const result=fd.get('result')||'Open',fields={parkId:id,context:String(fd.get('context')||''),note:String(fd.get('note')||'').trim(),result};
  if(result==='Plan')return chooseEntity({title:p.text,context:fields.context,id:'park-'+id,park:fields,back:()=>editPark(id,fields)});
  if(result==='Link'){
   const key=fd.get('existing');
   const goal=goals.find(x=>'Achievement:'+x.id===key);
   const item=goal||available.find(x=>'Recurrence:'+x.id===key);
   if(!item)throw new Error('Select an achievement or recurrence.');
   Object.assign(fields,{result:'Transferred',linkId:item.id,linkType:goal?'Achievement':'Recurrence',context:fields.context||item.context});
  }
  await commit('ParkReviewed',fields);closeDialog(false);
 });
}
function linkPlan(id){
 const a=plan().achievements.find(x=>x.id===id);
 if(a)return openEditAchievement(id);
 if(plan().recurrences.some(r=>r.id===id))return openEditRecurrence(id);
 toast('This link is unavailable. Sync both devices and try again.',true);
}
function reviewButton(day){
 const body=dayNote(evs(),day);
 return (body?'<p class="park-text">'+escape(body)+'</p>':'')+(day<localDateKey()?'<button class="ghost" data-action="daily-review" data-day="'+day+'">Edit reflections</button>':'<p class="small muted">Daily reflection opens after midnight.</p>');
}
function openDailyReview(day){
 if(day>=localDateKey())return;
 showDialog('Daily reflection · '+day,formMarkup('<ol class="guide"><li>What did I achieve today and what helped me?</li><li>How did I feel before I started, and what changed once I began?</li><li>What first step do I want to take tomorrow?</li></ol>'+textarea('text',dayNote(evs(),day),'aria-label="Daily reflection" maxlength="20000"')),async fd=>{
  await commit('DayReflected',{day,text:String(fd.get('text')||'')});closeDialog(false);
 });
}
function editGoalNote(day,id){
 const a=achievementDay(evs(),day).find(x=>x.id===id);if(!a)return;
 showDialog(a.description+' · '+day,formMarkup(field('Reflection',textarea('text',a.reflection,'maxlength="20000"'))),async fd=>{
  await commit('DailyAchievementReflected',{day,achievementId:id,text:String(fd.get('text')||'')});closeDialog(false);
 });
}

function openSettings(){
 const s=plan().settings, tf=(k,l)=>field(l,'<input type="time" required name="'+k+'" value="'+timeInput(s[k])+'">');
 showDialog('Day Boxing',formMarkup('<p>Workdays follow these windows. Weekend is Personal except the free interval. No activity is blocked by context.</p><div class="form-grid">'+tf('freeEnd','Free ends')+tf('workStart','Work starts')+tf('workEnd','Work ends')+tf('personalEvening','Personal starts')+tf('freeStart','Free starts')+'</div><div class="settings-group"><h3>History reporting window</h3><div class="form-grid">'+tf('reportStart','From')+tf('reportEnd','To')+'</div></div>','Save settings','<div class="actions"><button type="button" class="ghost" data-action="reset-settings">Restore default times</button></div>'),async fd=>{
  const patch=Object.fromEntries(Object.keys(DEFAULT_SETTINGS).map(k=>[k,parseTime(fd.get(k))]));
  if(!coherentSettings(patch))throw new Error('Use increasing daytime boundaries: Free ends ≤ Work starts < Work ends ≤ Personal starts < Free starts. Reporting start must precede end.');
  await commit('SettingsUpdated',{patch});closeDialog(false);toast('Day Boxing updated.');
 });
}
function connectionFields(c){return '<div class="form-grid">'+field('GitHub owner',inputText('owner',c.owner,'required autocomplete="off" autocapitalize="off" spellcheck="false"'))+field('Private repository',inputText('repo',c.repo,'required autocomplete="off" autocapitalize="off" spellcheck="false"'))+field('Branch',inputText('branch',c.branch,'required autocapitalize="off" spellcheck="false"'))+field('Encrypted path',inputText('path',c.path,'required autocapitalize="off" spellcheck="false"'))+'</div>';}
function openSyncConfig(auto=false){
 const c=state.connection||DEFAULT_CONNECTION;
 showDialog('Configure Sync',formMarkup('<p>Use a separate private GitHub data repository. A fine-grained token needs Contents: read/write for that repository only. Use the same data passphrase on both devices.</p>'+
 connectionFields(c)+field('GitHub token','<input type="password" name="token" autocomplete="off" autocapitalize="none" spellcheck="false" required placeholder="Fine-grained token">')+
 field('Data passphrase','<input type="password" name="secret" autocomplete="new-password" required minlength="12" placeholder="At least 12 characters">','Keep this passphrase safely. Losing it may make encrypted data inaccessible.')+
 '<label class="check"><input type="checkbox" name="remember" checked> Save token encrypted on this device (unlock after reopening).</label><p class="warning">Only encrypted data is stored in GitHub; the token is sent in the API authorization header. Your passphrase stays on this device. Local journal data is stored in this browser; protect your device.</p>','Save configuration',state.connection?'<button type="button" class="danger" data-action="forget-credentials">Forget saved credentials</button>':''),async fd=>{
  const conn=validateConnection({owner:String(fd.get('owner')).trim(),repo:String(fd.get('repo')).trim(),branch:String(fd.get('branch')).trim(),path:String(fd.get('path')).trim()});
  const token=String(fd.get('token')).trim(),secret=String(fd.get('secret'));
  if(token.length<10||secret.length<12)throw new Error('Enter a token and a passphrase of at least 12 characters.');
  const vault=fd.has('remember')?await encrypt({token,connection:conn},secret,'mindfocus-vault'):null;
  state=await metadata({connection:conn,vault,lastSyncResult:'Ready to sync',lastSyncError:null,...(canonical(conn)!==canonical(state.connection)?{lastSync:null,localAck:null}:{})});credentials={connection:conn,token,secret};lastSyncMessage='Ready to sync';lastSyncError='';closeDialog(false);render();toast('Sync configuration saved.');
  if(auto)await runSync();
 });
}
function unlockSync(){
 showDialog('Unlock Sync',formMarkup('<p>Unlock the encrypted token with your data passphrase. It remains available for this open app session.</p>'+field('Passphrase','<input type="password" name="secret" required autocomplete="current-password">'),'Unlock & Sync','<button type="button" class="ghost" data-action="sync-settings">Reconfigure</button>'),async fd=>{
  const secret=String(fd.get('secret')),value=await decrypt(state.vault,secret,'mindfocus-vault');
  if(typeof value.token!=='string')throw new Error('Invalid credential vault.');
  credentials={connection:validateConnection(value.connection),token:value.token,secret};closeDialog(false);await runSync();
 });
}
async function runSync(){
 if(syncing)return;
 if(!credentials){if(state.vault)return unlockSync();return openSyncConfig(true);}
 closeDialog(false);syncing=true;lastSyncMessage='';lastSyncError='';renderHeader();toast('Syncing encrypted data…');
 try{
  const {connection,token,secret}=credentials,client=createGithubClient(connection,token);
  const result=await synchronize({client,secret,readLocal:async()=>(await read()).bundle,confirmCreate:async()=>window.confirm('Create the encrypted data file in '+connection.owner+'/'+connection.repo+' at '+connection.path+'? Only encrypted data will be uploaded.')});
  state=await mergeLocal(result.bundle,{lastSync:Date.now(),localAck:result.sha});
  const pending=canonical(mergeBundles(state.bundle))!==canonical(result.bundle);
  lastSyncMessage=pending?'Sync complete · new local changes pending':'Sync complete';
  toast(lastSyncMessage+(state.bundle.conflicts.length?' · conflicts retained for audit':''));
 }catch(e){lastSyncMessage='Sync not completed';lastSyncError=errorMessage(e);toast(lastSyncError,true);}
 finally{try{state=await metadata({lastSyncResult:lastSyncMessage,lastSyncError:lastSyncError||null});}catch{}syncing=false;render();}
}
function download(name,content,type='text/plain;charset=utf-8'){
 const blob=new Blob([content],{type}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function backupExport(){
 showDialog('Encrypted backup',formMarkup('<p>Creates an optional encrypted copy. Sync does not require file export/import.</p>'+field('Backup passphrase','<input type="password" name="secret" required minlength="12" autocomplete="new-password">'),'Create backup'),async fd=>{
  const secret=String(fd.get('secret'));if(secret.length<12)throw new Error('Use a passphrase of at least 12 characters.');
  const encrypted=await encrypt((await read()).bundle,secret);download('MindFocus-backup-'+localDateKey()+'.enc.json',JSON.stringify(encrypted,null,2),'application/json');closeDialog(false);toast('Encrypted backup created.');
 });
}
function backupRestore(){
 showDialog('Restore encrypted backup',formMarkup('<p>Authenticated data is merged with local events. Nothing is replaced or deleted.</p>'+field('Encrypted JSON file','<input type="file" name="backup" accept=".json,application/json" required>')+field('Backup passphrase','<input type="password" name="secret" required autocomplete="current-password">'),'Merge backup'),async fd=>{
  const file=fd.get('backup');if(!(file instanceof File)||!file.size||file.size>30_000_000)throw new Error('Choose a valid encrypted backup file.');
  const envelope=JSON.parse(await file.text()),bundle=await decodeBundle(envelope,String(fd.get('secret')));
  if(!window.confirm('Merge the authenticated backup with local data? Existing events will be retained.'))return;
  state=await mergeLocal(bundle);closeDialog(false);render();toast('Backup merged.');
 });
}
function about(){showDialog('About Mind Focus','<p>Mind Focus v2.0.1 · Mind Project</p><p>Awareness without judgment. Action without perfection. Recovery without guilt.</p><p>Data is local unless you explicitly Sync or export. Browser storage can be cleared; keep an encrypted backup or use Sync. Precise background audio is not guaranteed by browsers. This is a self-management tool, not a medical assessment.</p><div class="actions"><button class="danger" data-action="reset-local">Reset local records</button></div>');}
async function dispatch(el){
 const action=el.dataset.action;if(!action)return;
 if(syncing&&['sync-settings','forget-credentials','lock','reset-local'].includes(action)){toast('Wait for Sync to finish before changing credentials or resetting data.',true);return;}
 switch(action){
  case 'anchor':return editAnchor();
  case 'reconnect':{const a=anchorFor(evs(),localDateKey());if(a&&a.goal.progress<100&&getState().type!=='Active'){closeDialog(false);return beginSession('Start',{achievementId:a.goal.id});}return;}
  case 'park':return capturePark();
  case 'filter-park':parkFilter=el.dataset.filter;render();break;
  case 'edit-park':return editPark(el.dataset.id);
  case 'fast':return fastEntry(el.dataset.type);
  case 'classify':return classify(el.dataset.id);
  case 'link-plan':return linkPlan(el.dataset.id,el.dataset.kind);
  case 'goal-note':return editGoalNote(el.dataset.day,el.dataset.id);
  case 'timer-sound':{
   soundEnabled=!soundEnabled;
   try{window.localStorage.setItem(soundKey,soundEnabled?'on':'off');}catch{toast('Timer Sound preference applies to this session only.');}
   refreshSound();updateSound(getState());break;
  }
  case 'dialog-close':closeDialog();break;
  case 'menu':openMenu();break;
  case 'choose':return choose(el.dataset.type);
  case 'intention':return beginSession('Intention');
  case 'activity-menu':openActivityMenu();break;
  case 'add-ach':openEditAchievement(null,el.dataset.context);break;
  case 'edit-ach':openEditAchievement(el.dataset.id);break;
  case 'add-rec':openEditRecurrence(null,el.dataset.context);break;
  case 'edit-rec':openEditRecurrence(el.dataset.id);break;
  case 'new-ach-for':openEditAchievement(null,selectedContext(),id=>chooseWork(el.dataset.type,id));break;
  case 'new-rec-for':openEditRecurrence(null,selectedContext(),id=>chooseWork(el.dataset.type,id));break;
  case 'follow-focus':chooseWork('Focus',el.dataset.id);break;
  case 'end-session':{
   const active=getState();if(active.type!=='Active'||active.session.sessionId!==el.dataset.id){render();return;}
   const session=active.session;await commit('SessionEnded',{sessionId:session.sessionId,reason:'manual'});closeDialog(false);setView('Control');toast('Session ended.');break;
  }
  case 'defer-check':return deferChecks(promptIds.slice(0,1));
  case 'defer-check-all':return deferChecks(promptIds);
  case 'history-edit':openBlockEditor(Number(el.dataset.index));break;
  case 'edit-note':openBlockEditor(Number(el.dataset.index),el.dataset.ref);break;
  case 'new-note':openBlockEditor(Number(el.dataset.index),null,true);break;
  case 'daily-review':openDailyReview(el.dataset.day);break;
  case 'history-mode':historyMode=el.dataset.mode;render();break;
  case 'date-prev':historyDay=dayOffset(historyMode==='week'?weekStart(historyDay):historyDay,historyMode==='week'?-7:-1);render();break;
  case 'date-next':{const k=dayOffset(historyMode==='week'?weekStart(historyDay):historyDay,historyMode==='week'?7:1);historyDay=k>localDateKey()?localDateKey():k;render();break;}
  case 'history-detail':openDetail(Number(el.dataset.index));break;
  case 'export':{
   const from=historyMode==='day'?historyDay:weekStart(historyDay),to=dayOffset(from,historyMode==='day'?1:7);
   download('MindFocus-'+historyMode+'-'+from+'.md',exportMarkdown(evs(),from,to,Date.now(),overnight),'text/markdown;charset=utf-8');toast('Consultation export created.');break;
  }
  case 'settings':openSettings();break;
  case 'reset-settings':await commit('SettingsUpdated',{patch:{...DEFAULT_SETTINGS}});closeDialog(false);toast('Default times restored.');break;
  case 'sync-settings':openSyncConfig();break;
  case 'sync':return runSync();
  case 'lock':credentials=null;closeDialog(false);toast('Sync credentials locked.');renderHeader();break;
  case 'forget-credentials':if(window.confirm('Forget credentials on this device? Local records and remote encrypted data remain.')){credentials=null;state=await metadata({connection:null,vault:null,lastSync:null,localAck:null,lastSyncResult:null,lastSyncError:null});lastSyncMessage='';lastSyncError='';closeDialog(false);render();toast('Saved credentials forgotten.');}break;
  case 'backup-export':backupExport();break;
  case 'backup-restore':backupRestore();break;
  case 'reset-local':if(window.confirm('Delete ALL local Mind Focus events on this device? This cannot be undone without an encrypted backup or Sync. Remote data is not deleted.')){state=await resetData();closeDialog(false);setView('Control');toast('Local records reset.');}break;
  case 'about':about();break;
 }
}
document.addEventListener('pointerdown',establishAudio,{capture:true,passive:true});
document.addEventListener('keydown',establishAudio,{capture:true});
document.addEventListener('keydown',e=>{
 if(e.key==='Enter'&&e.target?.tagName==='INPUT'&&e.target.type==='text'&&e.target.form&&!e.isComposing)e.preventDefault();
});
document.addEventListener('click',async e=>{
 const el=e.target.closest('button');if(!el||el.disabled)return;establishAudio();
 if(el.dataset.view){closeDialog(false);setView(el.dataset.view,true);return;}
 if(!el.dataset.action)return;
 // Guard quick double taps while a write is pending, but never block opening a dialog or editing.
 if(el.dataset.action==='reconnect'||el.dataset.action==='end-session'||el.dataset.action==='intention'||(el.dataset.action==='choose'&&['Rest','Intention'].includes(el.dataset.type))){
  if(saveBusy)return;saveBusy=true;try{await dispatch(el);}catch(err){toast(errorMessage(err),true);}finally{saveBusy=false;}return;
 }
 try{await dispatch(el);}catch(err){toast(errorMessage(err),true);}
});
dlg.addEventListener('cancel',e=>{e.preventDefault();closeDialog();});
dlg.addEventListener('submit',async e=>{
 e.preventDefault();if(!dialogHandler||saveBusy)return;saveBusy=true;const handler=dialogHandler,form=e.target,submit=form.querySelector('button[type="submit"]'),err=form.querySelector('.form-error');if(submit)submit.disabled=true;if(err)err.textContent='';
 try{const fd=new FormData(form);if(e.submitter?.name)fd.set(e.submitter.name,e.submitter.value);await handler(fd);}catch(ex){if(err&&form.isConnected)err.textContent=errorMessage(ex);else toast(errorMessage(ex),true);}finally{saveBusy=false;if(submit&&submit.isConnected)submit.disabled=false;}
});
document.addEventListener('input',e=>{
 if(e.target.id!=='volume')return;
 volume=Number(e.target.value)/100;
 try{window.localStorage.setItem(soundKey+'.volume',String(volume));}catch{}
 if(state)updateSound(getState());
});
document.addEventListener('change',e=>{
 if(e.target.id==='park-all'){parkAll=e.target.checked;render();return;}
 if(e.target.id==='history-date'&&e.target.value){historyDay=e.target.value>localDateKey()?localDateKey():e.target.value;render();}
 if(e.target.id==='overnight'){overnight=e.target.checked;render();}
});
function updateClock(s){
 if(liveAnchor&&s.type==='Active'&&['Focus','Start'].includes(s.session.type)&&$('#anchor-elapsed')&&Math.floor(Date.now()/1000)!==anchorSecond)refreshAnchor(s);
 const v=residentTimer(s),str=timerText(v.ms,v.countdown),h=$('#header-clock');if(h)h.textContent=str;
 $('#resident-timer').setAttribute('aria-label',v.label+' '+str+(v.countdown?' remaining':' elapsed')+'. Open Control');
 if(s.type!=='Active')return;
 const t=$('#timer'),p=$('#timer-progress');if(t)t.textContent=str;
 if(p)p.style.width=Math.max(0,Math.min(100,(Date.now()-s.session.start)/(s.session.plannedEnd-s.session.start)*100))+'%';
}
function maybeSessionPrompt(s=getState()){
 if(document.visibilityState!=='visible'||dlg.open||saveBusy||syncing)return;
 const pend=currentPending(s);if(pend.length)openSessionCheck(pend[0],pend);
}
function tick(){
 if(!state)return;
 const n=Date.now(),s=getState(),key=stateKey(s),day=localDateKey(n),ctx=suggestContext(n,plan().settings);
 updateSound(s);
 const finishedIntention=observedActive&&s.projection.sessions.some(x=>x.sessionId===observedActive&&x.type==='Intention'&&x.natural);
 if(finishedIntention&&view==='Plan')setView('Control');
 else if(key!==observedKey||day!==localDate||ctx!==lastPlanContext){if(day!==localDate&&historyDay===localDate)historyDay=day;render();}
 else updateClock(s);
 lastTick=n;localDate=day;observe(s);maybeSessionPrompt(s);
}
channel?.addEventListener('message',async()=>{if(!state)return;try{state=await read();render();}catch(e){toast(errorMessage(e),true);}});
document.addEventListener('visibilitychange',()=>{
 if(!state)return;
 if(document.visibilityState!=='visible'){updateSound(getState());return;}
 read().then(v=>{state=v;tick();render();}).catch(e=>toast(errorMessage(e),true));
});
window.addEventListener('pagehide',()=>updateSound(null));
window.addEventListener('storage',e=>{if(e.key===soundKey){soundEnabled=e.newValue==='on';refreshSound();if(state)updateSound(getState());}});
window.addEventListener('pageshow',()=>{if(state)read().then(v=>{state=v;tick();render();}).catch(()=>{});});
(async()=>{
 try{
  if(!window.isSecureContext||!crypto.subtle||!window.indexedDB)throw new Error('Open Mind Focus from HTTPS (GitHub Pages) or localhost. Direct file opening is not supported.');
  state=await read();render();maybeSessionPrompt();setInterval(()=>tick(),250);
  if(navigator.storage?.persisted&&navigator.storage?.persist)navigator.storage.persisted().then(p=>{if(!p)navigator.storage.persist().catch(()=>{});}).catch(()=>{});
  if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(()=>toast('Offline setup unavailable. Reload on HTTPS to retry.',true));
 }catch(e){main.innerHTML='<div class="card"><h2>Unable to start</h2><p class="muted">'+escape(errorMessage(e))+'</p></div>';}
})();

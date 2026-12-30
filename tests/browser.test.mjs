/* Run against a local static server: BASE_URL=http://127.0.0.1:8765 node tests/browser.test.mjs */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile,mkdir} from 'node:fs/promises';
const require=createRequire(import.meta.url),{chromium}=require('playwright');
const base=process.env.BASE_URL||'http://127.0.0.1:8765/';
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});
const errors=[];
const screenshots=process.env.SCREENSHOT_DIR;
const syncRemote={value:null,sha:null,puts:0};
const secret='test passphrase only 123';
async function fakeGit(context){
 await context.route('https://api.github.com/**',async route=>{
  const req=route.request(),u=new URL(req.url()),p=u.pathname;
  const cors={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,PUT,OPTIONS','content-type':'application/json'};
  let status=200,value={};
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
  if(p==='/repos/test-owner/test-data')value={private:true};
  else if(p==='/repos/test-owner/test-data/branches/main')value={name:'main'};
  else if(p==='/repos/test-owner/test-data/contents/mindfocus-data.enc.json'){
   if(req.method()==='GET'){if(!syncRemote.value){status=404;value={message:'Not Found'};}else value={type:'file',sha:syncRemote.sha,encoding:'base64',content:Buffer.from(JSON.stringify(syncRemote.value)).toString('base64')};}
   else if(req.method()==='PUT'){
    const data=req.postDataJSON(),envelope=JSON.parse(Buffer.from(data.content,'base64').toString('utf8'));
    assert.equal(envelope.format,'mindfocus-encrypted');assert(!JSON.stringify(envelope).includes('Analysis'));
    assert(!JSON.stringify(data).includes(secret));assert(req.headers().authorization?.startsWith('Bearer '));
    if(syncRemote.sha&&data.sha!==syncRemote.sha){status=409;value={message:'Conflict'};}
    else{syncRemote.value=envelope;syncRemote.sha='sha-'+(++syncRemote.puts);value={content:{sha:syncRemote.sha}};}
   }
  }else{status=404;value={message:'Not Found'};}
  await route.fulfill({status,headers:cors,body:JSON.stringify(value)});
 });
}
async function createPage(viewport,mobile=false){
 const ctx=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile,timezoneId:'Europe/Bucharest',acceptDownloads:true});
 await fakeGit(ctx);
 const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
 await p.clock.install({time:new Date('2026-12-22T08:00:00Z')});
 await p.goto(base);await p.locator('.grid-actions').waitFor();
 return {ctx,p};
}
const click=async(p,sel)=>p.locator(sel).click();
const fill=async(p,sel,val)=>p.locator(sel).fill(String(val));
const save=async(p)=>{await p.locator('dialog button[type="submit"]').click();await p.locator('dialog').waitFor({state:'hidden'});};
async function shot(p,n){if(screenshots){await mkdir(screenshots,{recursive:true});await p.screenshot({path:screenshots+'/'+n+'.png',fullPage:true});}}
const checkTitle=async(p)=>{await p.getByRole('heading',{name:'Session Check',exact:true}).waitFor();};
async function check(p,status='On Track',note=''){await checkTitle(p);await p.locator('dialog [name="checkStatus"]').selectOption(status);if(note)await fill(p,'dialog [name="reflection"]',note);await save(p);}
async function later(p){await checkTitle(p);await click(p,'dialog [data-action="defer-check"]');await p.locator('dialog').waitFor({state:'hidden'});}
async function expire(p,minutes){await p.clock.fastForward(minutes*60000+1000);await checkTitle(p);}
async function setup(p){
 await click(p,'.dots');await click(p,'dialog [data-action="sync-settings"]');
 for(const [k,v] of Object.entries({owner:'test-owner',repo:'test-data',branch:'main',path:'mindfocus-data.enc.json',token:'mock-test-token-not-real',secret}))await fill(p,'dialog [name="'+k+'"]',v);
 await save(p);await sync(p);
}
async function sync(p){
 await click(p,'.dots');await click(p,'dialog [data-action="sync"]');
 if(await p.getByRole('heading',{name:'Unlock Sync'}).isVisible()){await fill(p,'dialog [name="secret"]',secret);await click(p,'dialog button[type="submit"]');}
 await p.waitForFunction(()=>document.querySelector('#toast').textContent.includes('Sync complete'),null,{timeout:15000});
}
const setDuration=async(p,n)=>{await p.locator('#duration-choice').selectOption('custom');await fill(p,'dialog [name="customMinutes"]',n);};
const nav=async(p,v)=>click(p,'.nav [data-view="'+v+'"]');
const header=async(p,expected)=>assert.equal((await p.locator('#resident-type').innerText()).toUpperCase(),expected);
async function editRow(p,title,note,status){
 const row=p.locator('.record-wrap').filter({has:p.locator('.rec-name').filter({hasText:title})}).first();
 await row.locator('[data-action="history-edit"]').click();
 if(status)await p.locator('dialog [name="checkStatus"]').selectOption(status);
 await fill(p,'dialog [name="reflection"]',note);await save(p);
}
try{
 const {ctx,p}=await createPage({width:1280,height:900});
 await header(p,'UNACCOUNTED');
 assert.equal(await p.locator('.action').count(),7);
 assert.deepEqual(await p.locator('.action-name').allTextContents(),['Start','Focus','Switch','Between','Break','Rest','Reset']);
 assert.equal(await p.getByText('Your intentions are waiting in Plan').count(),0);
 await shot(p,'desktop-control');
 await nav(p,'Plan');
 await click(p,'[data-action="add-ach"][data-context="Professional"]');
 await fill(p,'dialog [name="description"]','Analysis');await p.locator('[name="horizon"]').selectOption('Multi Day');await save(p);
 await click(p,'[data-action="add-ach"][data-context="Personal"]');
 await fill(p,'dialog [name="description"]','Read a book');await p.locator('[name="horizon"]').selectOption('Single Day');await fill(p,'dialog [name="progress"]',100);await save(p);
 await click(p,'.closed summary');await click(p,'.closed [data-action="edit-ach"]');
 await fill(p,'dialog [name="progress"]',25);await save(p);
 await click(p,'[data-action="add-rec"][data-context="Professional"]');
 await fill(p,'dialog [name="label"]','Mail Action');await save(p);
 await shot(p,'desktop-plan');
 await nav(p,'Control');await click(p,'[data-action="intention"]');await header(p,'INTENTION');
 await nav(p,'History');await header(p,'INTENTION');
 await expire(p,15);await header(p,'COOL-OFF');await check(p,'On Track','Reviewed plan');
 await p.clock.fastForward(5*60000+1000);await header(p,'UNACCOUNTED');
 await nav(p,'Control');await click(p,'.action.start');await save(p);await header(p,'START');
 await expire(p,5);await check(p,'On Track');
 await click(p,'[data-action="follow-focus"]');await setDuration(p,30);await save(p);
 await header(p,'FOCUS');await nav(p,'Plan');await header(p,'FOCUS');await click(p,'#resident-timer');
 assert.match(await p.locator('.active-card h2').innerText(),/Analysis/);
 await p.clock.fastForward(10*60000);
 await click(p,'.after-active [data-type="Switch"]');await setDuration(p,5);await save(p);
 await checkTitle(p);await header(p,'SWITCH');await check(p,'Partially On Track','Interrupted for mail');
 await nav(p,'Plan');await p.clock.fastForward(5*60000-1200);await p.clock.runFor(2500);await checkTitle(p);
 await header(p,'COOL-OFF');await later(p);
 await nav(p,'Control');await click(p,'.action.between');await fill(p,'dialog [name="label"]','Gym end to end');await setDuration(p,210);await save(p);
 await header(p,'BETWEEN');assert.match(await p.locator('#header-clock').innerText(),/^03:29:|^03:30:/);
 await nav(p,'History');await header(p,'BETWEEN');await shot(p,'desktop-between-history');
 await expire(p,210);await header(p,'COOL-OFF');await shot(p,'desktop-session-check');
 // Session Check stays open in Unaccounted and does not change timestamps.
 await p.clock.fastForward(7*60000);await header(p,'UNACCOUNTED');
 await check(p,'On Track','Gym, travel and pack');await nav(p,'Control');await click(p,'.action.between');await setDuration(p,15);await save(p);await p.clock.fastForward(2*60000);
 await click(p,'[data-action="end-session"]');await check(p,'Off Track','Ended early');await header(p,'UNACCOUNTED');
 await p.clock.fastForward(16*60000);
 await click(p,'.action.break');await fill(p,'dialog [name="breakText"]','Reading news');await p.locator('#estimate-choice').selectOption('15');await save(p);
 const exercise=await p.locator('.active-card h2').innerText();assert(['Stillness','Mindful Breathing','Walk','Movement','Observation'].includes(exercise));
 await p.reload();await p.locator('.active-card h2').waitFor();assert.equal(await p.locator('.active-card h2').innerText(),exercise);
 await expire(p,5);await check(p,'On Track');
 await click(p,'.action.rest');await expire(p,15);await check(p,'On Track','Read and relaxed');
 await click(p,'.action.reset');await fill(p,'dialog [name="untilNow"]','Avoided email');await fill(p,'dialog [name="fromNow"]','Return to Analysis');await save(p);
 await nav(p,'Plan');assert.equal(await p.locator('[data-type="Shutdown"]').count(),0);
 await nav(p,'History');
 await editRow(p,'Unaccounted','Gap reflection');
 await editRow(p,'Cool-off','Neutral reflection');
 await editRow(p,'Unintended','Estimated reflection');
 await editRow(p,'Mail Action','Edited switch','On Track');
 assert.match(await p.locator('.history-list').innerText(),/Read and relaxed|Gym end to end/);
 await shot(p,'desktop-history');
 const dlPromise=p.waitForEvent('download');await click(p,'[data-action="export"]');const dl=await dlPromise;const md=await readFile(await dl.path(),'utf8');
 for(const t of ['Gym end to end','Gym, travel and pack','Gap reflection','Neutral reflection','Estimated reflection','Edited switch','Read and relaxed','Unaccounted','Cool-off','On Track'])assert(md.includes(t),t+' missing from export');
 assert.equal(md.split('Gym, travel and pack').length,2);
 await click(p,'[data-action="history-mode"][data-mode="week"]');assert.equal(await p.locator('.week-row').count(),7);
 console.log('PASS desktop: all seven timers, natural and manual session checks, Later, Plan, navigation, reflections and export');
 await setup(p);assert(syncRemote.value?.ciphertext);assert.equal(syncRemote.puts,1);
 const {ctx:mobile,p:phone}=await createPage({width:390,height:844},true);
 await shot(phone,'mobile-control');
 await phone.clock.setSystemTime(new Date(await p.evaluate(()=>Date.now())));
 await setup(phone);assert.equal(syncRemote.puts,1);
 await nav(phone,'Plan');assert.match(await phone.locator('#main').innerText(),/Analysis/);
 await shot(phone,'mobile-plan');
 await nav(phone,'History');assert.match(await phone.locator('.history-list').innerText(),/Gym end to end/);
 await editRow(phone,'Gym end to end','Phone reflection','Partially On Track');
 await sync(phone);assert.equal(syncRemote.puts,2);
 await sync(p);assert.equal(syncRemote.puts,2);
 await nav(p,'History');
 assert.match(await p.locator('.history-list').innerText(),/Phone reflection/);
 await shot(phone,'mobile-history');
 await nav(phone,'Control');await click(phone,'.action.between');await fill(phone,'dialog [name="label"]','Travel');await setDuration(phone,210);await save(phone);await header(phone,'BETWEEN');
 await nav(phone,'Plan');await header(phone,'BETWEEN');await shot(phone,'mobile-between-plan');
 assert(await phone.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
 // Offline reload and suspended expiry with pending session check.
 await p.evaluate(()=>navigator.serviceWorker.ready);await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await ctx.setOffline(true);await p.reload();await p.locator('.grid-actions').waitFor();
 await nav(p,'Plan');assert.match(await p.locator('#main').innerText(),/Analysis/);await ctx.setOffline(false);
 await nav(p,'Control');await click(p,'.action.focus');await setDuration(p,1);await save(p);
 await p.clock.setSystemTime(new Date(await p.evaluate(()=>Date.now()+26*60000)));await p.reload();
 await checkTitle(p);await header(p,'UNACCOUNTED');await check(p,'On Track','After reload');
 console.log('PASS mobile viewport, encrypted mock PC ↔ phone, offline SW reload, expired session prompt after reload');
 await nav(phone,'Control');
 await click(phone,'[data-action="park"]');
 await fill(phone,'dialog [name="thought"]','One line\nAnother thought');
 await click(phone,'dialog [name="polarity"][value="Negative"]');
 await nav(phone,'History');
 await click(phone,'.park-row');
 await click(phone,'dialog [name="result"][value="Noise"]');
 await click(phone,'[data-filter="Closed"]');
 assert.match(await phone.locator('.park-row').first().innerText(),/Noise/);
 await shot(phone,'mind-park-closed');
 assert.deepEqual(errors,[]);await mobile.close();await ctx.close();
}finally{await browser.close();}
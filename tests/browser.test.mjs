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
async function setup(p){
 await click(p,'.dots');await click(p,'dialog [data-action="sync-settings"]');
 for(const [k,v] of Object.entries({owner:'test-owner',repo:'test-data',branch:'main',path:'mindfocus-data.enc.json',token:'mock-test-token-not-real',secret}))await fill(p,'dialog [name="'+k+'"]',v);
 await save(p);await click(p,'#sync-button');await p.waitForFunction(()=>document.querySelector('#sync-label').textContent==='Sync'&&document.querySelector('#status-strip').textContent.includes('Sync complete'),null,{timeout:10000});
}
try{
 const {ctx,p}=await createPage({width:1280,height:900});
 await shot(p,'desktop-control');
 // Create a personal and professional goal, an editable recurrence, then close/reopen a goal.
 await click(p,'.nav [data-view="Plan"]');
 await click(p,'[data-action="add-ach"][data-context="Professional"]');
 await fill(p,'dialog [name="description"]','Analysis');await save(p);
 await click(p,'[data-action="add-ach"][data-context="Personal"]');
 await fill(p,'dialog [name="description"]','Read a book');await fill(p,'dialog [name="progress"]',100);await save(p);
 assert.match(await p.locator('.closed').innerText(),/View completed realizations/);
 await click(p,'.closed summary');await click(p,'.closed [data-action="edit-ach"]');
 await fill(p,'dialog [name="progress"]',25);await save(p);
 await click(p,'[data-action="add-rec"][data-context="Professional"]');
 await fill(p,'dialog [name="label"]','Mail Action');await save(p);
 await shot(p,'desktop-plan');
 // Intention first, exact expiration and cool-off.
 await click(p,'[data-action="intention"]');await p.locator('#header-clock').waitFor();
 await p.clock.fastForward(15*60000+100);await p.locator('.grid-actions').waitFor();
 assert.match(await p.locator('.intro').innerText(),/Cool-off/);
 await click(p,'.action.start');await save(p);await p.locator('#timer').waitFor();
 assert.match(await p.locator('.active-card h2').innerText(),/Analysis/);
 await p.clock.fastForward(5*60000+100);await p.locator('[data-action="follow-focus"]').waitFor();await click(p,'[data-action="follow-focus"]');await save(p);
 assert.match(await p.locator('.active-card h2').innerText(),/Analysis/);
 await p.clock.fastForward(10*60000);
 await click(p,'.after-active [data-type="Switch"]');await p.locator('#duration-choice').selectOption('5');await save(p);
 assert.match(await p.locator('.active-card h2').innerText(),/Mail Action/);
 await p.clock.fastForward(5*60000+100);await p.locator('[data-action="follow-focus"]').waitFor();
 await click(p,'[data-action="follow-focus"]');await p.locator('#duration-choice').selectOption('custom');await fill(p,'dialog [name="customMinutes"]',1);await save(p);
 await p.clock.fastForward(1*60000+100);await p.locator('.grid-actions').waitFor();await p.clock.fastForward(8*60000);
 assert.match(await p.locator('.intro').innerText(),/Choose your next action/);
 // Break and estimate. Exercise is randomly drawn once and persisted on reload.
 await click(p,'.action.break');await fill(p,'dialog [name="breakText"]','Reading news');await p.locator('#estimate-choice').selectOption('15');await save(p);
 const exercise=await p.locator('.active-card h2').innerText();
 assert(['Stillness','Mindful Breathing','Walk','Movement','Observation'].includes(exercise));
 await p.reload();await p.locator('.active-card h2').waitFor();assert.equal(await p.locator('.active-card h2').innerText(),exercise);
 await p.clock.fastForward(5*60000+100);await p.locator('.action.rest').waitFor();await click(p,'.action.rest');
 await p.locator('.active-card').waitFor();await p.clock.fastForward(15*60000+100);
 await p.locator('dialog [name="narrative"]').waitFor();await fill(p,'dialog [name="narrative"]','Read and relaxed');await save(p);
 await click(p,'.action.reset');await fill(p,'dialog [name="untilNow"]','Avoided email');await fill(p,'dialog [name="fromNow"]','Return to Analysis');await save(p);
 await click(p,'.nav [data-view="Plan"]');await click(p,'[data-type="Shutdown"]');await fill(p,'dialog [name="narrative"]','Day reflection');await save(p);
 await click(p,'.nav [data-view="History"]');
 assert.match(await p.locator('.history-list').innerText(),/Reading news/);
 assert.match(await p.locator('.history-list').innerText(),/Read and relaxed/);
 assert.match(await p.locator('.history-list').innerText(),/Day reflection/);
 await shot(p,'desktop-history');
 const dlPromise=p.waitForEvent('download');await click(p,'[data-action="export"]');const dl=await dlPromise;const md=await readFile(await dl.path(),'utf8');assert.match(md,/Read and relaxed/);assert.match(md,/Unaccounted/);assert.match(md,/Cool-off/);
 await click(p,'[data-action="history-mode"][data-mode="week"]');assert.equal(await p.locator('.week-row').count(),7);
 console.log('PASS desktop: Plan, Intention, Start, Focus, Switch, Break, Rest, Reset, Shutdown, History, export');
 // Sync to mocked GitHub, then read on a new mobile browser.
 await setup(p);assert(syncRemote.value?.ciphertext);assert.equal(syncRemote.puts,1);
 const {ctx:mobile,p:phone}=await createPage({width:390,height:844},true);
 await shot(phone,'mobile-control');
 await phone.clock.setSystemTime(new Date(await p.evaluate(()=>Date.now())));
 await setup(phone);assert.equal(syncRemote.puts,1);
 await click(phone,'.nav [data-view="Plan"]');assert.match(await phone.locator('#main').innerText(),/Analysis/);
 await shot(phone,'mobile-plan');
 await click(phone,'.nav [data-view="History"]');assert.match(await phone.locator('.history-list').innerText(),/Day reflection/);
 await shot(phone,'mobile-history');
 // SW offline reload.
 await p.evaluate(()=>navigator.serviceWorker.ready);
 await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await ctx.setOffline(true);await p.reload();await p.locator('.grid-actions').waitFor();
 await click(p,'.nav [data-view="Plan"]');assert.match(await p.locator('#main').innerText(),/Analysis/);
 await ctx.setOffline(false);
 // Offline/reload and expiration while absent.
 await click(p,'.nav [data-view="Control"]');await click(p,'.action.focus');await p.locator('#duration-choice').selectOption('custom');await fill(p,'dialog [name="customMinutes"]',1);await save(p);
 await p.clock.fastForward(8*60000);await p.reload();await p.locator('.grid-actions').waitFor();assert.match(await p.locator('.intro').innerText(),/Choose your next action/);
 console.log('PASS mocked GitHub encrypted upload/download, mobile data convergence, SW offline and suspended expiry');
 assert.deepEqual(errors,[]);await mobile.close();await ctx.close();
}finally{await browser.close();}

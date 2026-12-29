import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
const root=new URL('../',import.meta.url);
const read=name=>readFile(new URL(name,root),'utf8');
test('PWA shell and all precache assets exist, no remote script/font dependencies',async()=>{
 const html=await read('index.html'),sw=await read('sw.js'),manifest=JSON.parse(await read('manifest.webmanifest'));
 assert.equal(manifest.display,'standalone');assert.equal(manifest.scope,'./');assert.equal(manifest.start_url,'./');
 assert.match(html,/src="\.\/app\.mjs\?v=1\.31\.0"/);assert.match(html,/Content-Security-Policy/);assert.match(html,/connect-src 'self' https:\/\/api\.github\.com/);
 assert(!/<script[^>]+src="https?:/.test(html));assert(!/<link[^>]+href="https?:/.test(html));
 for(const asset of [...sw.matchAll(/'\.\/([^']+)'/g)].map(x=>x[1]).filter(x=>!x.includes('index.html#')))await access(new URL(asset.split('?')[0],root));
 for(const icon of manifest.icons){const data=await readFile(new URL(icon.src,root));assert.equal(data.readUInt32BE(16),Number(icon.sizes.split('x')[0]));assert.equal(data.readUInt32BE(20),Number(icon.sizes.split('x')[1]));}
 assert.match(sw,/u\.origin!==self\.location\.origin/);assert.match(sw,/caches\.match/);
});
test('All modules are local and the UI has all nine functions, export and sync entry points',async()=>{
 const files=['app.mjs','core.mjs','storage.mjs','sync.mjs','crypto.mjs'];
 for(const file of files){const t=await read(file);for(const imp of t.matchAll(/from '\.\/([^']+)'/g))await access(new URL(imp[1].split('?')[0],root));assert(!/from ['"]https?:/.test(t));}
 const t=await read('app.mjs');
 for(const name of ['Intention','Start','Focus','Switch','Between','Break','Rest','Reset','Shutdown'])assert(t.includes(name));
 for(const label of ['Export ','Sync','Desired Achievements','Daily Recurrence','Above &amp; Below the Line','Until now','From now','What did I do?'])assert(t.includes(label));
});

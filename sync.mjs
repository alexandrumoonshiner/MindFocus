import {mergeBundles,emptyBundle,canonical} from './core.mjs';
import {encrypt,decodeBundle,utf8ToBase64,base64ToUtf8} from './crypto.mjs';
export const DEFAULT_CONNECTION={owner:'',repo:'',branch:'main',path:'mindfocus-data.enc.json'};
export function validateConnection(c){
 if(!c||!/^[-A-Za-z0-9]+$/.test(c.owner)||!/^[-.A-Za-z0-9_]+$/.test(c.repo)||!c.branch||c.branch.length>200||!c.path||c.path.length>200||c.path.split('/').some(s=>!s||s==='.'||s==='..')||!c.path.endsWith('.json'))throw new Error('Check owner, repository, branch and encrypted JSON path.');
 return c;
}
export function createGithubClient(connection,token,fetcher=fetch){
 validateConnection(connection);
 if(typeof token!=='string'||!token.trim())throw new Error('GitHub token is missing.');
 const root='https://api.github.com/repos/'+encodeURIComponent(connection.owner)+'/'+encodeURIComponent(connection.repo);
 const endpoint=root+'/contents/'+connection.path.split('/').map(encodeURIComponent).join('/');
 const h={Accept:'application/vnd.github+json',Authorization:'Bearer '+token.trim(),'X-GitHub-Api-Version':'2022-11-28'};
 async function request(url,opts={}){
  const res=await fetcher(url,{...opts,headers:{...h,...opts.headers},cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});
  return res;
 }
 function failure(res){return new Error('GitHub request failed ('+res.status+'). Check connection, token permissions and internet. Local data is safe.');}
 return {
 async verify(){const res=await request(root);if(!res.ok)throw failure(res);const repo=await res.json();if(repo.private!==true)throw new Error('Choose a private data repository. Nothing was uploaded.');},
 async get(){const res=await request(endpoint+'?ref='+encodeURIComponent(connection.branch));
  if(res.status===404){const branch=await request(root+'/branches/'+encodeURIComponent(connection.branch));if(!branch.ok)throw new Error('Data file or branch unavailable. Initialize the private repository with a branch first and check permissions.');return null;}
  if(!res.ok)throw failure(res);
  const object=await res.json();
  if(object.type!=='file'||typeof object.sha!=='string')throw new Error('Remote path is not a regular file.');
  if(object.encoding!=='base64'||typeof object.content!=='string'){
   // Contents API can omit base64 on larger objects. Request Git blob through the same authenticated endpoint.
   const blob=await request(root+'/git/blobs/'+encodeURIComponent(object.sha));if(!blob.ok)throw failure(blob);
   const payload=await blob.json();if(payload.encoding!=='base64'||typeof payload.content!=='string')throw new Error('Cannot read encrypted data file.');
   return {sha:object.sha,envelope:JSON.parse(base64ToUtf8(payload.content))};
  }
  return {sha:object.sha,envelope:JSON.parse(base64ToUtf8(object.content))};
 },
 async put(envelope,sha){const payload={message:'Mind Focus sync',content:utf8ToBase64(JSON.stringify(envelope)),branch:connection.branch,...(sha?{sha}:{})};
  const res=await request(endpoint,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
  if(res.status===409||res.status===422)return {conflict:true,status:res.status};
  if(!res.ok)throw failure(res);
  const value=await res.json();if(!value?.content?.sha)throw new Error('Upload response could not be verified. Sync again to reconcile.');
  return {ok:true,sha:value.content.sha};
 }
 };
}
// Each retry re-reads both stores; no blind overwrite, no network plaintext.
export async function synchronize({client,secret,readLocal,confirmCreate=async()=>false,retries=4}){
 await client.verify();
 let allowCreate=false;
 for(let i=0;i<retries;i++){
  const remote=await client.get();
  if(!remote&&!allowCreate){allowCreate=await confirmCreate();if(!allowCreate)throw new Error('Sync cancelled: encrypted data file was not created.');}
  const other=remote?await decodeBundle(remote.envelope,secret):emptyBundle();
  const local=await readLocal(),merged=mergeBundles(local,other);
  // Avoid commits when the encrypted remote already contains the same logical dataset.
  if(remote&&canonical(merged)===canonical(mergeBundles(other)))return {bundle:merged,uploaded:false,sha:remote.sha};
  const envelope=await encrypt(merged,secret),result=await client.put(envelope,remote?.sha);
  if(result.ok)return {bundle:merged,uploaded:true,sha:result.sha};
  if(!result.conflict)throw new Error('Unexpected sync response. No local data changed.');
 }
 throw new Error('Sync conflict could not be resolved. Local data is safe; try Sync again.');
}

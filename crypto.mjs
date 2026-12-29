/* Only authenticated ciphertext is transmitted. Browser Web Crypto; no external dependencies. */
import {validateBundle} from './core.mjs?v=1.31.0';
const ITER=600000, ENC=new TextEncoder(),DEC=new TextDecoder('utf-8',{fatal:true});
const b64=bytes=>{let s='';for(let i=0;i<bytes.length;i+=0x4000)s+=String.fromCharCode(...bytes.subarray(i,i+0x4000));return btoa(s);};
const unb64=s=>{if(typeof s!=='string'||s.length>30_000_000)throw new Error('Invalid encrypted data.');return Uint8Array.from(atob(s),c=>c.charCodeAt(0));};
async function derive(secret,salt,iterations){
 const base=await crypto.subtle.importKey('raw',ENC.encode(secret),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
export async function encrypt(value,secret,purpose='mindfocus-data'){
 if(typeof secret!=='string'||!secret.length)throw new Error('A passphrase is required.');
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),key=await derive(secret,salt,ITER);
 const aad=ENC.encode('MindFocus:1:'+purpose);
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad,tagLength:128},key,ENC.encode(JSON.stringify(value)));
 return {format:'mindfocus-encrypted',version:1,purpose,kdf:'PBKDF2-SHA256',iterations:ITER,cipher:'AES-256-GCM',salt:b64(salt),iv:b64(iv),ciphertext:b64(new Uint8Array(data))};
}
export async function decrypt(envelope,secret,purpose='mindfocus-data'){
 if(!envelope||envelope.format!=='mindfocus-encrypted'||envelope.version!==1||envelope.purpose!==purpose||envelope.kdf!=='PBKDF2-SHA256'||envelope.cipher!=='AES-256-GCM'||!Number.isInteger(envelope.iterations)||envelope.iterations<600000||envelope.iterations>2000000)throw new Error('Unsupported encrypted format. Local data was not changed.');
 try{
  const salt=unb64(envelope.salt),iv=unb64(envelope.iv),data=unb64(envelope.ciphertext);
  if(salt.length!==16||iv.length!==12||data.length<16)throw new Error('Invalid envelope.');
  const key=await derive(secret,salt,envelope.iterations),plain=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:ENC.encode('MindFocus:1:'+purpose),tagLength:128},key,data);
  return JSON.parse(DEC.decode(plain));
 }catch(e){throw new Error('Could not authenticate encrypted data. Check your passphrase or file integrity. Nothing was changed.');}
}
export async function decodeBundle(envelope,secret){return validateBundle(await decrypt(envelope,secret));}
export const utf8ToBase64=s=>b64(ENC.encode(s));
export const base64ToUtf8=s=>DEC.decode(unb64(s.replace(/\s/g,'')));

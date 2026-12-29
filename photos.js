(function(root){
'use strict';
// Separate local image store: no uploads or remote database.
const DB='ulf.trainingsplan.photos.v1', STORE='photos';
let dbPromise;
function open(){
 if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
  if(!('indexedDB' in root)){reject(Error('Lokale Fotospeicherung ist in diesem Browser nicht verfügbar.'));return}
  const req=indexedDB.open(DB,1);
  req.onupgradeneeded=()=>{const store=req.result.createObjectStore(STORE,{keyPath:'id'});store.createIndex('date','date',{unique:false})};
  req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>{db.close();dbPromise=null};resolve(db)};
  req.onerror=()=>{dbPromise=null;reject(req.error||Error('Fotospeicher konnte nicht geöffnet werden.'))};
 });
 return dbPromise;
}
async function request(mode,make){const db=await open();return new Promise((resolve,reject)=>{let value;const tx=db.transaction(STORE,mode);let req=make(tx.objectStore(STORE));req.onsuccess=()=>value=req.result;tx.oncomplete=()=>resolve(value);tx.onerror=()=>reject(tx.error||Error('Fotospeicher: Fehler'));tx.onabort=()=>reject(tx.error||Error('Fotospeicherung abgebrochen'))})}
const list=async date=>(await request('readonly',s=>s.index('date').getAll(date))).sort((a,b)=>a.created-b.created);
const all=async()=>(await request('readonly',s=>s.getAll())).sort((a,b)=>a.date.localeCompare(b.date)||a.created-b.created);
const put=record=>request('readwrite',s=>s.put(record));
const remove=id=>request('readwrite',s=>s.delete(id));
async function compressed(file){
 if(!file.type.startsWith('image/')&&!/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name))throw Error('Bitte eine Bilddatei auswählen.');
 if(file.size>35*1024*1024)throw Error('Das Foto ist größer als 35 MB.');
 const url=URL.createObjectURL(file);
 try{
  const im=await new Promise((resolve,reject)=>{let x=new Image();x.onload=()=>resolve(x);x.onerror=()=>reject(Error('Dieses Fotoformat lässt sich nicht öffnen. Bitte JPEG oder PNG auswählen.'));x.src=url});
  const scale=Math.min(1,1800/Math.max(im.naturalWidth,im.naturalHeight));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(im.naturalWidth*scale));canvas.height=Math.max(1,Math.round(im.naturalHeight*scale));
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('Bildverarbeitung nicht verfügbar.');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(im,0,0,canvas.width,canvas.height);
  return await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Foto konnte nicht gespeichert werden.')),'image/jpeg',.88));
 }finally{URL.revokeObjectURL(url)}
}
const toData=blob=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(blob)});
async function exportAlbum(){const records=await all();return {photoSchema:1,photos:await Promise.all(records.map(async r=>({id:r.id,date:r.date,created:r.created,data:await toData(r.blob)})))}}
async function restoreAlbum(raw){if(!raw||raw.photoSchema!==1||!Array.isArray(raw.photos)||raw.photos.length>1500)throw Error('Keine gültige Foto-Sicherung.');
 const records=raw.photos.map(r=>{if(!r||typeof r.id!=='string'||!r.id||!root.TrainingPlanCore.valid(r.date)||typeof r.created!=='number'||!Number.isFinite(r.created)||typeof r.data!=='string'||!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(r.data)||r.data.length>12*1024*1024)throw Error('Ungültiges Foto in der Sicherung.');
 const bytes=atob(r.data.split(',')[1]);const array=new Uint8Array(bytes.length);for(let i=0;i<bytes.length;i++)array[i]=bytes.charCodeAt(i);return {id:r.id,date:r.date,created:r.created,blob:new Blob([array],{type:'image/jpeg'})}});
 const db=await open();await new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite'),store=tx.objectStore(STORE);for(const r of records)store.put(r);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('Import abgebrochen'))});return records.length
}
root.TrainingPhotoStore={list,all,put,remove,compressed,exportAlbum,restoreAlbum};
})(typeof globalThis!=='undefined'?globalThis:this);

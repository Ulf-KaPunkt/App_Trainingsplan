(function(root){
'use strict';
const pad=n=>String(n).padStart(2,'0');
const iso=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
const date=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d,12)};
const valid=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&iso(date(s))===s;
const shift=(s,n)=>{let d=date(s);d.setDate(d.getDate()+n);return iso(d)};
const startWeek=s=>shift(s,-((date(s).getDay()+6)%7));
const order=(a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id);
const checkTypes=['photo','measure','review'];
const checkLabels={photo:'Referenzfoto',measure:'Körpermessung',review:'STRONG-Überprüfung'};
const types=['strength','bike','rest','review'], statuses=['planned','done','skipped'];
function normalize(raw){
 if(!raw||raw.schema!==1||!Array.isArray(raw.entries)||raw.entries.length>4000)throw Error('Diese Datei ist kein gültiger Trainingsplan.');
 const ids=new Set(), str=(v,max=4000)=>typeof v==='string'?v.slice(0,max):'';
 const entries=raw.entries.map(x=>{
  if(!x||!valid(x.date)||typeof x.title!=='string'||!x.title.trim()||typeof x.id!=='string'||!x.id||ids.has(x.id))throw Error('Ungültiger oder doppelter Eintrag im Trainingsplan.');
  ids.add(x.id);const type=x.review||x.type==='review'?'review':types.includes(x.type)?x.type:'strength';
  return {id:x.id,date:x.date,phase:str(x.phase,160),title:str(x.title,200),content:str(x.content),goal:str(x.goal,300),planNote:str(x.planNote),notes:str(x.notes),type,status:statuses.includes(x.status)?x.status:'planned',review:type==='review'};
 }).sort(order);
 const dayNotes={};
 if(raw.dayNotes&&typeof raw.dayNotes==='object'&&!Array.isArray(raw.dayNotes)){for(const [d,n] of Object.entries(raw.dayNotes)){if(valid(d)&&typeof n==='string'&&n.trim())dayNotes[d]=str(n)}}
 const checks={};
 if(raw.checks&&typeof raw.checks==='object'&&!Array.isArray(raw.checks)){for(const [d,values] of Object.entries(raw.checks)){if(!valid(d)||!values||typeof values!=='object')continue;const day={};for(const k of checkTypes){const x=values[k];if(x&&typeof x==='object'){day[k]={scheduled:x.scheduled===true,done:x.done===true}}}if(Object.keys(day).length)checks[d]=day}}
 let m=raw.meta||{};
 return {schema:1,meta:{title:str(m.title,200)||'Mein Trainingsplan',version:str(m.version,100),source:str(m.source,300),start:entries[0]?.date||'',end:entries.at(-1)?.date||''},entries,dayNotes,checks};
}
function merge(old,incoming){if(!old)return incoming;let keys=new Map(old.entries.map(x=>[x.date+'\0'+x.title,x]));incoming.entries=incoming.entries.map(x=>{let previous=old.entries.find(o=>o.id===x.id&&o.date===x.date&&o.title===x.title)||keys.get(x.date+'\0'+x.title);return previous?{...x,status:previous.status,notes:previous.notes}:x});incoming.dayNotes={...incoming.dayNotes,...old.dayNotes};const oldChecks=old.checks||{};incoming.checks={...incoming.checks};for(const [d,v] of Object.entries(oldChecks))incoming.checks[d]={...incoming.checks[d],...v};return incoming}
function stats(entries,today){let only=entries.filter(x=>['strength','bike'].includes(x.type));let due=only.filter(x=>x.date<=today);return{total:only.length,done:only.filter(x=>x.status==='done').length,skipped:only.filter(x=>x.status==='skipped').length,due:due.length,dueDone:due.filter(x=>x.status==='done').length}}
function checksForDate(plan,d){
 const entries=plan.entries.filter(x=>x.date===d);
 const inference={photo:false,measure:false,review:false};
 let completedBaseline=false;
 for(const x of entries){
  const t=(x.title+' '+x.content+' '+x.planNote).toLowerCase();
  if(/referenzfoto|fortschrittsfoto|fototermin|fotos? aufnehmen/.test(t))inference.photo=true;
  if(/körper(?:umfangs)?messung|körpermaß|referenzmessung/.test(t))inference.measure=true;
  if(x.review||/strong[- ]?(überprüfung|überprüfungstermin)/.test(t))inference.review=true;
  if(x.status==='done'&&/referenzmessung/.test(t))completedBaseline=true;
 }
 return checkTypes.map(k=>({date:d,kind:k,label:checkLabels[k],scheduled:plan.checks?.[d]?.[k]?.scheduled??inference[k],done:plan.checks?.[d]?.[k]?.done??(k==='measure'&&completedBaseline)}));
}
function scheduledChecks(plan){const days=new Set([...plan.entries.map(x=>x.date),...Object.keys(plan.checks||{})]);return [...days].sort().flatMap(d=>checksForDate(plan,d).filter(x=>x.scheduled))}
root.TrainingPlanCore={iso,date,valid,shift,startWeek,order,normalize,merge,stats,checksForDate,scheduledChecks,checkTypes,checkLabels};
})(typeof globalThis!=='undefined'?globalThis:this);

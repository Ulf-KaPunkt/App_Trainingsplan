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
const isTraining=x=>x.type==='strength'||x.type==='bike';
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
 if(raw.checks&&typeof raw.checks==='object'&&!Array.isArray(raw.checks)){for(const [d,values] of Object.entries(raw.checks)){if(!valid(d)||!values||typeof values!=='object')continue;const day={};for(const k of checkTypes){const x=values[k];if(x&&typeof x==='object'){day[k]={scheduled:x.scheduled===true,done:x.done===true};for(const field of ['origin','movedFrom','movedTo'])if(valid(x[field]))day[k][field]=x[field]}}if(Object.keys(day).length)checks[d]=day}}
 const pauses={};
 if(raw.pauses&&typeof raw.pauses==='object'&&!Array.isArray(raw.pauses)){
  for(const [d,x] of Object.entries(raw.pauses)){if(valid(d)&&x&&typeof x==='object')pauses[d]={reason:str(x.reason),skippedIds:Array.isArray(x.skippedIds)?[...new Set(x.skippedIds.filter(id=>typeof id==='string'))].slice(0,4000):[]}}
 }
 let m=raw.meta||{};
 return {schema:1,meta:{title:str(m.title,200)||'Mein Trainingsplan',version:str(m.version,100),source:str(m.source,300),start:entries[0]?.date||'',end:entries.at(-1)?.date||''},entries,dayNotes,checks,pauses};
}
function merge(old,incoming){if(!old)return incoming;let keys=new Map(old.entries.map(x=>[x.date+'\0'+x.title,x]));incoming.entries=incoming.entries.map(x=>{let previous=old.entries.find(o=>o.id===x.id&&o.date===x.date&&o.title===x.title)||keys.get(x.date+'\0'+x.title);return previous?{...x,status:previous.status,notes:previous.notes}:x});incoming.dayNotes={...incoming.dayNotes,...old.dayNotes};const oldChecks=old.checks||{};incoming.checks={...incoming.checks};for(const [d,v] of Object.entries(oldChecks))incoming.checks[d]={...incoming.checks[d],...v};incoming.pauses={...incoming.pauses,...old.pauses};
 for(const x of incoming.entries){const pause=incoming.pauses[x.date],previous=keys.get(x.date+'\0'+x.title);if(pause&&previous&&pause.skippedIds.includes(previous.id)&&!pause.skippedIds.includes(x.id))pause.skippedIds=[...pause.skippedIds,x.id]}
 // Preserve pause days when a newer plan introduces new workouts on them.
 for(const x of incoming.entries){const pause=incoming.pauses[x.date];if(pause&&isTraining(x)&&x.status==='planned'){x.status='skipped';pause.skippedIds=[...new Set([...pause.skippedIds,x.id])]}}
 return incoming}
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
 return checkTypes.map(k=>({date:d,kind:k,label:checkLabels[k],scheduled:plan.checks?.[d]?.[k]?.scheduled??inference[k],done:plan.checks?.[d]?.[k]?.done??(k==='measure'&&completedBaseline),origin:plan.checks?.[d]?.[k]?.origin,movedFrom:plan.checks?.[d]?.[k]?.movedFrom,movedTo:plan.checks?.[d]?.[k]?.movedTo}));
}
function scheduledChecks(plan){const days=new Set([...plan.entries.map(x=>x.date),...Object.keys(plan.checks||{})]);return [...days].sort().flatMap(d=>checksForDate(plan,d).filter(x=>x.scheduled))}
function canceledDay(plan,d){
 if(plan.pauses?.[d])return true;
 const training=plan.entries.filter(x=>x.date===d&&isTraining(x));
 return training.length>0&&training.every(x=>x.status==='skipped');
}
function setPause(plan,from,to,reason=''){
 if(!valid(from)||!valid(to)||from>to)throw Error('Bitte einen gültigen Zeitraum eingeben.');
 const days=[];for(let d=from;d<=to;d=shift(d,1)){if(days.length>=3660)throw Error('Maximal zehn Jahre pro Pause.');days.push(d)}
 const dates=new Set(days),pauses={...plan.pauses},dayNotes={...plan.dayNotes};
 for(const d of days){
  const old=pauses[d];pauses[d]={reason:reason.trim()||old?.reason||'',skippedIds:[...(old?.skippedIds||[])]};
  if(reason.trim()){const line='Trainingspause: '+reason.trim(),note=dayNotes[d]||'';if(!note.split('\n').includes(line)&&!note.includes(line)){dayNotes[d]=(note?note+'\n':'')+line}}
 }
 const entries=plan.entries.map(x=>{if(dates.has(x.date)&&isTraining(x)&&x.status==='planned'){pauses[x.date].skippedIds=[...new Set([...pauses[x.date].skippedIds,x.id])];return {...x,status:'skipped'}}return x});
 return {...plan,pauses,entries,dayNotes};
}
function liftPause(plan,from,to){
 if(!valid(from)||!valid(to)||from>to)throw Error('Bitte einen gültigen Zeitraum eingeben.');
 const pauses={...plan.pauses},restore=new Set();
 for(const [d,p] of Object.entries(pauses)){if(d>=from&&d<=to){p.skippedIds.forEach(id=>restore.add(d+'\0'+id));delete pauses[d]}}
 return {...plan,pauses,entries:plan.entries.map(x=>x.status==='skipped'&&restore.has(x.date+'\0'+x.id)?{...x,status:'planned'}:x)};
}
function nextTrainingDay(plan,from,kind){
 const dates=[...new Set(plan.entries.filter(x=>isTraining(x)&&x.status!=='skipped'&&x.date>=from&&!plan.pauses?.[x.date]).map(x=>x.date))].sort();
 return dates.find(d=>!checksForDate(plan,d).some(x=>x.kind===kind&&x.scheduled))||null;
}
function moveCheck(plan,from,kind,to){
 if(!valid(from)||!valid(to)||from===to||!checkTypes.includes(kind))throw Error('Bitte ein anderes gültiges Datum wählen.');
 const item=checksForDate(plan,from).find(x=>x.kind===kind);
 if(!item?.scheduled||item.done)throw Error('Nur offene Kontrollen können verschoben werden.');
 if(canceledDay(plan,to))throw Error('An diesem Tag fällt das Training aus. Bitte ein anderes Datum wählen.');
 if(checksForDate(plan,to).some(x=>x.kind===kind&&x.scheduled))throw Error('An diesem Tag gibt es bereits eine gleichartige Kontrolle. Bitte ein anderes Datum wählen.');
 const origin=item.origin||from,checks={...plan.checks};
 checks[from]={...checks[from],[kind]:{scheduled:false,done:false,origin,movedTo:to,...(item.movedFrom?{movedFrom:item.movedFrom}:{})}};
 checks[to]={...checks[to],[kind]:{scheduled:true,done:false,origin,movedFrom:from}};
 return {...plan,checks};
}
function autoMoveChecks(plan,today){
 let next=plan;const moves=[];
 for(const x of scheduledChecks(plan)){
  if(x.done||!(x.date<today||canceledDay(next,x.date)))continue;
  const from=shift(x.date,1),target=nextTrainingDay(next,from>today?from:today,x.kind);
  if(!target)continue;
  next=moveCheck(next,x.date,x.kind,target);moves.push({kind:x.kind,from:x.date,to:target});
 }
 return {plan:next,moves};
}
function csv(plan){
 const fmt=d=>{if(!valid(d))return '';const [y,m,a]=d.split('-');return a+'.'+m+'.'+y};
 const typeText={strength:'Krafttraining',bike:'Ausdauer',rest:'Regeneration',review:'Überprüfung'};
 const statusText={planned:'Offen',done:'Erledigt',skipped:'Ausgefallen'};
 const cell=x=>{let s=String(x??'');if(/^[\s]*[=+@-]/.test(s)||/^[\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
 const rows=[['Datum','Wochentag','Phase','Programm','Trainingsart','Trainingsinhalt','Trainingsziel','Plan-Notiz','Status','Einheitsnotizen','Tagesnotizen','Trainingspause','Pausengrund','Kontrollen / Verschiebungen']];
 const days=[...new Set([...plan.entries.map(x=>x.date),...Object.keys(plan.dayNotes||{}),...Object.keys(plan.checks||{}),...Object.keys(plan.pauses||{})])].sort();
 for(const d of days){
  const tasks=checksForDate(plan,d).filter(x=>x.scheduled||x.movedTo).map(x=>x.label+': '+(x.scheduled?(x.done?'Erledigt':'Offen')+(x.movedFrom?' (verschoben vom '+fmt(x.movedFrom)+')':''):'verschoben auf '+fmt(x.movedTo))).join(' | ');
  const xs=plan.entries.filter(x=>x.date===d),pause=plan.pauses?.[d];
  for(const x of xs.length?xs:[{}])rows.push([fmt(d),date(d).toLocaleDateString('de-DE',{weekday:'long'}),x.phase,x.title,typeText[x.type],x.content,x.goal,x.planNote,statusText[x.status],x.notes,plan.dayNotes?.[d],pause?'Ja':'',pause?.reason,tasks]);
 }
 return '\uFEFF'+rows.map(r=>r.map(cell).join(';')).join('\r\n')+'\r\n';
}
root.TrainingPlanCore={iso,date,valid,shift,startWeek,order,normalize,merge,stats,checksForDate,scheduledChecks,checkTypes,checkLabels,isTraining,canceledDay,setPause,liftPause,nextTrainingDay,moveCheck,autoMoveChecks,csv};
})(typeof globalThis!=='undefined'?globalThis:this);

'use strict';
const C=TrainingPlanCore,$=id=>document.getElementById(id),KEY='ulf.trainingsplan.v1',TRANSPARENCY_KEY='ulf.trainingsplan.transparency',today=()=>C.iso(new Date()),fmt=(s,o)=>C.date(s).toLocaleDateString('de-DE',o);
let plan=null,selected=today(),view='week',editing=null,timer;
const typeText={strength:'Krafttraining',bike:'Ausdauer',rest:'Regeneration',review:'Überprüfung'};
const statusText={planned:'Offen',done:'Erledigt',skipped:'Ausgefallen'};
function applyTransparency(value){const n=Math.min(45,Math.max(10,Number(value)||30));document.documentElement.style.setProperty('--card-opacity',String(1-n/100));$('transparency').value=String(n);$('transparencyValue').textContent=n+' %';return n}
let transparency=30;try{transparency=Number(localStorage.getItem(TRANSPARENCY_KEY)||30)}catch{}applyTransparency(transparency);
$('transparency').oninput=e=>{const n=applyTransparency(e.target.value);try{localStorage.setItem(TRANSPARENCY_KEY,String(n))}catch{}};
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
function toast(msg){$('toast').textContent=msg;$('toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,3500)}
function persist(next){try{const normalized=C.normalize(next);localStorage.setItem(KEY,JSON.stringify(normalized));plan=normalized;return true}catch(e){alert('Speichern fehlgeschlagen: '+e.message);return false}}
function jump(s){selected=s;$('filter').value='all';render()}
function entryHTML(x){return `<article class="entry"><div class="between"><span class="chip ${x.type}">${typeText[x.type]}</span><span class="chip ${x.status}">${statusText[x.status]}</span></div><h3>${esc(x.title)}</h3><small>${esc(x.phase)}</small><p>${esc(x.content)}</p>${x.goal?'<p><small>Trainingsziel</small><br>'+esc(x.goal)+'</p>':''}${x.planNote?'<p class="note '+(x.review?'important':'')+'">'+esc(x.planNote)+'</p>':''}${x.notes?'<p class="note">Meine Notiz: '+esc(x.notes)+'</p>':''}<div class="entry-actions"><button class="primary" data-status="${x.status==='done'?'planned':'done'}" data-id="${esc(x.id)}">${x.status==='done'?'✓ Erledigt · zurücksetzen':'✓ Als erledigt markieren'}</button><button data-status="${x.status==='skipped'?'planned':'skipped'}" data-id="${esc(x.id)}">${x.status==='skipped'?'Wieder öffnen':'Auslassen'}</button><button data-edit="${esc(x.id)}">Bearbeiten</button></div></article>`}
let lastRenderDate=today();
function reschedule(){if(!plan)return [];const result=C.autoMoveChecks(plan,today());return result.moves.length&&persist(result.plan)?result.moves:[]}
function render(){lastRenderDate=today();const ready=!!plan;$('empty').hidden=ready;$('loaded').hidden=!ready;$('subtitle').textContent=ready?plan.meta.title+(plan.meta.version?' · Stand '+plan.meta.version:''):'Dein persönlicher Trainingsplan';$('exportBtn').disabled=!ready;$('csvBtn').disabled=!ready;$('resetBtn').disabled=!ready;$('settingsInfo').textContent=ready?`${plan.entries.length} Einträge · ${plan.meta.start?fmt(plan.meta.start,{dateStyle:'short'})+'–'+fmt(plan.meta.end,{dateStyle:'short'}):'noch keine Einträge'}`:'Noch kein Plan geladen.';
 if(!ready)return;
 const moves=reschedule();if(moves.length)toast(moves.length+' Kontrolle(n) verschoben');
 $('dayLabel').textContent=(selected===today()?'Heute · ':'')+fmt(selected,{weekday:'long'});
 $('dateHeading').textContent=fmt(selected,{day:'numeric',month:'long',year:'numeric'});$('dateSelect').value=selected;
 const entries=plan.entries.filter(x=>x.date===selected);
 const pause=plan.pauses?.[selected];$('pauseNotice').hidden=!pause;
 $('pauseNotice').innerHTML=pause?'<strong>Ⅱ Trainingspause</strong>'+(pause.reason?'<p>'+esc(pause.reason)+'</p>':'')+'<button id="editPauseDay" class="quiet">Pause bearbeiten</button>':'';
 $('pauseBtn').textContent=pause?'Ⅱ Trainingspause bearbeiten':'Ⅱ Trainingspause';
 if(pause)$('editPauseDay').onclick=openPause;
 renderChecks();renderPhotoCount();
 const note=plan.dayNotes?.[selected]||'';$('dayNotePreview').hidden=!note;$('dayNotePreview').textContent=note;$('notesBtn').textContent=note?'✎ Notizen bearbeiten':'✎ Notizen';
 $('dayEntries').innerHTML=entries.length?entries.map(entryHTML).join(''):'<p class="emptydate">Für dieses Datum ist keine Einheit geplant.</p>';
 const s=C.stats(plan.entries,today()),pct=s.total?Math.round(s.done/s.total*100):0;
 $('percent').textContent=pct+' %';$('bar').style.width=pct+'%';$('counts').textContent=`${s.done} von ${s.total} Trainingseinheiten erledigt · ${s.skipped} ausgelassen`;
 $('dueCounts').textContent=`Bis heute: ${s.dueDone} von ${s.due} geplanten Einheiten erledigt. Ruhetage und Überprüfungen zählen nicht in die Trainingsquote.`;
 const review=C.scheduledChecks(plan).find(x=>x.kind==='review'&&!x.done);
 $('review').innerHTML=review?'<button class="reviewlink" data-date="'+review.date+'">● <span><strong>STRONG / Überprüfung · '+fmt(review.date,{day:'2-digit',month:'2-digit',year:'numeric'})+'</strong><br>'+esc(review.movedFrom?'Verschoben vom '+fmt(review.movedFrom,{dateStyle:'short'}):review.label)+'</span></button>':'';
 renderSchedule();
}
function renderChecks(){
 const tasks=C.checksForDate(plan,selected).filter(x=>x.scheduled||x.movedTo);
 $('dailyChecks').hidden=!tasks.length;
 $('dailyChecks').innerHTML=tasks.length?'<h3>Kontrollen für diesen Tag</h3>'+tasks.map(x=>x.scheduled?'<div class="check-task-row"><button class="check-task '+(x.done?'done':'')+'" data-check="'+x.kind+'" aria-pressed="'+x.done+'"><span class="check-circle">'+(x.done?'✓':'')+'</span><span>'+esc(x.label)+(x.done?' · erledigt':'')+(x.movedFrom?'<small>Verschoben vom '+fmt(x.movedFrom,{dateStyle:'short'})+'</small>':'')+'</span></button>'+(!x.done?'<button class="move-check quiet" data-move-check="'+x.kind+'">Verschieben</button>':'')+'</div>':'<button class="moved-check" data-date="'+x.movedTo+'">'+esc(x.label)+' · verschoben auf '+fmt(x.movedTo,{dateStyle:'short'})+' ›</button>').join(''):'';
 const upcoming=C.scheduledChecks(plan).filter(x=>!x.done);
 const next=upcoming[0];
 if(next){
  const relevant=upcoming.filter(x=>x.date===next.date),late=next.date<today()||C.canceledDay(plan,next.date);
  $('checkNotice').hidden=false;
  $('checkNotice').innerHTML='<button data-date="'+next.date+'" class="check-notice '+(late?'late':'')+'"><strong>'+(late?'Kontrolle offen · bitte neu terminieren':next.date===today()?'Heute fällig':'Nächste Kontrolle')+' · '+fmt(next.date,{day:'2-digit',month:'2-digit',year:'numeric'})+'</strong>'+relevant.map(x=>esc(x.label)+(x.movedFrom?' (verschoben)':'')).join(' · ')+'</button>';
 }else{$('checkNotice').hidden=true;$('checkNotice').innerHTML=''}
}
let moveItem=null;
function openMove(kind){
 moveItem=C.checksForDate(plan,selected).find(x=>x.kind===kind&&x.scheduled&&!x.done);if(!moveItem)return;
 $('moveLabel').textContent=moveItem.label+' · bisher '+fmt(selected,{dateStyle:'full'});
 const earliest=today(),next=C.shift(selected,1);$('moveDate').min=earliest;
 $('moveDate').value=C.nextTrainingDay(plan,next>earliest?next:earliest,kind)|| (next>earliest?next:earliest);
 $('moveError').hidden=true;$('moveDialog').showModal();
}
$('cancelMove').onclick=()=>$('moveDialog').close();
$('moveForm').onsubmit=e=>{e.preventDefault();if(!moveItem)return;try{
 const target=$('moveDate').value;if(target<today())throw Error('Bitte heute oder ein späteres Datum wählen.');
 const next=C.moveCheck(plan,moveItem.date,moveItem.kind,target);
 if(persist(next)){$('moveDialog').close();jump(target);toast('Kontrolle verschoben')}
 }catch(err){$('moveError').textContent=err.message;$('moveError').hidden=false}};
function openPause(){
 const p=plan.pauses?.[selected];$('pauseFrom').value=selected;$('pauseTo').value=selected;$('pauseReason').value=p?.reason||'';$('pauseDialog').showModal();
}
$('pauseBtn').onclick=openPause;$('cancelPause').onclick=()=>$('pauseDialog').close();
$('pauseFrom').onchange=()=>{if($('pauseTo').value<$('pauseFrom').value)$('pauseTo').value=$('pauseFrom').value};
$('pauseForm').onsubmit=e=>{e.preventDefault();try{
 const from=$('pauseFrom').value,to=$('pauseTo').value,next=C.setPause(plan,from,to,$('pauseReason').value);
 const count=next.entries.filter(x=>x.status==='skipped'&&plan.entries.find(o=>o.id===x.id)?.status==='planned').length;
 const result=C.autoMoveChecks(next,today());if(persist(result.plan)){$('pauseDialog').close();jump(from);toast('Pause gespeichert · '+count+' Einheiten ausgefallen'+(result.moves.length?' · '+result.moves.length+' Kontrolle(n) verschoben':''))}
 }catch(err){alert(err.message)}};
$('liftPause').onclick=()=>{try{const from=$('pauseFrom').value,to=$('pauseTo').value;if(!C.valid(from)||!C.valid(to)||from>to)throw Error('Bitte einen gültigen Zeitraum eingeben.');
 if(!Object.keys(plan.pauses||{}).some(d=>d>=from&&d<=to)){toast('Keine Pause in diesem Zeitraum');return}
 if(!confirm('Pause im gewählten Zeitraum aufheben? Notizen und neu terminierte Kontrollen bleiben erhalten.'))return;
 if(persist(C.liftPause(plan,from,to))){$('pauseDialog').close();jump(from);toast('Trainingspause aufgehoben')}
 }catch(err){alert(err.message)}};
let checksDate=null;
$('checksBtn').onclick=()=>{checksDate=selected;$('checksDate').textContent=fmt(checksDate,{dateStyle:'full'});const check=C.checksForDate(plan,checksDate);$('checkPhoto').checked=check.find(x=>x.kind==='photo').scheduled;$('checkMeasure').checked=check.find(x=>x.kind==='measure').scheduled;$('checkReview').checked=check.find(x=>x.kind==='review').scheduled;$('checksDialog').showModal()};
$('cancelChecks').onclick=()=>$('checksDialog').close();
$('checksForm').onsubmit=e=>{e.preventDefault();const current=C.checksForDate(plan,checksDate),checks={...plan.checks},day={...checks[checksDate]};
 for(const [kind,id] of [['photo','checkPhoto'],['measure','checkMeasure'],['review','checkReview']]){
  const item=current.find(x=>x.kind===kind),checked=$(id).checked;
  if(checked!==item.scheduled){day[kind]={scheduled:checked,done:checked?false:item.done};if(!checked&&item.origin)day[kind].origin=item.origin}
 }
 checks[checksDate]=day;if(persist({...plan,checks})){$('checksDialog').close();render();toast('Kontrollen gespeichert')}
};
function toggleCheck(kind){const item=C.checksForDate(plan,selected).find(x=>x.kind===kind);if(!item||!item.scheduled)return;const checks={...plan.checks,[selected]:{...plan.checks?.[selected],[kind]:{...plan.checks?.[selected]?.[kind],scheduled:true,done:!item.done}}};if(persist({...plan,checks})){render();toast(item.done?'Kontrolle wieder offen':'Kontrolle erledigt')}}
function renderPhotoCount(){const date=selected;$('photosBtn').textContent='▣ Fotos';TrainingPhotoStore.list(date).then(xs=>{if(date===selected)$('photosBtn').textContent='▣ Fotos'+(xs.length?' ('+xs.length+')':'')}).catch(()=>{})}
let photoDate=null, galleryUrls=[];
function revokeGallery(){for(const url of galleryUrls)URL.revokeObjectURL(url);galleryUrls=[]}
function showPhotoMessage(message){$('photoMessage').textContent=message}
async function renderGallery(){
 const date=photoDate;revokeGallery();const gallery=$('photoGallery');gallery.replaceChildren();
 try{const photos=await TrainingPhotoStore.list(date);if(photoDate!==date||!$('photosDialog').open)return;
  if(!photos.length){showPhotoMessage('Noch keine Fotos für diesen Tag.');return}
  showPhotoMessage(photos.length+' Foto'+(photos.length===1?'':'s')+' gespeichert');
  for(const record of photos){
   const url=URL.createObjectURL(record.blob);galleryUrls.push(url);
   const item=document.createElement('article');item.className='photo-card';
   const image=document.createElement('img');image.src=url;image.alt='Foto vom '+fmt(date,{dateStyle:'short'});image.onclick=()=>item.classList.toggle('expanded');
   const time=document.createElement('p');time.className='photo-time';time.textContent='Hinzugefügt: '+new Date(record.created).toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'});
   const buttons=document.createElement('div');buttons.className='photo-buttons';const download=document.createElement('a');download.href=url;download.download='Training_'+date+'_'+record.created+'.jpg';download.textContent='Sichern';
   const del=document.createElement('button');del.type='button';del.className='danger';del.textContent='Löschen';del.onclick=async()=>{if(!confirm('Dieses Foto dauerhaft von diesem Gerät löschen?'))return;try{await TrainingPhotoStore.remove(record.id);await renderGallery();renderPhotoCount();toast('Foto gelöscht')}catch(error){showPhotoMessage(error.message)}};
   buttons.append(download,del);item.append(image,time,buttons);gallery.append(item);
  }
 }catch(error){showPhotoMessage('Fotos konnten nicht geladen werden: '+error.message)}
}
$('photosBtn').onclick=()=>{photoDate=selected;$('photosDate').textContent=fmt(photoDate,{dateStyle:'full'});$('photosDialog').showModal();renderGallery()};
$('closePhotos').onclick=()=>$('photosDialog').close();$('photosDialog').addEventListener('close',()=>{revokeGallery();renderPhotoCount()});
$('takePhotoBtn').onclick=()=>{$('cameraInput').value='';$('cameraInput').click()};$('pickPhotoBtn').onclick=()=>{$('photoInput').value='';$('photoInput').click()};
async function addPhotos(files){if(!files.length)return;const date=photoDate;let saved=0;showPhotoMessage('Fotos werden gespeichert …');$('takePhotoBtn').disabled=true;$('pickPhotoBtn').disabled=true;
 try{for(const file of files){const blob=await TrainingPhotoStore.compressed(file);const id=globalThis.crypto?.randomUUID?.()||'photo-'+Date.now()+'-'+Math.random().toString(36).slice(2);await TrainingPhotoStore.put({id,date,created:Date.now(),blob});saved++}await renderGallery();renderPhotoCount();toast(saved+' Foto'+(saved===1?'':'s')+' gespeichert')}catch(error){await renderGallery();showPhotoMessage((saved?saved+' Foto(s) gespeichert. ':'')+error.message);renderPhotoCount()}finally{$('takePhotoBtn').disabled=false;$('pickPhotoBtn').disabled=false}}
$('photoInput').onchange=e=>addPhotos([...e.target.files]);$('cameraInput').onchange=e=>addPhotos([...e.target.files]);
function downloadFile(value,filename,mime){const blob=new Blob([value],{type:mime}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000)}
function downloadJson(value,filename){downloadFile(JSON.stringify(value),filename,'application/json')}
$('csvBtn').onclick=()=>{if(!plan)return;downloadFile(C.csv(plan),'Trainingsplan_'+today()+'.csv','text/csv;charset=utf-8');toast('CSV-Export erstellt')};
$('photoBackupBtn').onclick=async()=>{try{$('photoBackupBtn').disabled=true;const snapshot=await TrainingPhotoStore.exportAlbum();if(!snapshot.photos.length){toast('Noch keine Fotos zum Sichern');return}downloadJson(snapshot,'Trainingsfotos_Sicherung_'+today()+'.json');toast(snapshot.photos.length+' Fotos gesichert')}catch(error){alert('Fotosicherung fehlgeschlagen: '+error.message)}finally{$('photoBackupBtn').disabled=false}};
$('photoRestoreBtn').onclick=()=>{$('photoRestoreInput').value='';$('photoRestoreInput').click()};
$('photoRestoreInput').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>150*1024*1024)throw Error('Die Fotosicherung ist größer als 150 MB.');const n=await TrainingPhotoStore.restoreAlbum(JSON.parse(await file.text()));renderPhotoCount();toast(n+' Fotos übernommen')}catch(error){alert('Foto-Import fehlgeschlagen: '+error.message)}};
function row(x){return `<button class="row ${x.type} ${selected===x.date?'selected':''}" data-date="${x.date}"><div><div class="day">${C.date(x.date).getDate()}</div><small>${fmt(x.date,{weekday:'short'})} · ${fmt(x.date,{month:'short'})}</small></div><div><strong>${esc(x.title)}</strong><small>${esc(x.phase)}${plan.pauses?.[x.date]?' · Trainingspause':''}${C.checksForDate(plan,x.date).some(t=>t.scheduled&&!t.done)?' · Kontrolle offen':''}</small></div><span class="status ${x.status}" aria-label="${statusText[x.status]}">${x.status==='done'?'✓':x.status==='skipped'?'–':'○'}</span></button>`}
function renderSchedule(){
 document.querySelectorAll('[data-view]').forEach(b=>{b.classList.toggle('active',b.dataset.view===view);b.setAttribute('aria-pressed',String(b.dataset.view===view))});$('filterWrap').hidden=view!=='all';$('scheduleNav').hidden=view==='all';let html='';
 if(view==='week'){let a=C.startWeek(selected),b=C.shift(a,6);$('periodTitle').textContent=fmt(a,{day:'numeric',month:'short'})+' – '+fmt(b,{day:'numeric',month:'short',year:'numeric'});for(let i=0;i<7;i++){const day=C.shift(a,i),xs=plan.entries.filter(x=>x.date===day);html+=xs.length?xs.map(row).join(''):`<button class="row ${selected===day?'selected':''}" data-date="${day}"><div><div class="day">${C.date(day).getDate()}</div><small>${fmt(day,{weekday:'short'})}</small></div><strong>${plan.pauses?.[day]?'Trainingspause':C.checksForDate(plan,day).some(x=>x.scheduled)?'Kontrolle':'Kein Eintrag'}</strong><span>–</span></button>`}}
 else if(view==='month'){const d=C.date(selected),a=C.iso(new Date(d.getFullYear(),d.getMonth(),1,12)),b=C.startWeek(a);$('periodTitle').textContent=fmt(selected,{month:'long',year:'numeric'});html='<div class="monthgrid">'+['Mo','Di','Mi','Do','Fr','Sa','So'].map(s=>'<div class="weekday">'+s+'</div>').join('');for(let i=0;i<42;i++){let day=C.shift(b,i),xs=plan.entries.filter(x=>x.date===day);html+=`<button class="calday ${day===selected?'selected':''} ${plan.pauses?.[day]?'paused':''} ${day.slice(0,7)!==selected.slice(0,7)?'outside':''}" data-date="${day}" aria-label="${fmt(day,{dateStyle:'full'})}, ${xs.map(x=>esc(x.title)).join(', ')}">${C.date(day).getDate()}${xs.length&&xs.every(x=>x.status==='done')?'<span class="tick">✓</span>':''}<span class="dots">${xs.slice(0,4).map(x=>'<i class="dot '+x.type+' '+x.status+'"></i>').join('')}${C.checksForDate(plan,day).some(x=>x.scheduled&&!x.done)?'<i class="dot control"></i>':''}</span></button>`}html+='</div>'}
 else{let last='',f=$('filter').value;const xs=plan.entries.filter(x=>f==='all'||(f==='review'?C.checksForDate(plan,x.date).some(t=>t.scheduled):x.status===f));for(const x of xs){const m=x.date.slice(0,7);if(m!==last){html+='<h3 class="monthsection">'+fmt(x.date,{month:'long',year:'numeric'})+'</h3>';last=m}html+=row(x)}if(!xs.length)html='<p class="emptydate">Keine passenden Einträge.</p>'}
 $('calendar').innerHTML=html;
}
function edit(id){editing=id;let x=plan.entries.find(e=>e.id===id)||{date:selected,phase:plan.entries.find(e=>e.date===selected)?.phase||'',title:'',type:'strength',content:'',goal:'',planNote:'',notes:'',status:'planned'};for(const k of ['date','phase','title','type','content','goal','planNote','notes','status'])$('editForm').elements[k].value=x[k];$('editHeading').textContent=id?'Einheit bearbeiten':'Einheit hinzufügen';$('deleteBtn').hidden=!id;$('editDialog').showModal()}
function importPicker(){$('fileInput').value='';$('fileInput').click()}
$('fileInput').addEventListener('change',async()=>{let file=$('fileInput').files[0];if(!file)return;try{if(file.size>15e6)throw Error('Datei ist zu groß.');let next=C.normalize(JSON.parse(await file.text()));if(plan){if(!confirm('Den vorhandenen Plan durch diese Datei ersetzen? Erledigungen und persönliche Notizen gleicher Einträge sowie Tagesnotizen, Trainingspausen und Kontrollen bleiben bei einer Planaktualisierung erhalten.'))return;if(confirm('Bisherige Erledigungen, Notizen, Pausen und Kontrollen behalten?\nOK = Plan aktualisieren.\nAbbrechen = Datei einschließlich ihrer Erledigungen und Notizen exakt übernehmen.'))next=C.merge(plan,next)}if(persist(next)){selected=today();if($('settingsDialog').open)$('settingsDialog').close();render();toast(next.entries.length+' Einträge importiert')}}catch(e){alert('Import nicht möglich: '+e.message)}});
$('firstImport').onclick=importPicker;$('importBtn').onclick=importPicker;
$('settingsBtn').onclick=()=>$('settingsDialog').showModal();
$('exportBtn').onclick=()=>{if(!plan)return;const blob=new Blob([JSON.stringify(plan,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Trainingsplan_Sicherung_'+today()+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);toast('Sicherung erstellt')};
$('resetBtn').onclick=()=>{if(plan&&confirm('Den lokal gespeicherten Plan einschließlich Erledigungen, Notizen und Kontrollen entfernen? Fotos bleiben auf diesem Gerät erhalten. Sichere den Plan vorher, falls du ihn behalten möchtest.')){try{localStorage.removeItem(KEY);plan=null;$('settingsDialog').close();render();toast('Lokaler Plan entfernt')}catch(e){alert(e.message)}}};
$('todayBtn').onclick=()=>jump(today());$('prevDay').onclick=()=>jump(C.shift(selected,-1));$('nextDay').onclick=()=>jump(C.shift(selected,1));$('dateSelect').onchange=e=>{if(C.valid(e.target.value))jump(e.target.value)};
$('prevPeriod').onclick=()=>movePeriod(-1);$('nextPeriod').onclick=()=>movePeriod(1);
function movePeriod(n){if(view==='week')jump(C.shift(selected,n*7));else if(view==='month'){let d=C.date(selected);jump(C.iso(new Date(d.getFullYear(),d.getMonth()+n,1,12)))}}
$('filter').onchange=renderSchedule;$('addBtn').onclick=()=>edit(null);
let noteDate=null;
$('notesBtn').onclick=()=>{noteDate=selected;$('notesDate').textContent=fmt(noteDate,{weekday:'long',day:'numeric',month:'long',year:'numeric'});$('dayNote').value=plan.dayNotes?.[noteDate]||'';$('notesDialog').showModal()};
$('cancelNotes').onclick=()=>$('notesDialog').close();$('clearNote').onclick=()=>{$('dayNote').value='';$('dayNote').focus()};
$('notesForm').onsubmit=e=>{e.preventDefault();if(!noteDate)return;const dayNotes={...plan.dayNotes},value=$('dayNote').value.trim();if(value)dayNotes[noteDate]=value;else delete dayNotes[noteDate];if(persist({...plan,dayNotes})){$('notesDialog').close();render();toast('Notizen gespeichert')}};$('cancelEdit').onclick=()=>$('editDialog').close();
$('editForm').onsubmit=e=>{e.preventDefault();let data=Object.fromEntries(new FormData(e.target)),id=editing||((globalThis.crypto?.randomUUID?.())||'entry-'+Date.now());let x={...data,id,review:data.type==='review'};let next={...plan,entries:[...plan.entries.filter(e=>e.id!==id),x]};if(plan.pauses?.[x.date]&&C.isTraining(x)&&x.status==='planned')next=C.setPause(next,x.date,x.date);if(persist(next)){selected=x.date;$('editDialog').close();render();toast('Einheit gespeichert')}};
$('deleteBtn').onclick=()=>{if(editing&&confirm('Diese Einheit wirklich löschen?')){if(persist({...plan,entries:plan.entries.filter(e=>e.id!==editing)})){$('editDialog').close();render();toast('Einheit gelöscht')}}};
document.addEventListener('click',e=>{let b=e.target.closest('button');if(!b||!plan)return;if(b.dataset.date){jump(b.dataset.date);if(window.innerWidth<800)$('dateHeading').scrollIntoView({behavior:'smooth',block:'center'})}else if(b.dataset.view){view=b.dataset.view;renderSchedule()}else if(b.dataset.moveCheck){openMove(b.dataset.moveCheck)}else if(b.dataset.check){toggleCheck(b.dataset.check)}else if(b.dataset.edit){edit(b.dataset.edit)}else if(b.dataset.status){const entry=plan.entries.find(x=>x.id===b.dataset.id);if(b.dataset.status==='planned'&&entry&&entry.status==='skipped'&&C.isTraining(entry)&&plan.pauses?.[entry.date]){openPause();return}let next={...plan,entries:plan.entries.map(x=>x.id===b.dataset.id?{...x,status:b.dataset.status}:x)};if(persist(next)){render();toast(statusText[b.dataset.status])}}});
try{const saved=localStorage.getItem(KEY);if(saved)plan=C.normalize(JSON.parse(saved))}catch(e){alert('Der gespeicherte Plan konnte nicht gelesen werden. Bitte importiere eine Sicherung.')}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&plan&&today()!==lastRenderDate){if(selected===lastRenderDate)selected=today();render()}});
setInterval(()=>{if(plan&&today()!==lastRenderDate&&!document.hidden){if(selected===lastRenderDate)selected=today();render()}},60000);
render();if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(console.warn);

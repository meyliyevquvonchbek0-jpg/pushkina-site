/* ============ KINO-DIKTANT ============
   Rasmiy YouTube videosidan qisqa lavha → o'quvchi eshitib yozadi → so'zma-so'z tekshiriladi.
   index.html dagi umumiy funksiyalardan foydalanadi: DB, sb, session, curUser, insertRow, updateRow, deleteRow, fromRow, wEsc... */
const KINO_LANG = {ru:'Rus tili', en:'Ingliz tili'};
let kinoState = {loaded:false, loading:false, error:'', lang:'', film:null, clip:null, mode:'full', slow:false, draft:'', gaps:{}, result:null, manage:false, edit:null, filmForm:null, report:false};
let kinoPlayer = null, kinoPlayerVid = '', kinoTimer = null;

function kinoStaff(u){ return !!u && u.role!=='student'; }
function kinoStudent(){ const u = curUser(); return u ? DB.students.find(x=>x.userId===u.id) : null; }
function kinoFmt(s){ s = Math.max(0, Number(s)||0); const m = Math.floor(s/60), r = Math.round((s-m*60)*10)/10; const h = Math.floor(m/60), mm = m%60; const rs = (r<10?'0':'')+r; return h ? h+':'+(mm<10?'0':'')+mm+':'+rs : mm+':'+rs; }
function kinoSec(t){ const p = String(t||'').trim().replace(',', '.').split(':'); if(!p.length || p.length>3 || p.some(x=>!/^\d+(\.\d+)?$/.test(x))) return null; return p.reduce((a,x)=>a*60+Number(x), 0); }
function kinoYtId(url){ const s = String(url||'').trim(); if(/^[\w-]{11}$/.test(s)) return s; const m = s.match(/(?:[?&]v=|youtu\.be\/|\/embed\/|\/shorts\/)([\w-]{11})/); return m ? m[1] : ''; }

/* --------- matnni solishtirish --------- */
function kinoWords(text){
  return String(text||'').replace(/[-–—]+/g,' ').split(/\s+/).map(w=>({raw:w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu,''), key:w.normalize('NFC').toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\p{N}]/gu,'')})).filter(w=>w.key);
}
/* ketma-ketliklarni tekislash: [amal, a, b] — ok | sub | del (tushib qolgan) | ins (ortiqcha) */
function kinoAlign(A, B, same, subCost){
  const n = A.length, m = B.length, D = Array.from({length:n+1}, ()=>new Array(m+1).fill(0));
  for(let i=1;i<=n;i++) D[i][0] = i;
  for(let j=1;j<=m;j++) D[0][j] = j;
  for(let i=1;i<=n;i++) for(let j=1;j<=m;j++) D[i][j] = Math.min(D[i-1][j]+1, D[i][j-1]+1, D[i-1][j-1]+(same(A[i-1],B[j-1])?0:subCost(A[i-1],B[j-1])));
  const out = []; let i = n, j = m; const eq = (x,y)=>Math.abs(x-y)<1e-9;
  while(i>0 || j>0){
    if(i>0 && j>0 && eq(D[i][j], D[i-1][j-1]+(same(A[i-1],B[j-1])?0:subCost(A[i-1],B[j-1])))){ out.push([same(A[i-1],B[j-1])?'ok':'sub', A[i-1], B[j-1]]); i--; j--; }
    else if(i>0 && eq(D[i][j], D[i-1][j]+1)){ out.push(['del', A[i-1], null]); i--; }
    else { out.push(['ins', null, B[j-1]]); j--; }
  }
  return out.reverse();
}
function kinoSim(a, b){
  const ops = kinoAlign([...a], [...b], (x,y)=>x===y, ()=>1);
  return 1 - ops.filter(o=>o[0]!=='ok').length/Math.max([...a].length, [...b].length, 1);
}
function kinoCompare(target, typed){
  const ops = kinoAlign(kinoWords(target), kinoWords(typed), (a,b)=>a.key===b.key, (a,b)=>kinoSim(a.key,b.key)>=0.4 ? 1 : 1.7);
  const ok = ops.filter(o=>o[0]==='ok').length;
  return {ops, ok, total:ops.length, pct: ops.length ? Math.round(ok*100/ops.length) : 0};
}
/* xato so'z ichida aynan qaysi harf noto'g'ri */
function kinoLetters(right, wrong){
  const norm = c=>c.toLowerCase().replace('ё','е');
  return kinoAlign([...right], [...wrong], (a,b)=>norm(a)===norm(b), ()=>1).map(([k,,b])=>k==='del' ? '<i class="kn-gap">_</i>' : k==='ok' ? wEsc(b) : `<i>${wEsc(b)}</i>`).join('');
}
function kinoResultHtml(r){
  return r.ops.map(([k,a,b])=>
    k==='ok' ? `<span class="kn-w ok">${wEsc(a.raw)}</span>` :
    k==='sub' ? `<span class="kn-w bad"><s>${kinoLetters(a.raw, b.raw)}</s> <b>${wEsc(a.raw)}</b></span>` :
    k==='del' ? `<span class="kn-w miss" title="Tushib qolgan so'z">+ ${wEsc(a.raw)}</span>` :
    `<span class="kn-w extra" title="Ortiqcha so'z"><s>${wEsc(b.raw)}</s></span>`).join(' ');
}
/* bo'sh joyli rejim: har uchinchi so'z (kamida 1 ta) yashiriladi */
function kinoGapPlan(text){
  const parts = String(text||'').split(/(\s+)/), idx = [];
  parts.forEach((p,i)=>{ if(kinoWords(p).length===1 && kinoWords(p)[0].key.length>=3) idx.push(i); });
  let hide = idx.filter((_,n)=>n%3===1); if(!hide.length && idx.length) hide = [idx[idx.length-1]];
  return {parts, hide};
}

/* --------- ma'lumot --------- */
async function kinoFetch(table){
  const {data, error} = await sb.from(table).select('*').limit(1000);
  if(error) throw error;
  return (data||[]).map(r=>fromRow(table, r));
}
async function kinoLoad(){
  if(kinoState.loading) return;
  kinoState.loading = true;
  try{
    DB.filmClips = await kinoFetch('film_clips');
    DB.filmResults = await kinoFetch('film_results');
    kinoState.error = '';
  }catch(e){
    console.error('kino', e);
    const m = String((e&&(e.message||e.code))||'');
    kinoState.error = /relation|schema cache|does not exist|PGRST205|42P01/i.test(m) ? "Jadval topilmadi. Supabase'da kino_diktant.sql ni ishga tushiring." : "Yuklab bo'lmadi. Internetni tekshirib, qayta oching.";
  }
  kinoState.loaded = true; kinoState.loading = false;
  if(activeTab==='kino') renderMain();
}
function kinoFilms(){
  const m = new Map();
  (DB.filmClips||[]).forEach(c=>{ const k = c.lang+'|'+c.film; if(!m.has(k)) m.set(k, {key:k, lang:c.lang, film:c.film, clips:[]}); m.get(k).clips.push(c); });
  const list = [...m.values()]; list.forEach(f=>f.clips.sort((a,b)=>(a.sort||0)-(b.sort||0) || String(a.youtubeId).localeCompare(String(b.youtubeId)) || a.startSec-b.startSec));
  return list.sort((a,b)=>a.film.localeCompare(b.film));
}
function kinoRes(clipId){ const s = kinoStudent(); return s ? (DB.filmResults||[]).find(r=>r.clipId===clipId && r.studentId===s.id) : null; }

/* --------- pleyer --------- */
function kinoStop(){ clearInterval(kinoTimer); kinoTimer = null; }
function kinoMountPlayer(vid){
  const box = document.getElementById('kn-player'); if(!box || !vid) return;
  kinoStop(); kinoPlayer = null; kinoPlayerVid = '';
  box.innerHTML = '<div id="kn-yt"></div>';
  loadYouTubeApi().then(()=>{
    if(!document.getElementById('kn-yt')) return;
    const p = new YT.Player('kn-yt', {
      width:'100%', height:'100%', videoId:vid,
      playerVars:{rel:0, playsinline:1, origin:location.origin},
      events:{
        onApiChange:()=>kinoNoCaptions(p),
        onStateChange:(e)=>{ if(e.data===1) kinoNoCaptions(p); },
        onReady:()=>{ if(!box.isConnected) return; kinoPlayer = p; kinoPlayerVid = vid; kinoMsg(''); },
        onError:(e)=>{ kinoMsg([101,150].includes(e.data) ? "Bu videoni boshqa saytda ko'rsatish taqiqlangan. Boshqa rasmiy video tanlang." : "Video ochilmadi. U o'chirilgan yoki havola noto'g'ri bo'lishi mumkin."); }
      }
    });
  });
}
/* YouTube subtitri diktantda tayyor javob bo'lib qolmasin (lavha kiritish oynasida qoladi) */
function kinoNoCaptions(p){ if(!kinoState.edit){ try{ p.setOption('captions','track',{}); }catch(e){} } }
function kinoMsg(t){ const el = document.getElementById('kn-msg'); if(el) el.textContent = t; }
function kinoPlayRange(a, b, slow){
  if(!kinoPlayer || !kinoPlayer.seekTo){ kinoMsg('Video hali yuklanmoqda, bir soniya kuting.'); return; }
  kinoStop();
  try{ kinoPlayer.setPlaybackRate(slow ? 0.75 : 1); }catch(e){}
  kinoPlayer.seekTo(a, true); kinoPlayer.playVideo();
  let inside = false;
  kinoTimer = setInterval(()=>{
    if(!document.getElementById('kn-player')){ kinoStop(); return; }
    let t = 0; try{ t = kinoPlayer.getCurrentTime(); }catch(e){ return; }
    /* seekTo dan keyin eski vaqt bir lahza qaytishi mumkin — lavha ichiga kirgandan keyingina to'xtatamiz */
    if(t<b) inside = true; else if(inside){ kinoPlayer.pauseVideo(); kinoStop(); }
  }, 80);
}

/* --------- sahifa --------- */
function renderKino(u){
  const S = kinoState, staff = kinoStaff(u);
  if(!S.loaded){ if(!S.loading) setTimeout(kinoLoad, 0); return `<div class="topbar"><div><h1>🎬 Kino-diktant</h1></div></div><div class="card"><div class="empty">Yuklanmoqda...</div></div>`; }
  if(S.error) return `<div class="topbar"><div><h1>🎬 Kino-diktant</h1></div></div><div class="card"><div class="empty">${wEsc(S.error)}<br><br><button class="btn outline" onclick="kinoReload()">Qayta yuklash</button></div></div>`;
  if(S.edit) return kinoEditHtml();
  const films = kinoFilms();
  const film = S.film ? films.find(f=>f.key===S.film) : null;
  if(film && S.clip){ const c = film.clips.find(x=>x.id===S.clip); if(c) return kinoClipHtml(film, c); S.clip = null; }
  if(film) return kinoFilmHtml(film, staff);
  if(staff && S.report) return kinoReportHtml(films);
  const langs = [...new Set(films.map(f=>f.lang))];
  const shown = films.filter(f=>!S.lang || f.lang===S.lang);
  const cards = shown.map(f=>{
    const done = f.clips.filter(c=>kinoRes(c.id)).length;
    return `<button class="card kn-film" onclick='kinoOpenFilm(${kinoArg(f.key)})'>
      <img src="https://i.ytimg.com/vi/${wEsc(f.clips[0].youtubeId)}/mqdefault.jpg" alt="" loading="lazy">
      <span class="kn-film-t">${wEsc(f.film)}</span>
      <span class="kn-dim">${KINO_LANG[f.lang]||''}, ${f.clips.length} ta lavha${staff?'':', '+done+' tasi bajarilgan'}</span></button>`;
  }).join('');
  return `<div class="topbar"><div><h1>🎬 Kino-diktant</h1><p>Lavhani eshiting va aytilgan gapni yozing.</p></div>
    ${staff?`<div style="display:flex;gap:8px;flex-wrap:wrap;"><button class="btn outline" onclick="kinoState.report=true;renderMain()">Natijalar</button><button class="btn gold" onclick="kinoNew()">Lavha qo'shish</button></div>`:''}</div>
    ${langs.length>1?`<div style="display:flex;gap:8px;margin-bottom:12px;">${[['','Hammasi'],...langs.map(l=>[l,KINO_LANG[l]])].map(([k,l])=>`<button class="btn sm ${S.lang===k?'gold':'outline'}" onclick="kinoState.lang='${k}';renderMain()">${l}</button>`).join('')}</div>`:''}
    ${cards ? `<div class="kn-films">${cards}</div>` : `<div class="card"><div class="empty">${staff?"Hali lavha yo'q. \"Lavha qo'shish\" tugmasini bosing.":"Hali lavha qo'shilmagan. Tez orada shu yerda chiqadi."}</div></div>`}`;
}
function kinoArg(s){ return JSON.stringify(String(s)).replace(/&/g,'&amp;').replace(/'/g,'&#39;').replace(/</g,'&lt;'); }
function kinoReload(){ kinoState.loaded = false; kinoState.error = ''; renderMain(); }
function kinoOpenFilm(k){ kinoStop(); kinoState.film = k; kinoState.clip = null; renderMain(); window.scrollTo(0,0); }
function kinoBack(){ kinoStop(); if(kinoState.clip) kinoState.clip = null; else { kinoState.film = null; kinoState.report = false; } renderMain(); }
function kinoFilmHtml(film, staff){
  const admin = isAdminNow();
  const rows = film.clips.map((c,i)=>{
    const r = kinoRes(c.id);
    const st = staff ? '' : r ? `<span class="pill ${r.best>=90?'green':'gold'}">${r.best}%</span>` : '<span class="pill gray">Yangi</span>';
    return `<div class="card kn-row"><div><b>${i+1}-lavha</b> <span class="kn-dim">${wEsc(c.level||'')} ${Math.max(1,Math.round(c.endSec-c.startSec))} soniya</span>${staff?`<div>${wEsc(c.text)}</div><div class="kn-dim">${kinoFmt(c.startSec)} – ${kinoFmt(c.endSec)}${c.translation?', '+wEsc(c.translation):''}</div>`:''}</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">${st}<button class="btn sm gold" onclick="kinoOpenClip('${c.id}')">${staff?'Sinab ko\'rish':r?'Qayta yozish':'Boshlash'}</button>
      ${staff?`<button class="btn sm outline" onclick="kinoEdit('${c.id}')">Tahrirlash</button>`:''}${admin?`<button class="btn sm outline" style="color:var(--rose);" onclick="kinoDelete('${c.id}')">O'chirish</button>`:''}</div></div>`;
  }).join('');
  return `<div class="topbar"><div><h1>${wEsc(film.film)}</h1><p>${KINO_LANG[film.lang]||''}, ${film.clips.length} ta lavha</p></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;"><button class="btn outline" onclick="kinoBack()">← Filmlar</button>${staff?`<button class="btn gold" onclick="kinoNew(kinoState.film)">Lavha qo'shish</button>`:''}</div></div>${rows}`;
}
function kinoOpenClip(id){ kinoStop(); Object.assign(kinoState, {clip:id, draft:'', gaps:{}, result:null}); renderMain(); window.scrollTo(0,0); }
function kinoMode(m){ Object.assign(kinoState, {mode:m, result:null, draft:'', gaps:{}}); kinoDrawWork(); }
function kinoCurClip(){ return (DB.filmClips||[]).find(c=>c.id===kinoState.clip); }
function kinoClipHtml(film, c){
  const i = film.clips.indexOf(c);
  setTimeout(()=>{ kinoMountPlayer(c.youtubeId); kinoDrawWork(); }, 0);
  return `<div class="topbar"><div><h1>${wEsc(film.film)}</h1><p>${i+1}-lavha, jami ${film.clips.length} ta</p></div><button class="btn outline" onclick="kinoBack()">← Lavhalar</button></div>
    <div class="card kn-stage"><div id="kn-player" class="kn-player"></div><div id="kn-msg" class="kn-dim" role="status">Video yuklanmoqda...</div>
      <div class="kn-btns"><button class="btn gold" onclick="kinoHear(false)">▶ Eshitish</button><button class="btn outline" onclick="kinoHear(true)">Sekinroq (0.75x)</button></div>
      <div id="kn-work"></div></div>`;
}
function kinoHear(slow){ const c = kinoCurClip(); if(c) kinoPlayRange(c.startSec, c.endSec, slow); }
function kinoDrawWork(){
  const el = document.getElementById('kn-work'), c = kinoCurClip(); if(!el || !c) return;
  const S = kinoState;
  if(S.result){
    const r = S.result, films = kinoFilms(), f = films.find(x=>x.key===S.film), next = f && f.clips[f.clips.indexOf(f.clips.find(x=>x.id===c.id))+1];
    el.innerHTML = `<div class="kn-score ${r.pct===100?'full':''}">${r.pct===100?"Hammasi to'g'ri! 100%":r.pct+"% to'g'ri"}</div>
      <div class="kn-res">${kinoResultHtml(r)}</div>
      ${r.pct<100?`<div class="kn-legend"><span class="kn-w ok">to'g'ri</span> <span class="kn-w bad"><s>xato</s> <b>to'g'risi</b></span> <span class="kn-w miss">+ tushib qolgan</span> <span class="kn-w extra"><s>ortiqcha</s></span></div>`:''}
      <div class="kn-sub"><div class="kn-line">${wEsc(c.text)}</div>${c.translation?`<div>${wEsc(c.translation)}</div>`:''}${c.note?`<div class="kn-note">${wEsc(c.note)}</div>`:''}</div>
      <div id="kn-saved" class="kn-dim" role="status"></div>
      <div class="kn-btns"><button class="btn outline" onclick="kinoRetry()">Qayta yozish</button>${next?`<button class="btn gold" onclick="kinoOpenClip('${next.id}')">Keyingi lavha</button>`:`<button class="btn gold" onclick="kinoBack()">Lavhalar ro'yxati</button>`}</div>`;
    return;
  }
  const g = S.mode==='gap' ? kinoGapPlan(c.text) : null;
  el.innerHTML = `<div class="kn-modes"><button class="btn sm ${S.mode==='full'?'gold':'outline'}" onclick="kinoMode('full')">To'liq yozish</button><button class="btn sm ${S.mode==='gap'?'gold':'outline'}" onclick="kinoMode('gap')">Bo'sh joylarni to'ldirish</button></div>
    ${g ? `<div class="kn-gaps">${g.parts.map((p,i)=>{ if(!g.hide.includes(i)) return wEsc(p); const m = p.match(/^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/u); return wEsc(m[1])+`<input class="kn-in" data-i="${i}" aria-label="Tushib qolgan so'z" autocomplete="off" autocapitalize="off" spellcheck="false" style="width:${Math.max(4,m[2].length+2)}ch" value="${wEsc(S.gaps[i]||'')}" oninput="kinoState.gaps[${i}]=this.value" onkeydown="if(event.key==='Enter')kinoCheck()">`+wEsc(m[3]); }).join('')}</div>`
      : `<textarea id="kn-text" rows="3" lang="${c.lang}" aria-label="Eshitgan gapingiz" placeholder="Eshitgan gapingizni shu yerga yozing" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" oninput="kinoState.draft=this.value" onkeydown="if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();kinoCheck();}">${wEsc(S.draft)}</textarea>`}
    <div class="kn-dim">Katta-kichik harf, tinish belgilari va е/ё farqi xato hisoblanmaydi.</div>
    <div class="kn-btns"><button class="btn gold" onclick="kinoCheck()">Tekshirish</button></div>`;
}
function kinoRetry(){ Object.assign(kinoState, {result:null, draft:'', gaps:{}}); kinoDrawWork(); }
async function kinoCheck(){
  const S = kinoState, c = kinoCurClip(); if(!c || S.result) return;
  let typed = S.draft;
  if(S.mode==='gap'){
    const g = kinoGapPlan(c.text);
    if(!g.hide.some(i=>kinoWords(S.gaps[i]).length)){ kinoMsg("Avval bo'sh joylarni to'ldiring."); return; }
    typed = g.parts.map((p,i)=>g.hide.includes(i) ? (S.gaps[i]||'') : p).join('');
  }
  if(!kinoWords(typed).length){ kinoMsg('Avval eshitgan gapingizni yozing.'); return; }
  kinoMsg('');
  let r = kinoCompare(c.text, typed);
  if(S.mode==='gap'){ const n = kinoGapPlan(c.text).hide.length, wrong = r.ops.filter(o=>o[0]!=='ok').length; r.pct = Math.max(0, Math.round((n-Math.min(n,wrong))*100/n)); }
  S.result = r; kinoDrawWork();
  await kinoSave(c, r.pct, S.mode);
}
async function kinoSave(c, pct, mode){
  const s = kinoStudent(), say = t=>{ const el = document.getElementById('kn-saved'); if(el) el.textContent = t; };
  if(!s || curUser().role!=='student') return;
  if(typeof VIEW_AS!=='undefined' && VIEW_AS) return;
  const old = kinoRes(c.id), now = new Date().toISOString();
  try{
    if(old){ const upd = {best:Math.max(old.best||0,pct), attempts:(old.attempts||0)+1, updatedAt:now}; await updateRow('film_results', old.id, upd); Object.assign(old, upd); }
    else { const row = await insertRow('film_results', {studentId:s.id, clipId:c.id, first:pct, best:pct, attempts:1, mode, updatedAt:now}); DB.filmResults.push(row); }
  }catch(e){ console.error(e); say("Natija saqlanmadi. Internetni tekshirib, qayta yozib ko'ring."); }
}

/* --------- o'qituvchi: natijalar --------- */
function kinoReportHtml(films){
  const total = (DB.filmClips||[]).length, by = new Map();
  (DB.filmResults||[]).forEach(r=>{ if(!by.has(r.studentId)) by.set(r.studentId, []); by.get(r.studentId).push(r); });
  const me = curUser(), t = me.role==='teacher' ? DB.teachers.find(x=>x.userId===me.id) : null;
  const avg = (a,k)=>Math.round(a.reduce((x,r)=>x+(r[k]||0),0)/a.length);
  const rows = [...by].map(([sid,a])=>{ const s = DB.students.find(x=>x.id===sid); if(!s || (t && !sTeachers(s).includes(t.id))) return null; const su = DB.users.find(x=>x.id===s.userId); return {name:su?su.name:'—', n:a.length, first:avg(a,'first'), best:avg(a,'best')}; }).filter(Boolean).sort((a,b)=>b.n-a.n || b.best-a.best)
    .map(x=>`<tr><td>${wEsc(x.name)}</td><td>${x.n} / ${total}</td><td>${x.first}%</td><td>${x.best}%</td></tr>`).join('');
  return `<div class="topbar"><div><h1>Kino-diktant natijalari</h1></div><button class="btn outline" onclick="kinoBack()">← Filmlar</button></div>
    <div class="card"><table><thead><tr><th>O'quvchi</th><th>Bajarilgan lavhalar</th><th>Birinchi urinishda</th><th>Eng yaxshisi</th></tr></thead><tbody>${rows||`<tr><td colspan="4" class="empty">Hali hech kim lavha yozmagan.</td></tr>`}</tbody></table></div>`;
}

/* --------- o'qituvchi: lavha kiritish --------- */
function kinoNew(filmKey){
  kinoStop();
  const f = filmKey ? kinoFilms().find(x=>x.key===filmKey) : null, last = f && f.clips[f.clips.length-1];
  kinoState.edit = {id:null, film:f?f.film:'', lang:f?f.lang:'ru', url:last?'https://youtu.be/'+last.youtubeId:'', start:'', end:'', text:'', translation:'', note:'', level:last?last.level||'':''};
  renderMain(); window.scrollTo(0,0);
}
function kinoEdit(id){
  kinoStop(); const c = DB.filmClips.find(x=>x.id===id); if(!c) return;
  kinoState.edit = {id, film:c.film, lang:c.lang, url:'https://youtu.be/'+c.youtubeId, start:kinoFmt(c.startSec), end:kinoFmt(c.endSec), text:c.text, translation:c.translation||'', note:c.note||'', level:c.level||''};
  renderMain(); window.scrollTo(0,0);
}
function kinoSet(k, v){ if(kinoState.edit) kinoState.edit[k] = v; }
function kinoEditClose(){ kinoStop(); kinoState.edit = null; renderMain(); }
function kinoLoadUrl(){ const id = kinoYtId(kinoState.edit.url); if(!id){ kinoMsg("YouTube havolasi noto'g'ri."); return; } kinoMsg('Video yuklanmoqda...'); kinoMountPlayer(id); }
function kinoNow(k){
  if(!kinoPlayer){ kinoMsg('Avval videoni yuklang.'); return; }
  const v = kinoFmt(kinoPlayer.getCurrentTime()); kinoSet(k, v); const el = document.getElementById('kn-'+k); if(el) el.value = v;
}
function kinoTry(){ const a = kinoSec(kinoState.edit.start), b = kinoSec(kinoState.edit.end); if(a==null || b==null || b<=a){ kinoMsg("Boshlanish va tugash vaqtini to'g'ri kiriting, masalan 12:35.5"); return; } kinoMsg(''); kinoPlayRange(a, b, false); }
function kinoEditHtml(){
  const E = kinoState.edit, films = [...new Set((DB.filmClips||[]).map(c=>c.film))];
  if(kinoYtId(E.url)) setTimeout(kinoLoadUrl, 0);
  const inp = (k,label,ph)=>`<label class="kn-f">${label}<input type="text" id="kn-${k}" value="${wEsc(E[k])}" placeholder="${ph||''}" oninput="kinoSet('${k}',this.value)"${k==='film'?' list="kn-films"':''}></label>`;
  return `<div class="topbar"><div><h1>${E.id?'Lavhani tahrirlash':'Yangi lavha'}</h1></div><button class="btn outline" onclick="kinoEditClose()">Bekor qilish</button></div>
    <div class="card kn-stage">
      <div class="kn-2">${inp('film','Film nomi','Иван Васильевич меняет профессию')}<label class="kn-f">Til<select onchange="kinoSet('lang',this.value)">${Object.entries(KINO_LANG).map(([k,l])=>`<option value="${k}" ${E.lang===k?'selected':''}>${l}</option>`).join('')}</select></label></div>
      <datalist id="kn-films">${films.map(f=>`<option value="${wEsc(f)}">`).join('')}</datalist>
      <label class="kn-f">Rasmiy YouTube havolasi<span style="display:flex;gap:8px;"><input type="text" value="${wEsc(E.url)}" placeholder="https://www.youtube.com/watch?v=..." oninput="kinoSet('url',this.value)"><button class="btn outline" onclick="kinoLoadUrl()">Yuklash</button></span></label>
      <div id="kn-player" class="kn-player"></div><div id="kn-msg" class="kn-dim" role="status"></div>
      <div class="kn-2">
        <label class="kn-f">Boshlanishi<span style="display:flex;gap:8px;"><input type="text" id="kn-start" value="${wEsc(E.start)}" placeholder="12:35" oninput="kinoSet('start',this.value)"><button class="btn outline" onclick="kinoNow('start')">Hozirgi vaqt</button></span></label>
        <label class="kn-f">Tugashi<span style="display:flex;gap:8px;"><input type="text" id="kn-end" value="${wEsc(E.end)}" placeholder="12:41" oninput="kinoSet('end',this.value)"><button class="btn outline" onclick="kinoNow('end')">Hozirgi vaqt</button></span></label></div>
      <div class="kn-btns"><button class="btn outline" onclick="kinoTry()">▶ Lavhani tinglab ko'rish</button></div>
      <label class="kn-f">Aytilgan gap<textarea rows="2" oninput="kinoSet('text',this.value)">${wEsc(E.text)}</textarea></label>
      ${inp('translation','O\'zbekcha tarjimasi')}
      <label class="kn-f">Izoh: ibora qachon ishlatiladi, misollar<textarea rows="3" oninput="kinoSet('note',this.value)">${wEsc(E.note)}</textarea></label>
      <label class="kn-f" style="max-width:160px;">Daraja<select onchange="kinoSet('level',this.value)">${['','A1','A2','B1','B2','C1'].map(l=>`<option ${E.level===l?'selected':''} value="${l}">${l||'Tanlanmagan'}</option>`).join('')}</select></label>
      <div class="err" id="kn-err"></div>
      <div class="kn-btns"><button class="btn gold" id="kn-save" onclick="kinoSaveClip()">Saqlash</button></div></div>`;
}
async function kinoSaveClip(){
  const E = kinoState.edit, err = document.getElementById('kn-err'), btn = document.getElementById('kn-save');
  const a = kinoSec(E.start), b = kinoSec(E.end), vid = kinoYtId(E.url), bad = t=>{ err.textContent = t; };
  if(!E.film.trim()) return bad('Film nomini kiriting.');
  if(!vid) return bad("YouTube havolasi noto'g'ri.");
  if(a==null || b==null || b<=a) return bad("Vaqtni to'g'ri kiriting, masalan 12:35 va 12:41.");
  if(b-a>60) return bad('Lavha 60 soniyadan qisqa bo\'lsin.');
  if(!kinoWords(E.text).length) return bad('Aytilgan gapni kiriting.');
  bad(''); btn.disabled = true;
  const film = E.film.trim(), key = E.lang+'|'+film;
  const row = {film, lang:E.lang, youtubeId:vid, startSec:a, endSec:b, text:E.text.trim().replace(/\s+/g,' '), translation:E.translation.trim(), note:E.note.trim(), level:E.level};
  try{
    if(E.id) Object.assign(DB.filmClips.find(x=>x.id===E.id), await updateRow('film_clips', E.id, row));
    else { row.sort = Math.max(0, ...DB.filmClips.filter(c=>c.lang+'|'+c.film===key).map(c=>c.sort||0))+1; DB.filmClips.push(await insertRow('film_clips', row)); }
  }catch(e){ console.error(e); btn.disabled = false; return bad('Saqlanmadi: '+((e&&e.message)||'')); }
  kinoStop(); Object.assign(kinoState, {edit:null, film:key, clip:null}); renderMain(); window.scrollTo(0,0);
}
async function kinoDelete(id){
  if(!confirm("Lavha va unga tegishli natijalar o'chiriladi. O'chiraymi?")) return;
  try{ await deleteRow('film_clips', id); }catch(e){ alert("O'chirilmadi: "+((e&&e.message)||'')); return; }
  DB.filmClips = DB.filmClips.filter(c=>c.id!==id); DB.filmResults = DB.filmResults.filter(r=>r.clipId!==id);
  if(!kinoFilms().some(f=>f.key===kinoState.film)) kinoState.film = null;
  renderMain();
}
async function toggleKinoAccess(id){
  const s = DB.students.find(x=>x.id===id); if(!s) return; const nv = !s.kinoEnabled;
  try{ await updateRow('students', id, {kinoEnabled:nv}); s.kinoEnabled = nv; }
  catch(e){ alert("Saqlanmadi: "+((e&&e.message)||'')+" (kino_diktant.sql ishga tushirilganmi?)"); return; }
  renderMain();
}
document.head.insertAdjacentHTML('beforeend', `<style>
.kn-films{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:14px}
.kn-film{display:flex;flex-direction:column;gap:6px;text-align:left;font:inherit;color:inherit;cursor:pointer;padding:12px}
.kn-film img{width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:10px;background:#0002}
.kn-film-t{font-weight:700;font-size:16px}
.kn-film:focus-visible{outline:3px solid var(--gold)}
.kn-dim{color:var(--text-dim);font-size:13px;line-height:1.5}
.kn-row{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:10px}
.kn-row>div:first-child{flex:1 1 240px;min-width:0}
.kn-stage{max-width:760px}
.kn-player{position:relative;width:100%;aspect-ratio:16/9;background:#000;border-radius:12px;overflow:hidden;margin-bottom:8px}
.kn-player iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.kn-btns,.kn-modes{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}
#kn-text{width:100%;font-size:18px;line-height:1.5}
.kn-gaps{font-size:20px;line-height:2.3}
.kn-gaps .kn-in{display:inline-block;margin:0 2px;padding:3px 6px;font-size:18px;text-align:center;max-width:100%}
.kn-score{font-size:22px;font-weight:800;margin:14px 0 8px}
.kn-res{font-size:19px;line-height:2.2}
.kn-legend{font-size:13px;line-height:2.2;margin-top:4px}
.kn-w{padding:3px 7px;border-radius:7px;color:#1d2433;white-space:nowrap}
.kn-w.ok{background:#cdeed8}.kn-w.bad{background:#fbd5d3}.kn-w.miss{background:#fde9b8}.kn-w.extra{background:#e3e3ea}
.kn-w.bad s{color:#a3201a}.kn-w i{font-style:normal;font-weight:800;text-decoration:underline 2px}
.kn-w.bad b{color:#14602f}
.kn-sub{margin-top:14px;padding:14px;border:1px solid var(--border);border-radius:12px;line-height:1.55}
.kn-line{font-size:18px;font-weight:700}.kn-note{margin-top:8px;white-space:pre-line}
.kn-2{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:0 12px}
.kn-f{display:block;margin:10px 0;font-size:13px;font-weight:600}
#kn-text,.kn-f textarea{font-family:inherit}
.kn-f input,.kn-f select,.kn-f textarea{width:100%;margin-top:4px;min-width:0}.kn-f .btn{white-space:nowrap;margin-top:4px}
</style>`);

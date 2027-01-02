const $=id=>document.getElementById(id)
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const rome={timeZone:'Europe/Rome'},today=()=>new Date().toLocaleDateString('sv-SE',rome)
const fmt=(d,o={day:'numeric',month:'short'})=>new Date(d.length===10?d+'T12:00Z':d).toLocaleDateString('it-IT',{...rome,...o})
const shift=(day,n)=>new Date(Date.parse(day)+86400000*n).toISOString().slice(0,10)
const num=n=>n==null?'—':n.toFixed(2).replace('.',','),pct=n=>Math.round(n*100)+'%'
const paths=['M3 5h18v16H3z M3 10h18 M7 3v4 M17 3v4','M3 19V9 M10 19V4 M17 19v-7','M2 17l7-7 4 4 8-9 M14 5h7v7','M6 3h12v18l-6-4-6 4z','M3 4h18v5a3 3 0 0 0 0 6v5H3v-5a3 3 0 0 0 0-6V4z M14 4v4 M14 10v4 M14 16v4']
const tabs=['Giornata','Pronostici','Quote','Salvate','Schedine','Esperti','Archivio','Performance']
const menu=['Tutti','Combo',...families,combo,'1','X','2','1X','X2','12','Goal','No Goal','Over 1,5','Over 2,5','Over 3,5','Under 1,5','Under 2,5','Under 3,5','Multigol 2–4']
const options=(items,first)=>items.map((s,i)=>'<option value="'+esc(s)+'">'+esc(i?s:first)+'</option>').join('')
onlyLive=location.hash==='#live'
if(location.hash==='#quota40')selectedTarget=40
let day=today(),stamp=day,view=({'#quota40':4,'#schedine':4,'#esperti':5,'#storico':6,'#archivio':6,'#performance':7})[location.hash]||0,all=[],data,notes=[],rows=[],active,market,calendar
let book={}
try{book=JSON.parse(localStorage.fpBook||'{}')}catch{}
function syncTab(){
 history.replaceState(null,'',location.pathname+location.search+({4:selectedTarget===40?'#quota40':'#schedine',5:'#esperti',6:'#archivio',7:'#performance'}[view]||(view===0&&onlyLive?'#live':'')))
}
function save(){
 try{localStorage.fpBook=JSON.stringify(book)}catch{alert('Memoria locale non disponibile. Modifiche valide solo in questa sessione.')}
}

const historyOf=f=>data?.prices?.[key(f)]||{}
const timeNow=()=>new Date().toLocaleTimeString('it-IT',{...rome,hour:'2-digit',minute:'2-digit'})
const openGame=f=>!f.closed&&!f.done&&!!f.time&&(f.date>today()||f.date===today()&&f.time&&f.time>timeNow())
const name=f=>esc(f.home)+' – '+esc(f.away)
let loadError='',lastLoad=0
async function load(){
 if($('refresh').disabled)return
 $('refresh').disabled=true
 try{
 const failed=[]
 const get=async p=>{
   for(let j=0;j<2;j++){
     try{
       const fast=p==='scout'||p==='fixtures'
       const v=fast||j?Math.floor(Date.now()/60000)+'-'+j:'live220a'
       const r=await fetch('data/'+p+'.json?v='+v,{cache:fast?'no-store':'default',signal:AbortSignal.timeout(16000)})
       if(!r.ok)throw Error(p)
       const obj=await r.json()
       if(p==='fixtures'&&!obj.fixtures?.length||p==='scout'&&!obj.leagues)throw Error(p)
       return obj
     }catch(err){if(!j)await new Promise(r=>setTimeout(r,700))}
   }
   failed.push(p)
   return null
 }
 const [c,d,i,m,ed,v]=await Promise.all(['fixtures','scout','italy-fixtures','manual-analysis','editorial','replays'].map(get))
 loadError=failed.length?'Download incompleto · '+failed.join(', '):''
 if(!c||calendar&&failed.length||data?.checked&&d?.checked&&d.checked<data.checked)throw Error(loadError||'Versione precedente ricevuta')
 const e=ed||{}
 lastLoad=Date.now()
 calendar=c;data=d;notes=m?.matches||[]
 editorial=e
 all=baseGames=schedule(c,i,d,e)
 prepareData(data,e,all)
 tips=data?.tips||combineTips(null,e)
 archiveSource=aggregateArchive(d,e,m,v)
 applyLive()
 const l=$('league').value
 $('league').innerHTML=options(['Tutti',...[...new Set(all.map(f=>f.league))].sort()],'Campionati')
 $('league').value=l||'Tutti'
 refreshView();pollLive()
 }catch(e){loadError=e.message;if(calendar){render();return} $('content').textContent='Calendario non disponibile. Riprova con ↻.'}
 finally{$('refresh').disabled=false}
}
function describe(m){
 if(!m)return 'Dati insufficienti'
 if(m.blocked)return 'Solo analisi · '+esc(m.reasons[0])
 if(m.price&&!m.fresh)return 'Dato scaduto'
 if(m.mismatch)return 'Scarto dal mercato oltre 10 punti'
 if(m.drop)return trendLabel(m)
 if(m.ok)return 'Scarto favorevole · da verificare'
 if(m.warning)return 'Quota in salita · cautela'
 if(m.price)return m.source==='Football-Data'?'Media bookmaker':'Confronto '+m.source
 return m.projection?'Prezzo stimato dallo storico':'Solo statistica · quota assente'
}
function shield(s){
 const hue=[...s].reduce((n,c)=>n+c.charCodeAt(0)*13,0)%360
 return '<span class="shield" style="background:hsl('+hue+' 55% 37%)">'+esc(s.slice(0,3).toUpperCase())+'</span>'
}
function movement(m){
 return m.price?(m.source==='Football-Data'?'Media ':'Confronto ')+(m.shift==null?'':legPrice(m.first)+' → ')+legPrice(m.price):m.projection?'Stima '+num(m.projection):'Quota equa '+num(1/m.p)
}
function render(){
 if(view!==0||day!==today())onlyLive=false
 $('nav').innerHTML=[0,1,4,2,3].map(i=>'<button data-tab="'+i+'" class="'+((view===i||i===1&&view>=5)?'active':'')+'"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="'+paths[i]+'"/></svg> '+tabs[i]+'</button>').join('')
 $('title').textContent=tabs[view];$('date').value=day
 $('month').textContent=fmt(day,{month:'long',year:'numeric'})
 $('days').innerHTML=Array.from({length:7},(_,i)=>{
 const d=shift(day,i-3)
 return '<button data-day="'+d+'" class="'+(day===d?'active':'')+'">'+(d===today()?'Oggi':fmt(d,{weekday:'short'}))+'<strong>'+d.slice(-2)+'</strong></button>'
 }).join('')
 $('days').hidden=view>=6
 $('date').hidden=view>=6
 $('month').textContent=view>=6?'Rendimento':$('month').textContent
 document.querySelector('.filters').hidden=view>=6
 $('market').hidden=view===5
 if(view>=6){$('content').innerHTML=reviewMenu()+(view===6?archiveView():performanceView());return}
 const league=$('league').value,filter=view===5?'Tutti':$('market').value
 const matches=all.filter(f=>f.date===day&&(league==='Tutti'||f.league===league))
 rows=matches.filter(f=>view!==0||!onlyLive||running(f)).map(f=>{
 const model=data&&openGame(f)&&estimate(f,data)
 return {...f,model,...(model?select(model,historyOf(f),filter):{})}
 }).filter(f=>view===3?book[key(f)]?.star:view===1?f.model:view===2?f.model||Object.keys(historyOf(f)).length:true)
 if(view===5){$('content').innerHTML=reviewMenu()+expertView();return}
 const rank=f=>!f.top||f.top.mismatch||f.top.blocked||f.top.price&&!f.top.fresh?-1:f.top.merit
 if(view===1)rows.sort((a,b)=>rank(b)-rank(a))
 const best=rows.filter(f=>rank(f)>0).sort((a,b)=>rank(b)-rank(a))[0]
 let html=!data?'<p class="warn">Statistiche non disponibili.</p>':''
 if(view===0&&!onlyLive)rows.sort((a,b)=>Number(running(b))-Number(running(a)))
 if(best&&view<2){
 const m=best.top
 html+='<section class="hero"><svg viewBox="0 0 400 300" fill="none" stroke="#76efcd" stroke-width="3"><rect x="10" y="10" width="380" height="280"/><path d="M200 10v280M10 60h75v180H10M390 60h-75v180h75M10 106h30v88H10M390 106h-30v88h30"/><circle cx="200" cy="150" r="52"/><circle cx="200" cy="150" r="4"/></svg><div class="tag">'+(m.price?'In evidenza':'Studio statistico')+' · '+esc(best.league)+' · '+(best.time||'ora da definire')+'</div><h2>'+name(best)+'</h2><h3>'+esc(m.name)+' &nbsp; <em>'+pct(m.p)+'</em></h3><p>'+describe(m)+' · '+movement(m)+'<br>Gol stimati '+best.model.rates.map(num).join(' – ')+' · '+best.model.a.n+' e '+best.model.b.n+' gare analizzate</p><button class="cta" data-open="'+rows.indexOf(best)+'">Leggi l’analisi →</button></section>'
 }
 if(view===2)html+='<p>Football-Data pubblica le medie dei bookmaker coperti. Betscanner e 1x2.expert offrono confronti aggiuntivi. Le stime storiche sono separate. Tocca una partita per consultare lo storico.</p>'
 html+='<div class="row"><h2>'+(view===3?'Salvate del giorno':view===1?'Analisi ordinate':'Partite')+' · '+rows.length+'</h2><small>'+fmt(day)+'</small></div><div class="grid">'
 html+=rows.map((f,i)=>{
 const m=f.top,star=book[key(f)]?.star
 return '<article><div class="row"><small>'+esc(f.league)+' · '+(f.time||'Ora da definire')+'</small><button aria-label="Salva partita" aria-pressed="'+!!star+'" class="plain" data-star="'+i+'">'+(star?'★':'☆')+'</button></div>'+liveTeams(f)+
 (view===2?marketBoard(f,i,filter):running(f)||f.done?'':m?'<div class="pick"><div class="row"><b>'+esc(m.name)+'</b><b class="accent">'+pct(m.p)+'</b></div><div class="bar"><i style="width:'+pct(m.p)+'"></i></div><small>'+movement(m)+'<br>'+describe(m)+'<br>'+lineupStatus(f.model.context)+'</small></div>':'<p>'+(f.closed?'Gara non aperta':!openGame(f)?(f.done?'Risultato finale':'Prepartita chiuso o orario assente'):!f.model?'Statistiche insufficienti o datate':f.model.late?'In attesa delle distinte ufficiali':f.model.pending?'Statistiche in aggiornamento':f.picks.some(m=>m.price)&&!f.picks.some(m=>m.fresh)?'Quote scadute · solo analisi':'Nessuna selezione con questi dati')+'</p>')+
 (f.model?'<button data-open="'+i+'">'+(view===2?'Storico quote':'Analisi e quote')+' ↗</button>':'')+'</article>'
 }).join('')+'</div>'
 if(!rows.length){
 const next=all.find(f=>f.date>day&&(league==='Tutti'||league===f.league))
 html+='<section class="panel">'+(view===0&&onlyLive?'Nessuna diretta confermata per questo filtro.':view===3?'Usa ☆ per salvare una partita della giornata.':matches.length?'Nessuna analisi per questi filtri.':'Nessuna gara nel calendario disponibile.')+(next&&view!==3?' <button data-day="'+next.date+'">Vai al '+fmt(next.date)+' →</button>':'')+'</section>'
 }
 for(const n of notes.filter(n=>n.date===day&&(league==='Tutti'||n.competition===league)&&!view)){
 html+='<details class="panel"><summary>Studio in archivio · '+name(n)+'</summary><b>'+esc(n.pick)+'</b><p>'+esc(n.conclusion)+'</p>'+[...(n.analysis||[]),n.team_news].filter(Boolean).map(s=>'<p>'+esc(s)+'</p>').join('')+(n.sources||[]).filter(s=>/^https:/.test(s.url)).map(s=>'<p><a href="'+esc(s.url)+'">'+esc(s.name)+'</a></p>').join('')+'</details>'
 }
 if(view===0&&!onlyLive&&rows.some(f=>f.model))html='<button data-tab="4" class="shortcut row wide"><span>Schedine consigliate</span><b>2 · 3 · 10 · 20 · 40 →</b></button>'+html
 const expanded=new Set([...document.querySelectorAll('.fortyLeg[open]')].map(el=>el.dataset.event))
 $('content').innerHTML=(view===3?'':reviewMenu()+diagnostics())+liveBanner(matches)+(view===4?ticketView():html)
 for(const el of document.querySelectorAll('.fortyLeg'))if(expanded.has(el.dataset.event))el.open=true
 $('source').innerHTML='Calendario <a href="https://github.com/openfootball/football.json">OpenFootball</a> · '+fmt(calendar.generated_at)+' · Statistiche <a href="https://www.football-data.co.uk/">Football-Data</a>. Copertura parziale, soprattutto in Serie B. Dirette ESPN soggette a ritardi.'
}
function detail(f,k){
 if(!openGame(f)){ $('sheet').close();render();return }
 active=f;market=k
 const {a,b,rates,markets}=f.model
 const {picks}=select(f.model,historyOf(f),'Tutti')
 const m=picks.find(x=>x.name===k)
 const line=(l,x,y)=>'<div class="line"><b>'+x+'</b><span>'+l+'</span><b>'+y+'</b></div>'
 const form=t=>'<span class="form">'+[...t.form].map(c=>'<b class="'+c+'">'+c+'</b>').join('')+'</span>'
 const stronger=rates[0]>=rates[1]?f.home:f.away
 const prior=m.name===combo?'<p>La combinazione è riuscita in '+a.combo+' su '+a.halves+' gare del '+esc(f.home)+' e in '+b.combo+' su '+b.halves+' del '+esc(f.away)+'. Anche con molti gol totali basta un tempo a secco per perdere.</p>':'<p>Probabilità di almeno un gol per squadra secondo il modello · '+esc(f.home)+' '+pct(1-Math.exp(-rates[0]))+' · '+esc(f.away)+' '+pct(1-Math.exp(-rates[1]))+'.</p>'
 const odds='<section id="odds" class="panel"><div class="tag">'+esc(m.source||'Modello statistico')+'</div><h2>'+esc(m.name)+' · '+pct(m.p)+'</h2><p>Quota equa '+num(1/m.p)+' · '+describe(m)+'</p>'+
 (m.projection?'<p>Quota stimata <b class="accent">'+num(m.projection)+'</b> · storico di mercato e statistiche</p>':'')+
 movementPanel(m)+(m.series.at(-1)?.source==='1x2.expert'?'<p><a rel="noopener" target="_blank" href="'+esc(m.series.at(-1).link)+'">1x2.expert ↗</a> · media editoriale di 2–4 quote pubblicate.</p>':'')+'</section>'
 $('match').textContent=f.home+' – '+f.away
 $('detail').innerHTML='<p>'+esc(f.league)+' · '+fmt(f.date)+' · '+(f.time||'Orario da definire')+'</p>'+
 '<div class="row"><h3>'+esc(m.name)+'</h3><b class="accent">'+pct(m.p)+'</b></div><div class="bar"><i style="width:'+pct(m.p)+'"></i></div>'+
 '<p>La proiezione è di '+num(rates[0]+rates[1])+' gol complessivi. '+(Math.abs(rates[0]-rates[1])<.2?'Le due squadre sono vicine per produzione stimata.':esc(stronger)+' ha il vantaggio offensivo stimato.')+' '+esc(f.home)+' segna '+num(a.vg)+' gol in casa e ne subisce '+num(a.va)+'. '+esc(f.away)+' fuori casa segna '+num(b.vg)+' e ne subisce '+num(b.va)+'.</p>'+
 prior+(f.model.standings?.every(Number.isFinite)?line('Punti sul campo',...f.model.standings)+'<p>'+(f.model.nearby?'Le due squadre sono separate da tre punti o meno. ':'')+'Solo gare di campionato disponibili, senza penalizzazioni. Le motivazioni non sono quantificate.</p>':'')+'<p>Giorni dall’ultima gara nota · '+f.model.rest.join(' / ')+'</p>'+'<p class="warn">Esito contrario stimato al '+pct(1-m.p)+'.</p>'+featureText(m.feature)+evidence(f,m)+odds+'<section class="panel"><h3>Parere degli esperti'+voteText(m.vote)+'</h3>'+expertCard(f,m)+'</section>'+teamSheets(f)+comparisons(f)+
 '<h3>Confronto squadre</h3>'+line('Gol stimati',...rates.map(num))+line('Ultime 5 →',form(a),form(b))+line('Gare stagionali',a.n,b.n)+line('Ultima gara',fmt(a.last),fmt(b.last))+line('Gol fatti / gara',num(a.scored),num(b.scored))+line('Subiti / gara',num(a.against),num(b.against))+line('xG medi',num(a.xg),num(b.xg))+line('Gare casa / fuori',a.venue,b.venue)+
 '<section class="panel"><div class="tag">Multigol per tempo</div><h3>'+combo+' · '+(markets[combo]?pct(markets[combo]):'Dati insufficienti')+'</h3><p>Da 1 a 4 gol totali in ciascun tempo, anche della stessa squadra. Frequenza nelle gare con parziali disponibili.</p>'+line('Gare riuscite',a.combo+'/'+a.halves,b.combo+'/'+b.halves)+'<details><summary>Verifica su 775 gare</summary><p>Otto campionati, agosto–dicembre 2026, dati al 28 dicembre. Solo risultati precedenti al giorno di ogni gara. Stima media 55,6%, frequenza effettiva 56,1% (435/775). Errore quadratico medio 0,247 contro 0,250 assegnando sempre il 50%. Differenza modesta. Prova retrospettiva senza quote, non misura il rendimento economico.</p></details></section>'+
 pickMenu(picks,k)+
 '<details class="panel"><summary>Metodo e limiti</summary><p>La quota equa è il reciproco della probabilità statistica. Per simulare il prezzo di mercato uso l’80% di un modello delle quote medie storiche di chiusura e il 20% della probabilità statistica. Applico il margine mediano del campionato. Per gli altri mercati uso come riferimento il margine 1X2 per le doppie chance e quello dei totali 2,5 per i mercati sui gol.</p><p>Scarto percentuale assoluto medio sulle medie di chiusura di 263 partite di dicembre 2026, fino al 28 dicembre, con dati dei giorni precedenti · 10,5% contro 20,5% delle quote eque. Solo 1X2 e totali 2,5. Il confronto non valida i prezzi dei singoli operatori né le vincite.</p><p>Nel profilo base combiniamo gol (60%) e xG (40%, sostituiti dai gol se mancanti). Nel profilo base pesano la stagione per il 40%, le ultime cinque per il 30% e la sede per il 30%. Profilo in uso · '+(f.model.weightIndex||'base')+'. La validazione mensile verifica anche varianti con le ultime dieci, diverse percentuali xG e diversa correzione verso la media. La media tra attacco e difesa avversaria è corretta verso la media del campionato con cinque gare equivalenti nel profilo base e tiene conto del fattore campo.</p><p>Distribuzioni di Poisson indipendenti. Per i tempi dividiamo i gol attesi secondo i parziali osservati, con una base di 9 gol nel primo tempo su 20. Espulsioni, cambi tattici e dipendenza tra tempi possono alterare la stima.</p><p>Con almeno sei gare per squadra e due nella sede pertinente mostriamo le stime. La percentuale è la stima statistica di base. Le selezioni automatiche favoriscono le quote da 1,15 con uno scarto contenuto rispetto alla probabilità implicita. La graduatoria considera anche le frequenze nelle ultime cinque e in casa o fuori, i cambi in difesa, le assenze e i movimenti dello stesso mercato. Pesi sperimentali per la graduatoria · modello 30%, frequenze recenti e casa o trasferta 20%, formazioni 15%, mercato e movimento 15%, pareri confrontabili 10%, giorni di riposo 10%. Le informazioni mancanti non ricevono peso. Scarti e criticità riducono il punteggio. Il calo di almeno il 2% con crescita implicita di un punto e ultima quota non in rialzo è segnalato come ribasso. Se tutti gli esiti sono rilevati insieme rimuoviamo il margine normalizzando le probabilità implicite. L’Under 2,5 resta consultabile solo per analisi. Soglie sperimentali, senza convalida storica sulle quote. Una quota in movimento non dimostra un vantaggio.</p></details>'
 if(!$('sheet').open)$('sheet').showModal()

}
$('market').innerHTML=options(menu,'Mercati')
$('league').onchange=$('market').onchange=render
$('date').onchange=e=>{onlyLive=false;discarded.clear();day=e.target.value||today();render()}
$('reset').onclick=()=>{discarded.clear();day=today();$('league').selectedIndex=$('market').selectedIndex=0;view=0;onlyLive=false;syncTab();render()}
$('close').onclick=()=>$('sheet').close()
$('refresh').onclick=()=>{pollLive();load()}
document.addEventListener('click',e=>{
 const d=e.target.closest('button')?.dataset
 if(!d)return
 if(d.live){onlyLive=view!==0||!onlyLive;view=0;day=today();syncTab();render();pollLive();return}
 if(d.pin||d.unpin){followSlip(!!d.unpin);return}
 if(d.metric){metric=d.metric;render();return}
 if(d.unit){periodMode=d.unit;render();return}
 if(d.unfilter||d.archive){
   recordFilters={target:d.goal||'',day:d.archive==='all'?'':d.archive||'',scope:d.archive&&d.archive!=='all'?'all':'official',band:'',status:''}
   if(d.archive){historyType='Schedine';view=6;syncTab();scrollTo(0,0)}
   render();return
 }
 if(d.hist){historyType=d.hist;recordFilters.target='';render();return}
 ticketClick(d)
 if(d.day){discarded.clear();day=d.day;render()}
 if(d.tab!=null){onlyLive=false;view=+d.tab;syncTab();render();scrollTo(0,0)}
 if(d.star!=null){
 const r=book[key(rows[d.star])]??={odds:{}}
 r.star=!r.star;save();render()
 }
 if(d.period!=null){
   $('detail').querySelectorAll('[data-period]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.period===d.period)))
   $('detail').querySelectorAll('[data-table]').forEach(x=>x.hidden=x.dataset.table!==d.period)
 }
 if(d.open!=null){
 const f=rows[d.open]
 if(!f?.model)return
 const saved=Object.keys(historyOf(f)).find(k=>f.model.markets[k])
 const compared=tips[key(f)]?.find(t=>f.model.markets[t.market])?.market
 detail(f,f.picks[d.market]?.name||(view===5&&compared)||(view===2&&$('market').value==='Tutti'&&saved)||f.top?.name||f.picks[0].name)
 $('sheet').scrollTop=0
 }
 if(d.pick!=null){detail(active,active.picks[d.pick].name);$('sheet').scrollTop=0}
})
function refreshClock(){
 const newDay=today()
 if(newDay!==stamp){
   discarded.clear()
   if(day===stamp)day=newDay
   stamp=newDay
   $('sheet').close()
   if(calendar)render()
   load()
 }else if(!document.hidden){
   if($('sheet').open&&!openGame(active))$('sheet').close()
   if(!$('sheet').open){
     if(Date.now()-lastLoad>=180000&&!(view>=6&&document.querySelector('.record[open],.compare details[open]')))load()
     else if(calendar&&view<6)refreshView()
   }
 }
}
function nextHour(){
 setTimeout(()=>{refreshClock();nextHour()},3600010-Date.now()%3600000)
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden){refreshClock();pollLive()}})
window.addEventListener('pageshow',e=>{if(e.persisted)refreshClock()})
setInterval(pollLive,15000)
setInterval(refreshClock,30000)
nextHour()
load()

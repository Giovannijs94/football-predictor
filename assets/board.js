const $=id=>document.getElementById(id)
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const rome={timeZone:'Europe/Rome'},today=()=>new Date().toLocaleDateString('sv-SE',rome)
const fmt=(d,o={day:'numeric',month:'short'})=>new Date(d.length===10?d+'T12:00Z':d).toLocaleDateString('it-IT',{...rome,...o})
const shift=(day,n)=>new Date(Date.parse(day)+86400000*n).toISOString().slice(0,10)
const num=n=>n==null?'—':n.toFixed(2).replace('.',','),pct=n=>Math.round(n*100)+'%'
const paths=['M3 5h18v16H3z M3 10h18 M7 3v4 M17 3v4','M3 19V9 M10 19V4 M17 19v-7','M2 17l7-7 4 4 8-9 M14 5h7v7','M6 3h12v18l-6-4-6 4z','M3 4h18v5a3 3 0 0 0 0 6v5H3v-5a3 3 0 0 0 0-6V4z M14 4v4 M14 10v4 M14 16v4']
const tabs=['Giornata','Pronostici','Quote Sisal','Salvate','Schedine']
const menu=['Tutti',combo,'1','X','2','1X','X2','12','Goal','No Goal','Over 1,5','Over 2,5','Under 2,5','Under 3,5','Multigol 2–4']
const options=(items,first)=>items.map((s,i)=>'<option value="'+esc(s)+'">'+esc(i?s:first)+'</option>').join('')
let day=today(),stamp=day,view=location.hash==='#schedine'?4:0,all=[],data,notes=[],rows=[],active,market,calendar
let book={}
try{book=JSON.parse(localStorage.fpBook||'{}')}catch{}
function syncTab(){
 history.replaceState(null,'',location.pathname+location.search+(view===4?'#schedine':''))
}
function save(){
 try{localStorage.fpBook=JSON.stringify(book)}catch{alert('Memoria locale non disponibile. Modifiche valide solo in questa sessione.')}
}
const key=f=>[f.date,f.league,f.home,f.away].join('|')
const historyOf=f=>book[key(f)]?.odds||{}
const timeNow=()=>new Date().toLocaleTimeString('it-IT',{...rome,hour:'2-digit',minute:'2-digit'})
const openGame=f=>!f.done&&(f.date>today()||f.date===today()&&f.time&&f.time>timeNow())
const name=f=>esc(f.home)+' – '+esc(f.away)
function normalize(f){
 let time=f.kickoff_time?.slice(0,5)
 if(time&&['Premier League','Primeira Liga'].includes(f.league))time=String((+time.slice(0,2)+1)%24).padStart(2,'0')+time.slice(2)
 return {date:f.date.slice(0,10),time,league:f.league,home:aliases[f.home]||f.home,away:aliases[f.away]||f.away,done:f.goals_home!=null,score:f.goals_home+' – '+f.goals_away}
}
async function load(){
 $('refresh').disabled=true
 try{
 const get=async p=>{const r=await fetch('data/'+p+'.json',{cache:'no-store'});if(!r.ok)throw Error(p);return r.json()}
 const [c,d,i,m]=await Promise.all([get('fixtures'),get('scout').catch(()=>null),get('italy-fixtures').catch(()=>null),get('manual-analysis').catch(()=>null)])
 calendar=c;data=d;notes=m?.matches||[]
 const map=new Map()
 for(const f of [...(i?.fixtures||[]).map(normalize),...c.fixtures.map(normalize),...(d?.extra||[])])map.set(key(f),f)
 all=[...map.values()].sort((a,b)=>(a.date+(a.time||'99')).localeCompare(b.date+(b.time||'99')))
 const l=$('league').value
 $('league').innerHTML=options(['Tutti',...[...new Set(all.map(f=>f.league))].sort()],'Campionati')
 $('league').value=l||'Tutti'
 render()
 }catch(e){console.error(e);$('content').textContent='Calendario non disponibile. Riprova con ↻.'}
 finally{$('refresh').disabled=false}
}
function describe(m){
 if(!m)return 'Dati insufficienti'
 if(m.price&&!m.fresh)return 'Sisal da aggiornare'
 if(m.ok)return 'Scarto favorevole · da verificare'
 if(m.warning)return 'Quota in salita · cautela'
 if(m.price)return 'Nessuna selezione a questa quota'
 return m.projection?'Prezzo stimato dallo storico':'Solo statistica · quota assente'
}
function shield(s){
 const hue=[...s].reduce((n,c)=>n+c.charCodeAt(0)*13,0)%360
 return '<span class="shield" style="background:hsl('+hue+' 55% 37%)">'+esc(s.slice(0,3).toUpperCase())+'</span>'
}
function movement(m){
 return m.price?'Sisal '+(m.shift==null?'':legPrice(m.first)+' → ')+legPrice(m.price):m.projection?'Stima '+num(m.projection):'Quota equa '+num(1/m.p)
}
function render(){
 $('nav').innerHTML=[0,1,4,2,3].map(i=>'<button data-tab="'+i+'" class="'+(view===i?'active':'')+'"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="'+paths[i]+'"/></svg> '+tabs[i]+'</button>').join('')
 $('title').textContent=tabs[view];$('date').value=day
 $('month').textContent=fmt(day,{month:'long',year:'numeric'})
 $('days').innerHTML=Array.from({length:7},(_,i)=>{
 const d=shift(day,i-3)
 return '<button data-day="'+d+'" class="'+(day===d?'active':'')+'">'+(d===today()?'Oggi':fmt(d,{weekday:'short'}))+'<strong>'+d.slice(-2)+'</strong></button>'
 }).join('')
 const league=$('league').value,filter=$('market').value
 const matches=all.filter(f=>f.date===day&&(league==='Tutti'||f.league===league))
 rows=matches.map(f=>{
 const model=data&&openGame(f)&&estimate(f,data)
 return {...f,model,...(model?select(model,historyOf(f),filter):{})}
 }).filter(f=>view===3?book[key(f)]?.star:view===1?f.top:view===2?f.model||Object.keys(historyOf(f)).length:true)
 const rank=f=>f.top?.ok?1+f.top.gap:f.top?.price?-1:f.top?.p||0
 if(view===1)rows.sort((a,b)=>rank(b)-rank(a))
 const best=rows.filter(f=>rank(f)>0).sort((a,b)=>rank(b)-rank(a))[0]
 let html=!data?'<p class="warn">Statistiche non disponibili.</p>':''
 if(best&&view<2){
 const m=best.top
 html+='<section class="hero"><svg viewBox="0 0 400 300" fill="none" stroke="#76efcd" stroke-width="3"><rect x="10" y="10" width="380" height="280"/><path d="M200 10v280M10 60h75v180H10M390 60h-75v180h75M10 106h30v88H10M390 106h-30v88h30"/><circle cx="200" cy="150" r="52"/><circle cx="200" cy="150" r="4"/></svg><div class="tag">'+(m.ok?'Scarto maggiore':'Stima più alta')+' · '+esc(best.league)+' · '+(best.time||'ora da definire')+'</div><h2>'+name(best)+'</h2><h3>'+m.name+' &nbsp; <em>'+pct(m.p)+'</em></h3><p>'+describe(m)+' · '+movement(m)+'<br>Gol stimati '+best.model.rates.map(num).join(' – ')+' · '+best.model.a.n+' e '+best.model.b.n+' gare analizzate</p><button class="cta" data-open="'+rows.indexOf(best)+'">Leggi l’analisi →</button></section>'
 }
 if(view===2)html+='<p>Quote Sisal inserite da te su questo dispositivo. Apri una gara e registra più rilevazioni dello stesso mercato per confrontarle.</p>'
 html+='<div class="row"><h2>'+(view===3?'Salvate del giorno':view===1?'Stime ordinate':'Partite')+' · '+rows.length+'</h2><small>'+fmt(day)+'</small></div><div class="grid">'
 html+=rows.map((f,i)=>{
 const m=f.top,star=book[key(f)]?.star,series=Object.entries(historyOf(f))
 return '<article><div class="row"><small>'+esc(f.league)+' · '+(f.done?f.score:f.time||'Ora da definire')+'</small><button aria-label="Salva partita" aria-pressed="'+!!star+'" class="plain" data-star="'+i+'">'+(star?'★':'☆')+'</button></div><div>'+[f.home,f.away].map(t=>'<div class="teams">'+shield(t)+esc(t)+'</div>').join('')+'</div>'+
 (view===2?series.map(([k,v])=>'<p>'+esc(k)+' · '+legPrice(v[0].price)+' → '+legPrice(v.at(-1).price)+'</p>').join('')||'<p>Nessuna quota inserita</p>':m?'<div class="pick"><div class="row"><b>'+m.name+'</b><b class="accent">'+pct(m.p)+'</b></div><div class="bar"><i style="width:'+pct(m.p)+'"></i></div><small>'+movement(m)+'<br>'+describe(m)+'</small></div>':'<p>'+(!openGame(f)?'Prepartita chiuso o orario assente':!f.model?'Statistiche insufficienti o datate':'Mercato senza dati')+'</p>')+
 (f.model?'<button data-open="'+i+'">'+(view===2?'Gestisci quote':'Analisi e quote')+' ↗</button>':'')+'</article>'
 }).join('')+'</div>'
 if(!rows.length){
 const next=all.find(f=>f.date>day&&(league==='Tutti'||league===f.league))
 html+='<section class="panel">'+(view===3?'Usa ☆ per salvare una partita della giornata.':matches.length?'Nessuna analisi per questi filtri.':'Nessuna gara nel calendario disponibile.')+(next&&view!==3?' <button data-day="'+next.date+'">Vai al '+fmt(next.date)+' →</button>':'')+'</section>'
 }
 for(const n of notes.filter(n=>n.date===day&&(league==='Tutti'||n.competition===league)&&!view)){
 html+='<details class="panel"><summary>Studio in archivio · '+name(n)+'</summary><b>'+esc(n.pick)+'</b><p>'+esc(n.conclusion)+'</p>'+[...(n.analysis||[]),n.team_news].filter(Boolean).map(s=>'<p>'+esc(s)+'</p>').join('')+(n.sources||[]).filter(s=>/^https:/.test(s.url)).map(s=>'<p><a href="'+esc(s.url)+'">'+esc(s.name)+'</a></p>').join('')+'</details>'
 }
 if(view===0&&rows.some(f=>f.model))html='<button data-tab="4" class="shortcut row wide"><span>Schedine consigliate</span><b>2 · 3 · 10 · 20 →</b></button>'+html
 $('content').innerHTML=view===4?ticketView():html
 $('source').innerHTML='Calendario <a href="https://github.com/openfootball/football.json">OpenFootball</a> · '+fmt(calendar.generated_at)+' · Statistiche <a href="https://www.football-data.co.uk/">Football-Data</a>. Copertura parziale, soprattutto in Serie B. Nessun aggiornamento live.'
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
 const odds='<section id="odds" class="panel"><div class="tag">Sisal · inserimento manuale</div><h2>'+m.name+' · '+pct(m.p)+'</h2><p>Quota equa '+num(1/m.p)+' · '+describe(m)+'</p>'+
 (m.projection?'<p>Quota stimata <b class="accent">'+num(m.projection)+'</b> · storico di mercato e statistiche</p>':'')+
 (m.price?'<p>'+movement(m)+' · Scarto modello − implicita '+num(100*m.gap)+' punti'+(m.shift==null?' · Serve una seconda rilevazione':' · Variazione implicita '+num(m.shift*100)+' punti')+'</p>':'')+
 '<form class="row" id="entry"><input required inputmode="decimal" id="price" aria-label="Quota Sisal" placeholder="Es. 1,85"><button class="cta">Registra</button></form>'+
 [...m.series].reverse().map(q=>'<div class="line"><small>'+new Date(q.time).toLocaleString('it-IT',rome)+'</small><b>'+legPrice(q.price)+'</b></div>').join('')+
 (m.price?'<button class="plain" id="undo">Rimuovi ultima</button>':'')+'<p>Salvataggio solo su questo dispositivo. Il confronto usa 1/quota, che include il margine del bookmaker.</p></section>'
 $('match').textContent=f.home+' – '+f.away
 $('detail').innerHTML='<p>'+esc(f.league)+' · '+fmt(f.date)+' · '+(f.time||'Orario da definire')+'</p>'+
 '<div class="row"><h3>'+m.name+'</h3><b class="accent">'+pct(m.p)+'</b></div><div class="bar"><i style="width:'+pct(m.p)+'"></i></div>'+
 '<p>La proiezione è di '+num(rates[0]+rates[1])+' gol complessivi. '+(Math.abs(rates[0]-rates[1])<.2?'Le due squadre sono vicine per produzione stimata.':esc(stronger)+' ha il vantaggio offensivo stimato.')+' '+esc(f.home)+' segna '+num(a.vg)+' gol in casa e ne subisce '+num(a.va)+'. '+esc(f.away)+' fuori casa segna '+num(b.vg)+' e ne subisce '+num(b.va)+'.</p>'+
 prior+'<p class="warn">Esito contrario stimato al '+pct(1-m.p)+'. Assenze e formazioni non incluse.</p>'+odds+
 '<h3>Confronto squadre</h3>'+line('Gol stimati',...rates.map(num))+line('Ultime 5 →',form(a),form(b))+line('Gare stagionali',a.n,b.n)+line('Ultima gara',fmt(a.last),fmt(b.last))+line('Gol fatti / gara',num(a.scored),num(b.scored))+line('Subiti / gara',num(a.against),num(b.against))+line('xG medi',num(a.xg),num(b.xg))+line('Gare casa / fuori',a.venue,b.venue)+
 '<section class="panel"><div class="tag">Multigol per tempo</div><h3>'+combo+' · '+(markets[combo]?pct(markets[combo]):'Dati insufficienti')+'</h3><p>Da 1 a 4 gol totali in ciascun tempo, anche della stessa squadra. Frequenza nelle gare con parziali disponibili.</p>'+line('Gare riuscite',a.combo+'/'+a.halves,b.combo+'/'+b.halves)+'<details><summary>Verifica su 775 gare</summary><p>Otto campionati, agosto–dicembre 2026, dati al 28 dicembre. Solo risultati precedenti al giorno di ogni gara. Stima media 55,6%, frequenza effettiva 56,1% (435/775). Errore quadratico medio 0,247 contro 0,250 assegnando sempre il 50%. Differenza modesta. Prova retrospettiva senza quote, non misura il rendimento economico.</p></details></section>'+
 '<h3>Tutti i mercati</h3><p>Tocca un mercato per confrontare le sue quote.</p>'+picks.map((p,i)=>'<button data-pick="'+i+'" class="row market '+(p.name===k?'active':'')+'"><span>'+p.name+'</span><small>'+(p.price?'Sisal '+legPrice(p.price):p.projection?'Stima '+num(p.projection):'Equa '+num(1/p.p))+'</small><b class="accent">'+pct(p.p)+'</b></button>').join('')+
 '<details class="panel"><summary>Metodo e limiti</summary><p>La quota equa è il reciproco della probabilità statistica. Per simulare il prezzo di mercato uso l’80% di un modello delle quote medie storiche di chiusura e il 20% della probabilità statistica. Applico il margine mediano del campionato. Per gli altri mercati uso come riferimento il margine 1X2 per le doppie chance e quello dei totali 2,5 per i mercati sui gol.</p><p>Scarto percentuale assoluto medio sulle medie di chiusura di 263 partite di dicembre 2026, fino al 28 dicembre, con dati dei giorni precedenti · 10,5% contro 20,5% delle quote eque. Solo 1X2 e totali 2,5. Il confronto non valida i prezzi di Sisal né le vincite.</p><p>Per attacco e difesa combiniamo gol (60%) e xG (40%, sostituiti dai gol se mancanti). Stagione 40%, ultime cinque 30%, casa o trasferta 30%. La media tra attacco e difesa avversaria è corretta verso la media del campionato con cinque gare equivalenti e tiene conto del fattore campo.</p><p>Distribuzioni di Poisson indipendenti. Per i tempi dividiamo i gol attesi secondo i parziali osservati, con una base di 9 gol nel primo tempo su 20. Espulsioni, cambi tattici e dipendenza tra tempi possono alterare la stima.</p><p>Con almeno sei gare per squadra e due nella sede pertinente mostriamo le stime. Senza quote ordiniamo per probabilità. Evidenziamo scarti di almeno 4 punti con probabilità ≥35%, ultima quota entro 6 ore e calo della probabilità implicita entro 2,5 punti dalla prima rilevazione. Soglie sperimentali, senza convalida storica sulle quote. Una quota in movimento non dimostra un vantaggio.</p></details>'
 if(!$('sheet').open)$('sheet').showModal()
 $('entry').onsubmit=e=>{
 e.preventDefault()
 if(!openGame(f)){ $('sheet').close();render();return }
 const input=$('price'),s=input.value.trim().replace(',','.')
 if(!/^\d{1,4}(\.\d{1,3})?$/.test(s)||Number(s)<=1){input.setCustomValidity('Inserisci una quota maggiore di 1');input.reportValidity();input.oninput=()=>input.setCustomValidity('');return}
 const rec=book[key(f)]??={odds:{}}
 ;(rec.odds[k]??=[]).push({time:Date.now(),price:Number(s)})
 save();detail(f,k);render()
 }
 if($('undo'))$('undo').onclick=()=>{
 const obj=historyOf(f)
 obj[k].pop()
 if(!obj[k].length)delete obj[k]
 save();detail(f,k);render()
 }
}
$('market').innerHTML=options(menu,'Mercati')
$('league').onchange=$('market').onchange=render
$('date').onchange=e=>{discarded.clear();day=e.target.value||today();render()}
$('reset').onclick=()=>{discarded.clear();day=today();$('league').selectedIndex=$('market').selectedIndex=0;view=0;syncTab();render()}
$('close').onclick=()=>$('sheet').close()
$('refresh').onclick=load
document.addEventListener('click',e=>{
 const d=e.target.closest('button')?.dataset
 if(!d)return
 ticketClick(d)
 if(d.day){discarded.clear();day=d.day;render()}
 if(d.tab!=null){view=+d.tab;syncTab();render();scrollTo(0,0)}
 if(d.star!=null){
 const r=book[key(rows[d.star])]??={odds:{}}
 r.star=!r.star;save();render()
 }
 if(d.open!=null){
 const f=rows[d.open]
 const saved=Object.keys(historyOf(f)).find(k=>f.model.markets[k])
 detail(f,(view===2&&$('market').value==='Tutti'&&saved)||f.top?.name||f.picks[0].name)
 $('sheet').scrollTop=0
 }
 if(d.pick!=null){detail(active,active.picks[d.pick].name);$('sheet').scrollTop=0}
})
setInterval(()=>{
 if(today()!==stamp){discarded.clear();if(day===stamp)day=today();stamp=today();$('sheet').close();load()}
 else if(calendar){if($('sheet').open&&!openGame(active))$('sheet').close();render()}
},30000)
load()

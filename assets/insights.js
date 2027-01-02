const localClock=ts=>new Date(ts).toLocaleString('it-IT',{...rome,day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})
const signed=n=>(n>0?'+':'')+n.toFixed(1).replace('.',',')
function trendLabel(m){
 if(!m.price)return 'Quota assente'
 if(m.change==null)return 'Prima rilevazione'
 if(Math.abs(m.change)<.00001)return 'Quota stabile'
 return (m.change<0?'↓ Ribasso ':'↑ Rialzo ')+signed(m.change*100)+'%'
}
function playerList(list){
 if(!list)return 'Dato non disponibile'
 return list.length?esc(list.join(', ').replaceAll('(Injured)','(infortunio)').replaceAll('(Suspended)','(squalifica)').replaceAll('(Ineligible)','(non convocabile)').replaceAll('(Illness)','(malattia)')):'Nessun nome segnalato'
}
function lineupStatus(c){
 if(c.teams.every(t=>t.confirmed))return 'Titolari pubblicati'
 if(c.teams.some(t=>t.conflict))return 'Probabili discordanti'
 if(c.teams.every(t=>t.sheet?.xi))return 'Probabili formazioni'
 return 'Formazioni da verificare'
}
function teamSheets(f){
 const c=f.model.context,n=c.news||{}
 const body=c.teams.map((t,i)=>{
   const {info,report,sheet,confirmed}=t
   const playerRows=(info?.leaders||[]).map(p=>'<div class="line"><span>'+esc(p.name)+'</span><small>'+[p.goals&&p.goals+' gol',p.assists&&p.assists+' assist'].filter(Boolean).join(' · ')+'</small></div>').join('')
   const conflict=t.conflict?'<p class="warn">Le fonti divergono su '+esc(n.check.player)+'. <a href="'+esc(n.check.link)+'" rel="noopener" target="_blank">'+esc(n.check.source)+'</a> lo prevede titolare. Serve la distinta.</p>':''
   const change=t.changed!=null?'<p>'+t.changed+' cambi rispetto all’ultima gara.</p>':''
   const lost=t.defensiveChanges.length?'<p class="warn">Portiere o difensori dell’ultima gara fuori dall’undici '+(confirmed?'pubblicato':'previsto')+' · '+esc(t.defensiveChanges.join(', '))+'</p>':''
   const prev=info?.previous
   const prior=prev?'<details><summary>Ultimo undici · '+fmt(prev.day)+'</summary><p>'+esc(prev.shape)+' · '+esc(prev.xi.join(', '))+'</p></details>':''
   const names=sheet?.xi?'<p><b>'+(confirmed?'Titolari ESPN':'Probabile')+' · '+esc(sheet.shape||'Modulo assente')+'</b></p><p class="names">'+esc(sheet.xi.join(' · '))+'</p>':'<p>Undici non disponibile</p>'
   return '<div class="teamSide"><h3>'+esc(i?f.away:f.home)+'</h3>'+names+conflict+change+lost+
    '<p><b>Indisponibili segnalati</b><br>'+playerList(report?.out)+'</p><p><b>In dubbio</b><br>'+playerList(report?.doubt)+'</p>'+prior+
    (playerRows?'<details><summary>Marcatori e assist · ESPN</summary>'+playerRows+'<p>Solo i valori disponibili tra i leader della squadra.</p></details>':'')+'</div>'
 }).join('')
 const links=Object.entries({preview:'The Stats Zone · probabili e assenze',espn:'ESPN · rose e statistiche'}).map(([k,label])=>n[k]?'<p><a target="_blank" rel="noopener" href="'+esc(n[k].link)+'">'+label+'</a> · '+localClock(n[k].checked)+'</p>':'').join('')
 return '<section class="panel"><div class="tag">'+lineupStatus(c)+'</div>'+body+links+'<p>Un’assenza dall’undici previsto può dipendere dal turnover. Le segnalazioni precedenti vanno confrontate con i titolari pubblicati.</p></section>'
}
function evidence(f,m){
 const {a,b,context:c}=f.model
 const x=c.recentX,goal=c.goals,shots=c.shots
 const hits=Number.isFinite(m.local)?'<p>'+esc(m.name)+' · '+a.counts[m.name]+'/'+a.venue+' in casa, '+b.counts[m.name]+'/'+b.venue+' fuori. Ultime 5 di ciascuna squadra · '+a.recentHits[m.name]+'/5 e '+b.recentHits[m.name]+'/5.</p>':''
 return '<section class="panel verdict"><div class="tag">'+(m.blocked?'Escluso dalle proposte':!m.fresh?'Solo analisi':'Lettura della partita')+'</div>'+
 [...m.reasons,...m.notes].map(t=>'<p class="warn">'+esc(t)+'</p>').join('')+hits+
 '<div class="pace">'+[['Gol totali',goal],['xG totali',x],['Tiri in porta',shots]].map(([k,v])=>'<span><b>'+num(v)+'</b>'+k+'</span>').join('')+'</div>'+
 '<small>Medie complessive per partita nelle ultime 5 gare di ciascuna squadra.</small>'+
 (c.pace.length?'<p>Segnali di gara aperta · '+esc(c.pace.join(', '))+'.</p>':'')+
 (c.teams.some(t=>t.missing&&!t.conflict)?'<p>'+c.teams.filter(t=>t.missing&&!t.conflict).map(t=>esc(t.scorer.name)+' ('+t.scorer.goals+' gol) '+(t.confirmed?'non parte titolare':'non è nell’undici previsto')).join('. ')+'.</p>':'')+
 '<p>'+lineupStatus(c)+' · '+esc(trendLabel(m))+'</p></section>'
}
function comparisons(f){
 const {a,b,context:c}=f.model
 const items=[['n','Gare'],['gf','Gol segnati'],['ga','Gol subiti'],['xg','xG creati'],['xga','xG concessi'],['shots','Tiri'],['concededShots','Tiri concessi'],['sot','Tiri in porta'],['allowed','In porta subiti'],['corners','Corner'],['againstCorners','Corner subiti'],['fouls','Falli'],['yellow','Gialli'],['red','Rossi'],['goals1','Gol totali 1T'],['goals2','Gol totali 2T'],['clean','Porta inviolata'],['blank','Senza segnare'],['over25','Over 2,5'],['over35','Over 3,5'],['btts','Entrambe a segno']]
 const val=(t,k)=>t?.[k]==null?'—':k==='n'?t.n:['clean','blank','over25','over35','btts'].includes(k)?t[k]+'/'+t.n:num(t[k])
 const table=(l,r)=>'<div class="stathead"><b>'+esc(f.home)+'</b><b>'+esc(f.away)+'</b></div>'+items.map(([k,label])=>'<div class="statrow"><b>'+val(l,k)+'</b><span>'+label+'</span><b>'+val(r,k)+'</b></div>').join('')
 const stats=[['Ultime 5',a.common?.recent,b.common?.recent],['Ultime 10',a.common?.ten,b.common?.ten],['Casa / fuori',a.split,b.split],['Stagione',a.common?.season,b.common?.season]]
 const results=[a,b].map((t,i)=>'<h3>'+esc(i?f.away:f.home)+'</h3>'+(t.common?.results||[]).slice().reverse().map(([day,opp,home,gf,ga])=>'<div class="line"><small>'+fmt(day)+'</small><span>'+esc(home?(i?f.away:f.home):opp)+' – '+esc(home?opp:(i?f.away:f.home))+'</span><b>'+(home?gf+'–'+ga:ga+'–'+gf)+'</b></div>').join('')).join('')
 const h2h=(c.news?.espn?.h2h||[]).map(([day,h,g,v,a])=>'<div class="line"><small>'+esc(day)+'</small><span>'+esc(h)+' – '+esc(a)+'</span><b>'+esc(g)+'–'+esc(v)+'</b></div>').join('')
 return '<section class="panel"><h3>Dati a confronto</h3><div class="periods">'+stats.map(([label],i)=>'<button data-period="'+i+'" aria-pressed="'+(i===0)+'">'+label+'</button>').join('')+'</div>'+stats.map(([,l,r],i)=>'<div data-table="'+i+'" '+(i?'hidden':'')+'>'+table(l,r)+'</div>').join('')+'<p>Medie per gara o frequenze sul campione. Il trattino indica un dato incompleto.</p><details><summary>Ultimi risultati</summary>'+results+'</details>'+(h2h?'<details><summary>Precedenti · ESPN</summary>'+h2h+'<p>Possono includere coppe e stagioni diverse. Non modificano la stima.</p></details>':'')+'</section>'
}
function movementPanel(m){
 if(!m.series.length)return '<p>Nessun prezzo rilevato per questo mercato.</p>'
 const sample=m.series.at(-1)
 const values=m.series.map(x=>x.price),lo=Math.min(...values),hi=Math.max(...values)
 const trend=values.length>=2?'<div class="spark" aria-hidden="true">'+values.map(v=>'<i style="height:'+(hi===lo?48:15+80*(v-lo)/(hi-lo))+'%"></i>').join('')+'</div>':''
 const direction=m.drop?'Ribasso coerente con le ultime rilevazioni. Pesa sulla graduatoria solo se i controlli statistici sono superati.':m.warning?'Movimento contrario, esito escluso.':''
 return '<div class="row"><b class="'+(m.drop?'accent':m.warning?'warn':'')+'">'+trendLabel(m)+'</b><small>'+m.series.length+' letture · max 24 h</small></div>'+trend+
 '<p>'+movement(m)+(m.shift==null?'':' · '+signed(100*m.shift)+' punti di probabilità '+(m.normalized?'al netto del margine':'implicita lorda'))+'</p>'+
 '<p>Rilevazione '+localClock(sample.time)+' · Implicita lorda '+pct(1/m.price)+' · Modello '+pct(m.p)+'</p>'+
 (sample.providers?proofLine(comparisonProof(sample,sample.kick)):'')+
 (sample.n?'<p>Campione di '+sample.n+' bookmaker · media '+legPrice(sample.mean)+' · mediana '+legPrice(sample.median)+' · intervallo '+legPrice(sample.low)+'–'+legPrice(sample.high)+'. La media generale della fonte può coprire più operatori.</p>':'<p>Mediana indisponibile per questa rilevazione.</p>')+
 (m.consensus!=null?'<p>Mercato senza margine '+pct(m.consensus)+' · Modello '+pct(m.p)+'</p>':'')+
 '<p>'+direction+' Il prezzo non indica il numero di puntate.</p><details><summary>Storico rilevazioni</summary>'+[...m.series].reverse().map(q=>'<div class="line"><small>'+localClock(q.time)+'</small><b>'+legPrice(q.price)+'</b></div>').join('')+'</details>'
}
function marketBoard(f,i,filter){
 const picks=(f.picks||[]).map((m,j)=>({...m,j})).filter(m=>m.price&&marketMatch(m.name,filter)).sort((a,b)=>Number(b.fresh)-Number(a.fresh)||(a.change??1)-(b.change??1))
 if(!picks.length)return '<p>Quote non disponibili per questo filtro.</p>'
 const buttons=picks.map(m=>'<button class="marketQuote" data-open="'+i+'" data-market="'+m.j+'"><span>'+esc(m.name)+'<small>'+esc(m.source)+' · '+localClock(m.series.at(-1).time)+'</small></span><span>'+legPrice(m.price)+'<small class="'+(m.drop?'accent':m.warning?'warn':'')+'">'+(m.fresh?trendLabel(m):'Scaduta')+'</small></span></button>')
 return buttons.slice(0,6).join('')+(buttons.length>6?'<details class="actions" data-live-key="quote'+esc(key(f))+'"><summary>Altre '+(buttons.length-6)+' quote</summary>'+buttons.slice(6).join('')+'</details>':'')
}
function playerEvidence(p){
 return esc(p.name)+' · '+p.hits+'/'+p.starts+' gare da titolare con questo esito. Stagione · '+p.matches+' presenze, '+p.goals+' gol, '+(p.assists??'n.d.')+' assist. '+(p.confirmed?'Titolare ufficiale.':'Titolarità non confermata.')
}
function featureText(feature){
 if(!feature)return ''
 let html='<div class="method"><div class="tag">'+esc(feature.group)+'</div>'
 if(feature.player)html+='<p>'+playerEvidence(feature.player)+'</p><p>Ultime cinque gare disponibili, solo partenze da titolare. Stima smussata con un successo e un insuccesso aggiunti al calcolo. Gol e assist nella stessa gara contano una volta sola. Campione ridotto. Esclusi gli eventi del sostituto.</p>'
 else if(feature.delta!=null)html+='<p>Scarto rispetto all’indipendenza · <b>'+signed(feature.delta*100)+' punti</b></p><p>Se gli esiti fossero indipendenti, la stima sarebbe '+pct(feature.independent)+'. Il modello somma le probabilità dei punteggi compatibili con entrambe le condizioni.'+(feature.group===families[9]?' Il risultato del primo tempo entra nel punteggio finale.':'')+'</p>'
 else html+='<p>Intervallo di gol inclusivo. Per i tempi si utilizzano i parziali storici disponibili.</p>'
 return html+'<small>Solo prezzi diretti del mercato completo. L’assenza di una quota esclude la selezione dalle schedine.</small></div>'
}
function pickMenu(picks,k){
 const groups=new Map()
 picks.forEach((p,i)=>{
   const group=p.feature?.group||'Mercati principali'
   if(!groups.has(group))groups.set(group,[])
   groups.get(group).push({...p,i})
 })
 const rows=[...groups].map(([group,list])=>'<details class="pickGroup" '+(list.some(p=>p.name===k)||group==='Mercati principali'?'open':'')+'><summary>'+esc(group)+'<small>'+list.filter(p=>p.fresh).length+' quote · '+list.length+' esiti</small></summary>'+
  list.map(p=>'<button data-pick="'+p.i+'" class="row market '+(p.name===k?'active':'')+'"><span>'+esc(p.name)+'</span><small>'+(p.price?(p.fresh?legPrice(p.price):'Scaduta'):p.projection?'Stima '+num(p.projection):'Senza quota')+'</small><b class="accent">'+pct(p.p)+'</b></button>').join('')+'</details>').join('')
 const unavailable=families.filter(g=>!groups.has(g))
 return '<h3>Mercati e combo</h3><p>Seleziona un esito per la stima e la quota diretta.</p>'+rows+
  (unavailable.length?'<p>Dati non sufficienti per '+esc(unavailable.join(', '))+'. Per i giocatori servono presenze e tabellini individuali verificati.</p>':'')
}

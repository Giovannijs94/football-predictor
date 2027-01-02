let editorial={},records=[],historyType='Schedine',tips={}
function voteText(v){
 return v?.ratio==null?'':' · Concordanza '+pct(v.ratio)+' ('+v.yes+'/'+(v.yes+v.no)+')'
}
function stampText(t){
 return t.length===10?fmt(t)+' · ora non indicata':localClock(t)
}
function reviewMenu(){
 return '<div class="review">'+[[1,'Pronostici'],[5,'Esperti'],[6,'Archivio'],[7,'Performance']].map(([n,label])=>
 '<button data-tab="'+n+'" aria-pressed="'+(view===n)+'">'+label+'</button>').join('')+'</div>'
}
function diagnostics(){
 const active=rows.filter(openGame)

 const quotes=active.flatMap(f=>f.picks||[]).filter(m=>m.price)
 const valid=quotes.filter(m=>m.fresh).length
 const last=Math.max(...quotes.map(m=>m.series.at(-1).time))
 const warnings=active.filter(f=>f.model?.pending).length
 const n=active.filter(f=>f.model?.context.teams.every(t=>t.confirmed)).length
 const msg=quotes.length?(valid?'Quote valide '+valid+' su '+quotes.length:'Quote scadute')+' · ultima lettura '+localClock(last):'Quote non rilevate'
 const report=data?.bulletin?.[day],audit=data?.audit
 const line=(k,v)=>'<div class="stateLine"><span>'+k+'</span><span>'+esc(v)+'</span></div>'
 const errors=[loadError,...(data?.issues||[])].filter(Boolean)
 const stats=active.filter(f=>f.model&&!f.model.pending).length
 return '<details class="health"><summary>Stato sistema · <b class="'+(valid?'accent':'warn')+'">'+(active.length?(valid?valid+' quote recenti':'Quote assenti o scadute'):'Nessuna gara aperta')+'</b>'+(errors.length?' · ⚠ '+errors.length:'')+'</summary>'+
 line('Calendario',localClock(calendar.generated_at)+' · '+active.length+' aperte')+
 line('Statistiche',stats+'/'+active.length+' utilizzabili'+(data?.lastStats?' · '+localClock(data.lastStats):''))+
 line('Dirette ESPN',rows.filter(running).length+' in corso · '+rows.filter(f=>f.stream?.id).length+' gare collegate')+
 line('Mercati estesi',quotes.filter(m=>m.fresh&&m.feature).length+' prezzi diretti recenti'+(data?.advanced?.reason?' · '+data.advanced.reason:data?.advanced?.failures?' · '+data.advanced.failures+' gare non aggiornate':''))+
 line('Quote',msg)+line('Distinte complete',n+'/'+active.length)+line('Pareri',active.filter(f=>tips[key(f)]?.length).length+' gare')+
 line('Schedine al salvataggio',report?Object.keys(report.slips).length+'/'+targets.length+' · '+localClock(report.at):'Nessun bollettino')+
 (report?.forty?line('Quota 40 al salvataggio',report.slips[40]?report.slips[40].length+' partite · alto rischio':report.forty.eligible+' idonee · nessuna combinazione'):'')+
 (audit?.targets?.[40]?line('Archivio Quota 40',audit.targets[40].published+' pubblicate · '+audit.targets[40].settledLegs+' eventi definiti'):'')+
 line('Risultati precedenti',audit?audit.unresolved+' da definire':'Verifica assente')+
 line('Registro errori',audit?audit.misses+' errori distinti · '+localClock(audit.at):'Da aggiornare')+
 line('Ultimo ciclo senza avvisi',data?.lastSuccess?localClock(data.lastSuccess):'Non registrato')+
 line('Ultimo salvataggio',data?.checked?localClock(data.checked):'Non disponibile')+
 (warnings?'<p>'+warnings+' gare in attesa di statistiche.</p>':'')+
 errors.map(t=>'<p class="warn">'+esc(t)+'</p>').join('')+
 [...new Set(active.map(f=>f.league))].map(l=>'<p>'+esc(l)+' · Statistiche fino al '+(data?.leagues[l]?.through?fmt(data.leagues[l].through):'—')+'</p>').join('')+
 '<p>La vista rivalida orari e quote a ogni apertura. I filtri e la scadenza a 12 ore possono ridurre il numero di schedine. ↻ rilegge i dati pubblicati.</p></details>'
}
function scoreLine(s){
 return s.n?s.w+'/'+s.n+' centrate · '+pct(s.w/s.n)+(s.roi==null?' · rendimento n.d.':' · ROI '+signed(s.roi)+'% su '+s.priced):'Nessun esito concluso'
}
function expertCombo(market,model){
 if(!model||!/^([12]) \+ (Under 3,5|Goal)$/.test(market))return ''
 const [h,a]=model.rates.map(poisson)
 let chance=0
 for(let x=0;x<h.length;x++)for(let y=0;y<a.length;y++)
   if(outcome(market,[x,y]))chance+=h[x]*a[y]
 return '<p>Modello sulla stessa combinazione · '+pct(chance)+' · solo confronto</p>'
}
function expertCard(f,m){
 const list=tips[key(f)]||[]
 if(!list.length)return '<p>Nessun parere verificato per questa gara.</p>'
 return list.map(t=>{
   const market=t.market, pick=f.picks?.find(p=>p.name===market)
   const status=m?opinions([t],m.name):null
   const verdict=status?.yes?'Concorde':status?.no?'Contrario':''
   const hist=summaryOf(records.filter(x=>x.category==='Esperti'&&x.label===t.author))
   return '<div class="expert"><div class="row"><strong>'+esc(t.author)+'</strong><a target="_blank" rel="noopener noreferrer" href="'+esc(t.url)+'">'+esc(t.source)+' ↗</a></div>'+
   '<small>'+stampText(t.published)+'</small>'+
   (market?'<p><b>'+esc(market)+'</b> · '+(t.q?'quota pubblicata '+num(t.q):'quota singola non indicata')+'</p>':'')+
   (pick?'':expertCombo(market,f.model))+
   (t.note?'<p>'+esc(t.note)+'</p>':'')+
   (t.score?'<p>Risultato previsto '+t.score.join('–')+' · escluso dai voti</p>':'')+
   (verdict?'<b class="'+(status.yes?'accent':'warn')+'">'+verdict+' su '+esc(m.name)+'</b>':'')+
   (pick?'<p>Modello '+pct(pick.p)+(pick.price?' · '+(pick.fresh?'quota':'scaduta')+' '+num(pick.price):'')+(pick.mismatch?' · Scarto oltre 10 punti':'')+(pick.blocked?' · Solo analisi':'')+'</p>':'')+
   '<small>Storico in app · '+scoreLine(hist)+'</small></div>'
 }).join('')
}
function expertView(){
 const games=rows.filter(f=>tips[key(f)]?.length)
 return '<section class="health"><b>Parere degli esperti · '+games.length+(games.length===1?' gara':' gare')+'</b><p>Contano solo le giocate esplicite sullo stesso esito o su esiti incompatibili. Una combinazione contraria conta una sola volta. Il risultato previsto resta separato. DNB indica il rimborso in caso di pareggio. Le quote si riferiscono alla pubblicazione. Verifichiamo dominio, firma, data e incontro. Lo storico copre solo i pareri raccolti qui. Un campione ridotto non consente di giudicare l’autore.</p></section>'+
 (games.length?'<div class="grid">'+games.map(f=>{
   const i=rows.indexOf(f),m=f.top
   return '<article><div class="tag">'+esc(f.league)+' · '+(f.done?f.score:f.time||'—')+'</div><h3>'+name(f)+'</h3>'+
   (m?'<p>App · '+esc(m.name)+' '+pct(m.p)+voteText(m.vote)+'</p>':'')+
   expertCard(f,m)+(f.model?'<button class="wide" data-open="'+i+'">Confronta mercati</button>':'')+'</article>'
 }).join('')+'</div>':'<p>Nessun parere disponibile per questa data e questo campionato.</p>')
}

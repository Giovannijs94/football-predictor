let editorial={},records=[],historyType='Schedine',tips={}
function voteText(v){
 return v?.ratio==null?'':' · Concordanza '+pct(v.ratio)+' ('+v.yes+'/'+(v.yes+v.no)+')'
}
function stampText(t){
 return t.length===10?fmt(t)+' · ora non indicata':localClock(t)
}
function reviewMenu(){
 return '<div class="review">'+[[1,'Pronostici'],[5,'Esperti'],[6,'Storico']].map(([n,label])=>
 '<button data-tab="'+n+'" aria-pressed="'+(view===n)+'">'+label+'</button>').join('')+'</div>'
}
function diagnostics(){
 const active=rows.filter(openGame)
 if(!active.length)return ''
 const quotes=active.flatMap(f=>f.picks||[]).filter(m=>m.price)
 const valid=quotes.filter(m=>m.fresh).length
 const last=Math.max(...quotes.map(m=>m.series.at(-1).time))
 const warnings=active.filter(f=>f.model?.pending).length
 const n=active.filter(f=>f.model?.context.teams.every(t=>t.confirmed)).length
 const msg=quotes.length?(valid?'Quote valide '+valid+' su '+quotes.length:'Quote scadute')+' · ultima lettura '+localClock(last):'Quote non rilevate'
 return '<section class="health"><b class="'+(valid?'accent':'warn')+'">'+msg+'</b>'+
 '<p>Distinte complete '+n+'/'+active.length+' · Gare con pareri '+active.filter(f=>tips[key(f)]?.length).length+'/'+active.length+'</p>'+
 (warnings?'<p class="warn">'+warnings+' gare in attesa di statistiche aggiornate.</p>':'')+
 (!valid?'<p>Schedine sospese. Le stime restano consultabili nelle schede delle partite.</p>':'')+
 '<details><summary>Stato delle fonti</summary><p>Calendario '+localClock(calendar.generated_at)+' · '+(data?.checked?'Controllo dati '+localClock(data.checked):'Ultimo controllo aggregato non disponibile')+'</p>'+
 [...new Set(active.map(f=>f.league))].map(l=>'<p>'+esc(l)+' · Statistiche fino al '+(data?.leagues[l]?.through?fmt(data.leagues[l].through):'—')+'</p>').join('')+
 '<p>Le quote durano 12 ore dalla lettura. Il pulsante ↻ ricarica i dati pubblicati. Gli aggiornamenti delle fonti possono arrivare in ritardo.</p></details></section>'
}
function scoreLine(s){
 return s.n?s.w+'/'+s.n+' centrate · '+pct(s.w/s.n)+(s.roi==null?' · rendimento n.d.':' · ROI '+signed(s.roi)+'% su '+s.priced):'Nessun esito concluso'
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
   (t.score?'<p>Risultato previsto '+t.score.join('–')+' · escluso dai voti</p>':'')+
   (verdict?'<b class="'+(status.yes?'accent':'warn')+'">'+verdict+' su '+esc(m.name)+'</b>':'')+
   (pick?'<p>Modello '+pct(pick.p)+(pick.price?' · '+(pick.fresh?'quota':'scaduta')+' '+num(pick.price):'')+(pick.mismatch?' · Scarto oltre 10 punti':'')+(pick.blocked?' · Solo analisi':'')+'</p>':'')+
   '<small>Storico in app · '+scoreLine(hist)+'</small></div>'
 }).join('')
}
function expertView(){
 const games=rows.filter(f=>tips[key(f)]?.length)
 return '<section class="health"><b>Parere degli esperti · '+games.length+' gare</b><p>Contano solo le giocate esplicite sullo stesso esito o su esiti incompatibili. Il risultato previsto resta separato. DNB indica il rimborso in caso di pareggio. Le quote si riferiscono alla pubblicazione.</p></section>'+
 (games.length?'<div class="grid">'+games.map(f=>{
   const i=rows.indexOf(f),m=f.top
   return '<article><div class="tag">'+esc(f.league)+' · '+(f.done?f.score:f.time||'—')+'</div><h3>'+name(f)+'</h3>'+
   (m?'<p>App · '+esc(m.name)+' '+pct(m.p)+voteText(m.vote)+'</p>':'')+
   expertCard(f,m)+(f.model?'<button class="wide" data-open="'+i+'">Confronta mercati</button>':'')+'</article>'
 }).join('')+'</div>':'<p>Nessun parere disponibile per questa data e questo campionato.</p>')
}
function historyView(){
 const list=records.filter(x=>x.category===historyType)
 const stats=summaryOf(list)
 function groups(label,fn){
   const map=new Map()
   for(const r of list){
     const key=fn(r)
     if(!key)continue
     if(!map.has(key))map.set(key,[])
     map.get(key).push(r)
   }
   return '<details class="panel"><summary>'+label+'</summary>'+[...map].map(([k,g])=>'<p><b>'+esc(k)+'</b><br>'+scoreLine(summaryOf(g))+'</p>').join('')+'</details>'
 }
 return '<div class="ticketWrap"><div class="review">'+['Schedine','Singole','Esperti'].map(t=>'<button data-hist="'+t+'" aria-pressed="'+(historyType===t)+'">'+t+'</button>').join('')+'</div>'+
 '<section class="health"><div class="tag">Stagione 2026/27 · tutti i campionati</div><h3>'+scoreLine(stats)+'</h3><p>'+list.filter(x=>x.status==='In attesa').length+' in attesa · '+list.filter(x=>x.status==='Rimborsata').length+' rimborsate</p>'+
 '<p>ROI simulato con una unità per proposta conclusa con quota. I rimborsi sono esclusi. Le ricostruzioni precedenti al nuovo modello sono indicate. La prima selezione giornaliera registrata può differire dalle proposte aggiornate.</p></section>'+
 groups(historyType==='Esperti'?'Per autore':historyType==='Singole'?'Per mercato':'Per obiettivo',r=>r.label)+
 (historyType==='Esperti'?groups('Per mercato',r=>r.legs[0].market):'')+
 groups('Per fascia di quota',r=>r.q==null?null:r.q<1.5?'Meno di 1,50':r.q<2?'1,50 – 1,99':r.q<4?'2,00 – 3,99':r.q<10?'4,00 – 9,99':'Da 10,00')+
 list.map(r=>'<details class="panel"><summary><small>'+fmt(r.legs[0].id.slice(0,10))+' · '+esc(r.label)+(r.q?' @ '+num(r.q):'')+'</small><br><span class="'+(r.status==='Vinta'?'accent':r.status==='Persa'?'warn':'')+'">'+r.status+'</span>'+(r.replay?' · Ricostruzione':'')+'</summary><small>'+stampText(r.at)+'</small>'+
 r.legs.map(l=>'<p>'+esc(l.id.split('|').slice(2).join(' – '))+' · <b>'+(l.g?l.g.join('–'):'in attesa')+'</b><br>'+esc(l.market)+(l.q?' @ '+num(l.q):'')+' · '+(l.ok==null?'—':l.ok==='refund'?'Rimborso':l.ok?'Presa':'Persa')+'</p>').join('')+'</details>').join('')+'</div>'
}

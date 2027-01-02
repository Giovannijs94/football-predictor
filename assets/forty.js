// The same explanation is rendered from a current candidate or its frozen first publication.
function proofLine(proof){
 if(!proof)return ''
 const pieces=proof.n
   ? 'Campione di '+proof.n+' bookmaker · media '+legPrice(proof.mean)+' · mediana '+legPrice(proof.median)+' · da '+legPrice(proof.low)+' a '+legPrice(proof.high)
   : '<a href="'+esc(proof.link)+'" rel="noopener noreferrer" target="_blank">Betscanner ↗</a> · '+proof.providers+' operatori sul mercato'+(proof.other?' · confronto '+legPrice(proof.other):'')
 return '<p>'+pieces+' · '+localClock(proof.compared)+'</p>'
}
function riskOf(market){
 return extraRisk(market)||({'1':'Il pareggio o la vittoria ospite annullano il vantaggio previsto.',
   'X':'Basta un gol di scarto per perdere il pareggio.','2':'Anche il pareggio fa perdere il segno ospite.',
   '1X':'Resta scoperta la vittoria ospite.','12':'Il pareggio è escluso.','X2':'Resta scoperta la vittoria interna.',
   'Goal':'Una squadra a secco fa perdere l’esito.','No Goal':'Un gol per parte basta a far perdere l’esito.',
   'Multigol 2–4':'Fuori intervallo con meno di due o più di quattro gol.'})[market]||
   (market.startsWith('Over')?'Servono almeno '+(+market[5]+1)+' gol.':'La soglia massima è di '+market[6]+' gol.')
}
function studyView(l){
 const s=l.study
 if(!s)return ''
 const clubs=l.id.split('|').slice(2)
 const info=(title,value)=>'<div class="stateLine"><span>'+title+'</span><span>'+esc(value)+'</span></div>'
 const probs=l.p!=null?pct(l.p):'—'
 const paired=arr=>arr.map(x=>x??'n.d.').join(' / ')
 const total=s.venue.reduce((a,t)=>a+t[0],0),sample=s.venue.reduce((a,t)=>a+t[1],0)
 const support=s.five[0][0]+s.five[1][0]
 return '<div class="study"><b>Perché '+esc(l.market)+'</b><p>Il modello stima '+probs+' con '+l.rate.map(num).join(' – ')+
   ' gol attesi. '+(s.feature?.player?playerEvidence(s.feature.player):'Esito verificato in '+total+' su '+sample+' gare interne ed esterne e in '+support+' su 10 nelle ultime cinque di ciascuna squadra. I due campioni possono sovrapporsi.')+'</p>'+featureText(s.feature)+
   '<div class="clubPair">'+clubs.map((club,i)=>{
     const [gf,ga,xg,xga,first,second]=s.ten[i],v=s.venue[i],recent=s.five[i]
     return '<div><strong>'+esc(club)+'</strong><small>Ultime 5 · '+(s.feature?.player?'—':recent[0]+'/5')+'<br>Gol '+num(recent[1])+' / '+num(recent[2])+'</small>'+
      '<small>Ultime 10<br>Gol '+num(gf)+' / '+num(ga)+'<br>xG '+num(xg)+' · xGA '+num(xga)+'<br>1T '+num(first)+' · 2T '+num(second)+'</small>'+
      '<small>'+(i?'Trasferta':'Casa')+' · '+(s.feature?.player?'—':v[0]+'/'+v[1])+'<br>Gol '+num(v[2])+' / '+num(v[3])+'</small></div>'
   }).join('')+'</div><small>Medie dei gol fatti / subiti. I parziali contano i gol di entrambe le squadre.</small>'+
   info('Punti sul campo',paired(s.standings))+info('Riposo in giorni',paired(s.rest))+info(s.lineups+' · moduli',paired(s.shapes))+
   info('Assenze segnalate',paired(s.absences))+info('Cambi titolari',paired(l.turnover))+
   info('Precedenti disponibili',s.h2h||'n.d.')+info('Pareri confrontabili',s.experts?s.experts+' · '+s.established+' con almeno 30 esiti':'Nessuno')+
   (s.pace.length?'<p>Ritmo elevato · '+esc(s.pace.join(' · '))+'</p>':'')+
   (s.adjustment?'<p>Correzione storica del punteggio · '+signed(100*s.adjustment)+' punti</p>':'')+
   '<h4>Qualità dei dati · '+esc(s.quality)+'</h4><p>Statistiche controllate il '+localClock(s.statsAt)+'. '+esc(l.source)+' · '+legPrice(l.q)+' · '+localClock(l.seen)+' · '+(s.trend==null?'prima lettura':s.trend===0?'stabile':signed(100*s.trend)+'% nelle letture disponibili')+'</p>'+
   proofLine(s.proof)+'<h4 class="warn">Rischio dell’esito · '+pct(1-l.p)+'</h4><p>'+esc(riskOf(l.market))+'</p>'+
   '<ul>'+[...new Set([...s.risks,...(l.notes||[])])].map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>'+
   '<small>Disponibilità, riposo e modulo sono indizi parziali. Condizione fisica e motivazioni non documentate restano ignote.</small></div>'
}
function fortyRow(l,index){
 const f=rows[l.i],m=f.picks[l.j]
 const item={id:key(f),market:m.name,q:l.q,p:l.p,notes:m.notes,rate:f.model.rates,study:l.study,
   turnover:f.model.context.teams.map(t=>t.changed),seen:m.series.at(-1).time,source:m.source}
 return '<details class="fortyLeg" data-event="'+esc(legId(f,m))+'"><summary>'+
   '<span class="step">'+String(index+1).padStart(2,'0')+'</span><span class="fixture"><small>'+esc(f.league)+' · '+esc(f.time)+'</small><strong>'+name(f)+'</strong>'+
   '<b>'+esc(m.name)+' · '+pct(l.p)+'</b><small>Dati · '+l.study.quality.toLowerCase()+'</small></span>'+
   '<span class="amount"><strong>'+legPrice(l.q)+'</strong><small>'+localClock(item.seen).split(' ').at(-1)+'</small></span></summary>'+
   studyView(item)+'<div class="row more"><button data-leg="'+l.i+'" data-index="'+l.j+'">Analisi e fonti ↗</button>'+
   '<button data-omit="'+l.i+'" data-index="'+l.j+'">Escludi esito</button></div></details>'
}
function fortyMissing(report){
 const reason={few:'Occorrono almeno dieci gare diverse nella stessa giornata.',dates:'Le gare non appartengono alla stessa data.',
   high:'Anche il prodotto minimo di dieci quote ammissibili supera 42.',range:'La ricerca non ha trovato una combinazione tra 38 e 42.'}
 return '<section class="panel empty40"><div class="riskBadge">Alto rischio</div><h2>Quota 40 non disponibile</h2>'+
   '<p>'+reason[report.reason]+' Nessun evento viene aggiunto per raggiungere il totale.</p>'+
   '<div class="stateLine"><span>Gare con selezioni idonee</span><b>'+report.screened+'</b></div>'+
   '<div class="stateLine"><span>Confronto fra bookmaker</span><b>'+report.priced+'</b></div>'+
   '<div class="stateLine"><span>Con dati sufficienti</span><b>'+report.eligible+' / 10 min.</b></div>'+
   '<p>Controlliamo anche orari, ultime dieci gare, xG, parziali e disponibilità delle formazioni. La prossima rilevazione può cambiare la selezione.</p>'+
   '<div class="row more"><button data-reset40="1">Azzera filtri</button><button data-archive="'+day+'" data-goal="40">Archivio del giorno</button></div></section>'
}
function fortyHeader(slip,report,product){
 return '<section class="ticket fortyTicket"><div class="riskHead"><div class="row"><span class="riskBadge">Alto rischio</span><small>'+fmt(day)+' · '+slip.legs.length+' partite</small></div>'+
  '<div class="qNumbers"><div><small>Quota totale</small><strong>'+num(slip.total)+'</strong></div><div><small>Stima congiunta</small><strong>'+num(product*100)+'%</strong></div></div>'+
  '<p>Probabilità stimata di almeno un errore <b>'+num(100*(1-product))+'%</b>, assumendo esiti indipendenti. Una sola selezione errata fa perdere la multipla.</p>'+
  '<small>'+report.shared+' partite in comune con le altre fasce. Le quote aggregate possono differire da quelle di un singolo operatore.</small></div>'+
  '<p class="prompt40">Apri una partita per motivazioni, confronto quote e rischi.</p>'
}

const legPrice=q=>q.toLocaleString("it-IT",{minimumFractionDigits:2,maximumFractionDigits:3})
const targets=[2,3,10,20]
let selectedTarget=2,averageOnly=false
const discarded=new Set()
const legId=(f,m)=>key(f)+'|'+m.name

// Keep a frontier for each leg count and log-odds bucket. Each match
// expands the previous frontier only, so no slip repeats a match.
function buildSlips(games,filter,onlyAvg,skip){
 const groups=[],seen=new Set()
 games.forEach((f,i)=>{
   if(!f.model||!f.time||!openGame(f)||seen.has(key(f)))return
   seen.add(key(f))
   const legs=[]
   for(const [j,m] of f.picks.entries()){
     if((filter!=='Tutti'&&filter!==m.name)||skip.has(legId(f,m)))continue
     const {a,b}=f.model
     if(!m.fresh||m.blocked||m.p<.50||Math.min(a.n,b.n)<8||Math.min(a.venue,b.venue)<4)continue
     if(onlyAvg&&m.source!=='Football-Data')continue
     const q=m.price
     if(!(q>=1.15&&q<=2.15)||Math.abs(m.p-1/q)>.12)continue
     const hitsA=a.counts?.[m.name],hitsB=b.counts?.[m.name]
     if(!Number.isFinite(hitsA+hitsB))continue
     const frequency=(hitsA+hitsB)/(a.venue+b.venue)
     if(frequency<.45||Math.min(hitsA/a.venue,hitsB/b.venue)<.25)continue
     const support=.55*m.p+.25*frequency+.20*(m.form??m.p)
     const score=Math.log(support)+(m.drop?(m.normalized ? .025 : .01):0)-.022*m.notes.length-.7*Math.abs(m.p-1/q)-.03*Math.max(0,12-Math.min(a.n,b.n))
     legs.push({i,j,q,score,avg:m.source==='Football-Data',p:m.p})
   }
   if(legs.length)groups.push(legs)
 })
 const start={legs:[],total:1,score:0}
 let states=new Map([[0,start]])
 const ceiling=groups.map(g=>Math.max(...g.map(x=>x.q))).sort((a,b)=>b-a).slice(0,6).reduce((a,b)=>a*b,1)
 const best={}
 for(const group of groups){
   const next=new Map(states)
   for(const state of states.values()){
     if(state.legs.length>=6)continue
     for(const leg of group){
       const total=state.total*leg.q
       if(total>21.000001)continue
       const score=state.score+leg.score,n=state.legs.length+1
       const bucket=n*1000+Math.round(Math.log(total)*175)
       const keep=!(next.get(bucket)?.score>=score)
       const target=n>=2&&targets.find(t=>Math.abs(total/t-1)<=.05000001)
       if(!keep&&!target)continue
       const slip={legs:state.legs.concat(leg),total,score}
       if(keep)next.set(bucket,slip)
       if(target){
         const rank=score-1.5*Math.abs(Math.log(total/target))
         if(!best[target]||rank>best[target].rank)best[target]={...slip,rank}
       }
     }
   }
   states=next
 }
 return {best,ceiling,count:groups.length}
}

function rationale(f,m){
 const {a,b,rates}=f.model
 const home=a.counts[m.name],away=b.counts[m.name]
 const risk={'Under 2,5':'Bastano 3 gol per perderlo','Under 3,5':'Con 4 gol l’esito salta','Over 1,5':'Serve almeno un secondo gol','Over 2,5':'Servono almeno 3 gol','Over 3,5':'Servono almeno 4 gol','Goal':'Devono segnare entrambe','No Goal':'Una squadra deve restare a zero','Multigol 2–4':'Fuori intervallo con meno di 2 o più di 4 gol','1X':'Rischio di vittoria ospite','X2':'Rischio di vittoria interna','12':'Rischio di pareggio'}[m.name]||'Il segno singolo esclude gli altri due risultati'
 const trend=trendLabel(m)+(m.shift==null?'':' · '+legPrice(m.first)+' → '+legPrice(m.price))
 return 'Esito in '+home+'/'+a.venue+' gare interne e '+away+'/'+b.venue+' trasferte. Ultime 5 · '+a.recentHits[m.name]+'/5 e '+b.recentHits[m.name]+'/5.<br>Gol stimati '+rates.map(num).join(' – ')+'.<br>'+trend+'.<br>'+esc(m.notes.join(' · ')||lineupStatus(f.model.context))+'<br>'+risk+'. Rischio di errore '+pct(1-m.p)

}
function ticketView(){
 const {best,ceiling,count}=buildSlips(rows,$('market').value,averageOnly,discarded)
 const slip=best[selectedTarget]
 let html='<div class="row"><div class="tag">Schedine consigliate</div><small>'+fmt(day)+' · '+count+' gare utili</small></div>'
 html+='<div class="targets">'+targets.map(t=>'<button data-target="'+t+'" aria-pressed="'+(t===selectedTarget)+'"><small>Quota</small><strong>'+t+'</strong><span>'+(best[t]?num(best[t].total):'—')+'</span></button>').join('')+'</div>'
 html+='<div class="switches"><button data-mode="auto" aria-pressed="'+!averageOnly+'">Tutte le fonti</button><button data-mode="manual" aria-pressed="'+averageOnly+'">Solo medie</button></div>'
 if(!slip){
   const next=all.find(f=>f.date>day&&f.time&&($('league').value==='Tutti'||f.league===$('league').value)&&openGame(f))
   html+='<section class="panel"><h2>Quota '+selectedTarget+' non disponibile</h2><p>'+(averageOnly?'Servono almeno due partite con medie Football-Data aggiornate. ':'')+''+(count<2?'Restano meno di due gare idonee.':ceiling<selectedTarget*.95?'Anche combinando le quote più alte ammesse si arriva solo a '+num(ceiling)+'.':'Nessuna combinazione entro il 5% con questi filtri.')+'</p><div class="row">'+(averageOnly?'<button data-tab="2">Vedi quote</button>':'<button data-clear="1">Tutti i mercati e campionati</button>')+(next?'<button data-day="'+next.date+'">'+fmt(next.date)+' →</button>':'')+'</div></section>'
 }else{
   const averages=slip.legs.filter(l=>l.avg).length
   const source=averages===slip.legs.length?'Prodotto medie':averages?'Fonti miste':'Confronto indicativo'
   const product=slip.legs.reduce((p,l)=>p*l.p,1)
   const gap=slip.total-selectedTarget
   const divergence=slip.legs.some(l=>Math.abs(l.p-1/l.q)>.1)
   const alert=divergence?'<p class="warn">Stime discordanti. Per almeno un esito la probabilità del modello dista oltre 10 punti da quella implicita nella quota.</p>':'';
   html+='<section class="ticket"><div class="stub row"><div><div class="tag">Obiettivo '+selectedTarget+'</div><h2>'+slip.legs.length+' eventi</h2><small>Scarto '+(Math.round(gap*100)>0?'+':'')+num(Math.round(gap*100)/100)+'</small></div><div class="amount"><small>'+source+'</small><strong>'+num(slip.total)+'</strong></div></div>'
   html+=slip.legs.map(l=>{
     const f=rows[l.i],m=f.picks[l.j]
     const qtime=new Date(m.series.at(-1).time).toLocaleTimeString('it-IT',{...rome,hour:'2-digit',minute:'2-digit'})
     return '<div class="leg"><button class="legmain" data-leg="'+l.i+'" data-index="'+l.j+'"><span><small>'+esc(f.league)+' · '+esc(f.time)+'</small><strong>'+name(f)+'</strong><b>'+m.name+' · '+pct(m.p)+'</b><small class="reason">'+rationale(f,m)+'</small></span><span class="amount"><strong>'+legPrice(l.q)+'</strong><small>'+((l.avg?'Media':'Betscanner')+'<br>'+qtime)+'</small></span></button><button class="omit" data-omit="'+l.i+'" data-index="'+l.j+'" aria-label="Escludi '+esc(m.name)+' per '+name(f)+'">×</button></div>'
   }).join('')
   html+='<div class="summary"><div class="row"><b>Probabilità del modello</b><b class="warn">'+num(product*100)+'%</b></div><div class="row"><small>Probabilità implicita nel totale</small><small>'+num(100/slip.total)+'%</small></div>'+alert+'<p>Il modello assume eventi indipendenti. Il prodotto dei prezzi può differire dalla multipla offerta da un singolo operatore. Basta un esito errato per perdere la multipla.</p><small>'+slip.legs.map(l=>legPrice(l.q)).join(' × ')+' = '+num(slip.total)+'</small></div></section>'
   html+='<p>Tocca una partita per analisi e quote. Con × escludi quell’esito da tutte le proposte del giorno.</p>'
 }
 if(discarded.size)html+='<button data-restore="1" class="wide">Ripristina esiti esclusi ('+discarded.size+')</button>'
 html+='<details class="panel"><summary>Controlli sugli Under</summary>'+rows.filter(f=>f.model).map(f=>'<h3>'+name(f)+'</h3>'+f.picks.filter(m=>m.name.startsWith('Under')).map(m=>'<p>'+m.name+' · '+esc(m.reasons.join('. ')||'Nessun veto specifico. Si applicano i criteri generali.')+'</p>').join('')).join('')+'</details><details class="panel"><summary>Criteri di selezione</summary><p>Solo gare future con almeno 8 partite per squadra e 4 in casa o fuori. Richiedo una probabilità del modello di almeno il 50%, frequenza combinata del 45% e almeno il 25% per ciascuna squadra nella sede pertinente.</p><p>Quote da 1,15 a 2,15 consultate nelle ultime 12 ore. Escludo scarti oltre 12 punti fra modello e probabilità implicita e cali di quest’ultima oltre 2,5 punti. Considero andamento delle quote, probabili formazioni, indisponibili e cambi difensivi se disponibili. L’Under 2,5 resta in osservazione. Scelgo da 2 a 6 eventi diversi entro il 5% del totale. Sono criteri sperimentali.</p><p>Solo medie usa Football-Data. Tutte le fonti include anche i valori di confronto Betscanner quando mancano le medie. Le proiezioni storiche restano fuori dalle schedine.</p></details>'
 return '<div class="ticketWrap">'+html+'</div>'
}
function ticketClick(d){
 if(d.target){selectedTarget=Number(d.target);render()}
 if(d.mode){averageOnly=d.mode==='manual';render()}
 if(d.clear){$('league').selectedIndex=$('market').selectedIndex=0;render()}
 if(d.restore){discarded.clear();render()}
 if(d.leg!=null){
   const f=rows[d.leg]
   detail(f,f.picks[d.index].name)
   $('sheet').scrollTop=0
 }
 if(d.omit!=null){
   const f=rows[d.omit]
   discarded.add(legId(f,f.picks[d.index]))
   render()
 }
}

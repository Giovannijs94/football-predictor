const legPrice=q=>q.toLocaleString("it-IT",{minimumFractionDigits:2,maximumFractionDigits:3})
const standardTargets=[2,3,10,20],targets=[...standardTargets,40]
const release='2.2.0'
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
     if(!marketMatch(m.name,filter)||skip.has(legId(f,m)))continue
     const {a,b}=f.model
     if(!m.fresh||m.blocked||m.mismatch||m.vote?.no>m.vote?.yes||m.p<.50||Math.min(a.n,b.n)<8||Math.min(a.venue,b.venue)<4)continue
     if(onlyAvg&&m.source!=='Football-Data')continue
     const q=m.price
     if(m.gap<-.035)continue
     if(!(q>=1.15&&q<=2.15)||Math.abs(m.p-1/q)>.12)continue
     const hitsA=a.counts?.[m.name],hitsB=b.counts?.[m.name]
     const player=m.feature?.player
     if(player){
       if(!player.confirmed||player.starts<5||m.form<.5)continue
     }else{
       if(!Number.isFinite(hitsA+hitsB))continue
       const frequency=(hitsA+hitsB)/(a.venue+b.venue)
       if(frequency<.45||Math.min(hitsA/a.venue,hitsB/b.venue)<.25)continue
     }
     const score=Math.log(Math.max(.01,m.merit))-.03*Math.max(0,12-Math.min(a.n,b.n))
     legs.push({i,j,q,score,avg:m.source==='Football-Data',p:m.p})
   }
   if(legs.length)groups.push(legs)
 })
 const start={legs:[],total:1,score:0}

 const ceiling=groups.map(g=>Math.max(...g.map(x=>x.q))).sort((a,b)=>b-a).slice(0,6).reduce((a,b)=>a*b,1)
 const best={},usage=new Map()
 // Choose low targets first. Keep each game out of the next slip, then
 // permit at most a second appearance across the remaining targets.
 for(const target of standardTargets){
 let states=new Map([[0,start]])
 const limit=Object.keys(best).length<2?1:2
 for(const group of groups){
   const used=usage.get(group[0].i)||0
   if(used>=limit)continue
   const next=new Map(states)
   for(const state of states.values()){
     if(state.legs.length>=6)continue
     for(const leg of group){
       const total=state.total*leg.q
       if(total>target*1.05000001)continue
       const score=state.score+leg.score-.22*used,n=state.legs.length+1
       const bucket=n*1000+Math.round(Math.log(total)*175)
       const keep=!(next.get(bucket)?.score>=score)
       const hit=n>=2&&Math.abs(total/target-1)<=.05000001&&Object.values(best).every(previous=>{
         const common=previous.legs.filter(x=>x.i===leg.i||state.legs.some(y=>y.i===x.i)).length
         return common<=Math.min(n,previous.legs.length)/2
       })
       if(!keep&&!hit)continue
       const slip={legs:state.legs.concat(leg),total,score}
       if(keep)next.set(bucket,slip)
       if(hit){
         const rank=score-1.5*Math.abs(Math.log(total/target))
         if(!best[target]||rank>best[target].rank)best[target]={...slip,rank}
       }
     }
   }
   states=next
 }
 for(const l of best[target]?.legs||[])usage.set(l.i,(usage.get(l.i)||0)+1)
 }
 const forty=buildForty(games,groups,usage)
 if(forty.best)best[40]=forty.best
 return {best,ceiling,count:groups.length,forty:forty.report}
}

// A comparison requires either separate prices or a count attached to the market on the match page.
function comparisonProof(sample,kick,now=Date.now()){
 if(!sample||sample.kick!==kick||!(sample.price>1)||!Number.isFinite(sample.time)||
    sample.time>now||now-sample.time>=43200000)return null
 const {n,low,high,mean,median,source,providers,compared,link}=sample
 if(source==='Football-Data'&&Number.isInteger(n)&&n>=2&&[low,high,mean,median].every(Number.isFinite)&&
    low>1&&low<=mean&&mean<=high&&low<=median&&median<=high)
   return {n,low,high,mean,median,compared:sample.time}
 if((source==='Betscanner'||source==='Football-Data')&&Number.isInteger(providers)&&providers>=2&&
    /^https:\/\/betscanner\.it\/calcio\/eventi\/[0-9]+-[a-z0-9-]+$/.test(link)&&
    Number.isFinite(compared)&&compared<=sample.time&&now-compared<43200000){
   if(source==='Football-Data'&&!(sample.other>1&&Math.abs(sample.price/sample.other-1)<=.10))return null
   return {providers,compared,link,other:sample.other}
 }
 return null
}

function fortyStudy(f,m,proof){
 const {a,b,context:c,rest,standings,tips,tipQuality,fortyAdjustment}=f.model
 const player=m.feature?.player
 const sides=[a,b],ten=sides.map(t=>t.common?.ten)
 if(!c||!standings?.every(Number.isFinite)||!rest?.every(n=>Number.isFinite(n)&&n>0)||
    sides.some(t=>t.common?.recent?.n!==5||t.common?.ten?.n!==10||
      ![t.common.ten.gf,t.common.ten.ga,t.common.ten.xg,t.common.ten.xga,t.common.ten.goals1,t.common.ten.goals2,
       t.common.recent.gf,t.common.recent.ga,t.common.recent.xg,t.common.recent.xga,
       player?player.hits:t.recentHits?.[m.name],t.vg,t.va].every(Number.isFinite)))return null
 if(c.teams.some(t=>t.conflict)||f.model.pending||f.model.late)return null
 const confirmed=c.teams.every(t=>t.confirmed?.xi?.length===11)
 const lineups=c.teams.every(t=>t.sheet?.xi?.length===11)
 const absences=c.teams.every(t=>Array.isArray(t.report?.out))
 const h2h=(c.news?.espn?.h2h||[]).filter(r=>r[0]<f.date)
 const risks=[]
 if(!confirmed)risks.push(lineups?'Undici ancora provvisori':'Distinte incomplete')
 if(!absences)risks.push('Assenze non verificate per entrambe')
 if(c.teams.some(t=>t.out.length>=4||t.doubt.length>=2))risks.push('Numerose assenze o giocatori in dubbio')
 if(c.teams.some(t=>t.changed>=4||t.defensiveChanges.length>=2))risks.push('Rotazioni o difesa rimaneggiata')
 if(rest.some(d=>d<3))risks.push('Riposo inferiore a tre giorni')
 if(m.shift<-.01)risks.push('Mercato in movimento contrario')
 if(m.shift==null)risks.push('Manca una seconda lettura della quota')
 if(player)risks.push('Campione individuale limitato e rischio sostituzione')
 if(!player&&Math.abs(m.form-m.local)>.25)risks.push('Forma recente e rendimento nella sede divergono')
 if(m.p<.60)risks.push('Probabilità stimata inferiore al 60%')
 const pace=c.pace.slice()
 const signals=(tips||[]).filter(t=>opinions([t],m.name).ratio!=null)
 const reliable=signals.filter(t=>(tipQuality?.[t.source+'|'+t.author]?.n||0)>=30)
 const trusted=opinions(reliable,m.name)
 const adjustment=fortyAdjustment?.[m.name]||0
 const details={
   proof,feature:m.feature,statsAt:f.model.statsAt,quality:confirmed&&absences&&m.shift!=null?'Estesa':lineups&&absences?'Buona':'Parziale',
   risks,pace,rest,standings,shapes:c.teams.map(t=>t.sheet?.shape||null),
   absences:c.teams.map(t=>t.report?.out?.length??null),h2h:h2h.length,
   lineups:confirmed?'Ufficiali':lineups?'Probabili':'Incomplete',
   ten:ten.map(t=>[t.gf,t.ga,t.xg,t.xga,t.goals1,t.goals2]),
   five:sides.map(t=>[t.recentHits[m.name],t.common.recent.gf,t.common.recent.ga]),
   venue:sides.map(t=>[t.counts[m.name],t.venue,t.vg,t.va]),
   trend:m.change,experts:signals.length,established:reliable.length,adjustment
 }
 // No bonus for low odds. Shrink the effect of thin expert records in the ranking.
 const ranking=signals.length===reliable.length?m.merit:
   grade({...f.model,tips:reliable},m,m.p,m.local,m.form,m.notes.filter(t=>!t.startsWith('Parere contrario'))).merit
 const score=.58*Math.log(m.p)+.42*Math.log(Math.max(.01,ranking))-.022*risks.length
   -.06*(player?0:Math.abs(m.form-m.local))+.025*(trusted.ratio??0)+adjustment
 return {details,score}
}

function buildForty(games,groups,usage,now=Date.now()){
 const report={eligible:0,priced:0,screened:groups.length,reason:'few'}
 const qualified=[]
 const dates=new Set()
 for(const group of groups){
   const f=games[group[0].i],legs=[]
   if(!Number.isFinite(f.model.statsAt)||now-f.model.statsAt>=86400000||now<f.model.statsAt)continue
   if(!f.date||!f.home||!f.away||f.home===f.away||f.done||f.closed||f.state||f.goals||!openGame(f))continue
   let covered=false
   for(const leg of group){
     const m=f.picks[leg.j],sample=m.series?.at(-1)
     if(!sample||sample.price!==leg.q||sample.source!==m.source||!Number.isFinite(m.merit)||
        !(m.p>=.5&&m.p<=1)||!Number.isFinite(m.form)||!m.feature?.player&&!Number.isFinite(m.local))continue
     const proof=comparisonProof(sample,f.time,now)
     if(!proof)continue
     covered=true
     const study=fortyStudy(f,m,proof)
     if(!study)continue
     legs.push({...leg,market:m.name,study:study.details,score:study.score-.022*(usage.get(leg.i)||0)})
   }
   if(covered)report.priced++
   if(legs.length){dates.add(f.date);qualified.push(legs)}
 }
 report.eligible=qualified.length
 if(dates.size>1)return {report:{...report,reason:'dates'}}
 if(qualified.length<10)return {report}
 // Each expansion reads a frozen frontier, allowing at most one market per fixture.
 // The existing minimum price 1.15 implies an absolute ceiling of 26 legs under 42.
 const max=Math.min(qualified.length,Math.floor(Math.log(42)/Math.log(1.15)))
 const minTotal=qualified.map(group=>Math.min(...group.map(l=>l.q))).sort((a,b)=>a-b).slice(0,10).reduce((a,b)=>a*b,1)
 if(minTotal>42.0000001)return {report:{...report,reason:'high',minTotal}}
 let best,states=new Map([[0,{legs:[],total:1,score:0}]])
 for(const [index,group] of qualified.entries()){
   const next=new Map()
   const left=qualified.length-index-1
   for(const [k,state] of states){
     if(state.legs.length+left>=10&&!(next.get(k)?.score>=state.score))next.set(k,state)
     const n=state.legs.length+1
     if(n+left<10||n>max)continue
     for(const leg of group){
       const total=state.total*leg.q
       if(total>42.0000001||total*1.15**Math.max(0,10-n)>42.0000001)continue
       const repeated=state.legs.reduce((s,l)=>s+(l.market===leg.market),0)
       const score=state.score+leg.score-.038*Math.max(0,repeated-1)
       const bucket=n*2000+Math.round(Math.log(total)*300)
       const hit=n>=10&&total>=37.9999999
       const rank=score-1.6*Math.abs(Math.log(total/40))
       const improve=hit&&(!best||rank>best.rank)
       const keep=total*1.15<=42.0000001&&n<max&&!(next.get(bucket)?.score>=score)
       if(!keep&&!improve)continue
       const slip={legs:state.legs.concat(leg),score,total,rank}
       if(keep)next.set(bucket,slip)
       if(improve)best=slip
     }
   }
   states=next
 }
 report.reason=best?'ready':'range'
 if(best)report.shared=best.legs.filter(l=>usage.has(l.i)).length
 return {best,report}
}

function rationale(f,m){
 const {a,b,rates}=f.model
 const home=a.counts[m.name],away=b.counts[m.name]
 const risk=extraRisk(m.name)||{'Under 2,5':'Bastano 3 gol per perderlo','Under 3,5':'Con 4 gol l’esito salta','Over 1,5':'Serve almeno un secondo gol','Over 2,5':'Servono almeno 3 gol','Over 3,5':'Servono almeno 4 gol','Goal':'Devono segnare entrambe','No Goal':'Una squadra deve restare a zero','Multigol 2–4':'Fuori intervallo con meno di 2 o più di 4 gol','1X':'Rischio di vittoria ospite','X2':'Rischio di vittoria interna','12':'Rischio di pareggio'}[m.name]||'Il segno singolo esclude gli altri due risultati'
 const trend=trendLabel(m)+(m.shift==null?'':' · '+legPrice(m.first)+' → '+legPrice(m.price))
 return (m.feature?.player?playerEvidence(m.feature.player):'Esito in '+home+'/'+a.venue+' gare interne e '+away+'/'+b.venue+' trasferte. Ultime 5 · '+a.recentHits[m.name]+'/5 e '+b.recentHits[m.name]+'/5.')+'<br>Gol stimati '+rates.map(num).join(' – ')+'.<br>'+trend+'.<br>'+esc(m.notes.join(' · ')||lineupStatus(f.model.context))+'<br>'+risk+'. Rischio di errore '+pct(1-m.p)

}
function previewSlips(wanted=0){
 if(!data)return ''
 const dates=Array.from(new Set(all.filter(f=>f.date>day&&f.date<=shift(today(),3)&&openGame(f)&&data.prices?.[key(f)]).map(f=>f.date))).sort()
 for(const date of dates){
   const games=all.filter(f=>f.date===date&&openGame(f)).map(f=>{
     const model=estimate(f,data)
     return {...f,model,...(model?select(model,historyOf(f),'Tutti'):{})}
   })
   const {best,count}=buildSlips(games,'Tutti',false,new Set())
   if(!Object.keys(best).length||wanted&&!best[wanted])continue
   return '<section class="panel preview"><div class="tag">Prossima giornata disponibile</div><h2>'+fmt(date,{weekday:'long',day:'numeric',month:'long'})+'</h2><small>'+count+' gare idonee · tutti i mercati e campionati</small><div class="choices">'+targets.map(t=>'<button data-next="'+date+'" data-goal="'+t+'" '+(best[t]?'':'disabled')+'>Quota '+t+'<strong>'+(best[t]?num(best[t].total):'—')+'</strong></button>').join('')+'</div><p>Anteprima separata. Quote ed esiti proposti possono cambiare prima della gara.</p></section>'
 }
 return ''
}
function ticketView(){
 if(day<today())return '<section class="panel"><h2>Giornata conclusa · '+fmt(day)+'</h2><p>Le proposte storiche conservano le quote di allora.</p><button data-archive="'+day+'">Apri archivio del giorno →</button></section>'

 const {best,ceiling,count,forty}=buildSlips(rows,$('market').value,averageOnly,discarded)
 const slip=best[selectedTarget],tracked=trackedSlip(selectedTarget)
 let html='<div class="row"><div class="tag">Schedine consigliate</div><small>'+fmt(day)+' · '+count+(count===1?' gara utile':' gare utili')+'</small></div>'
 html+='<div class="targets">'+targets.map(t=>'<button data-target="'+t+'" aria-pressed="'+(t===selectedTarget)+'"><small>Quota</small><strong>'+t+'</strong><span>'+(best[t]?num(best[t].total):trackedSlip(t)?'Segui':'—')+'</span></button>').join('')+'</div>'
 html+=tracking(selectedTarget)
 if(tracked)html+='<div class="tag nextPicks">Nuove proposte · solo gare future</div>'
 html+='<div class="switches"><button data-mode="auto" aria-pressed="'+!averageOnly+'">Tutte le fonti</button><button data-mode="manual" aria-pressed="'+averageOnly+'">Solo medie</button></div>'
 if(selectedTarget===40&&!slip){
   html+=fortyMissing(forty)+previewSlips(40)
 }else if(!slip){
   if(!Object.keys(best).length){
     if(count<2)html+='<p>Per il '+fmt(day)+' servono almeno due partite idonee. Nessuna multipla disponibile con questi filtri.</p>'
     html+=previewSlips()
   }
   if(count<2){
     const idx=rows.findIndex(f=>openGame(f)&&f.top?.fresh&&!f.top.blocked&&!f.top.mismatch&&!discarded.has(legId(f,f.top))&&(!averageOnly||f.top.source==='Football-Data')&&select(f.model,historyOf(f),'Tutti').top?.name===f.top.name)
     const f=rows[idx]
     if(f&&count===1)html+='<section class="panel"><div class="tag">Singola · '+fmt(day)+' · '+f.time+'</div><h3>'+name(f)+'</h3><button data-open="'+idx+'" class="row wide"><span>'+esc(f.top.name)+' · '+pct(f.top.p)+'</span><b>'+legPrice(f.top.price)+' ↗</b></button><p>'+esc(f.top.source)+' · '+localClock(f.top.series.at(-1).time)+'</p></section>'
   }
   const next=all.find(f=>f.date>day&&f.time&&($('league').value==='Tutti'||f.league===$('league').value)&&openGame(f))
   if(count>=2||averageOnly||$('league').value!=='Tutti'||$('market').value!=='Tutti'||!html.includes('data-next='))html+='<section class="panel"><h2>Quota '+selectedTarget+' non disponibile</h2><p>'+(averageOnly?'Servono almeno due partite con medie Football-Data aggiornate. ':'')+''+(count<2?'Restano meno di due gare idonee.':ceiling<selectedTarget*.95?'Anche combinando le quote più alte ammesse si arriva solo a '+num(ceiling)+'.':'Nessuna combinazione entro il 5% con questi filtri e i limiti di ripetizione.')+'</p><div class="row">'+(averageOnly?'<button data-tab="2">Vedi quote</button>':'<button data-clear="1">Tutti i mercati e campionati</button>')+(next?'<button data-day="'+next.date+'">'+fmt(next.date)+' →</button>':'')+'</div></section>'
 }else{
   const saved=data?.bulletin?.[day],original=saved?.slips[selectedTarget]
   const confirmed=original?.length===slip.legs.length&&slip.legs.every(l=>{
     const f=rows[l.i],m=f.picks[l.j]
     return original.some(x=>x.id===key(f)&&x.time===f.time&&x.market===m.name&&x.q===l.q&&x.seen===m.series.at(-1).time)
   })
   html+='<p>'+(confirmed?'Bollettino del '+localClock(saved.at)+' · quote e orari ricontrollati':'Combinazione ricalcolata sui dati disponibili')+'</p>'
   if(day===today())html+='<button class="wide follow" data-pin="1">'+(tracked?.local?'Sostituisci la schedina salvata':'Segui questa combinazione sul dispositivo')+'</button>'
   const averages=slip.legs.filter(l=>l.avg).length
   const source=averages===slip.legs.length?'Prodotto medie':averages?'Fonti miste':'Confronto indicativo'
   const product=slip.legs.reduce((p,l)=>p*l.p,1)
   const gap=slip.total-selectedTarget
   const divergence=slip.legs.some(l=>Math.abs(l.p-1/l.q)>.1)
   const alert=divergence?'<p class="warn">Stime discordanti. Per almeno un esito la probabilità del modello dista oltre 10 punti da quella implicita nella quota.</p>':'';
   if(selectedTarget===40){
     html+=fortyHeader(slip,forty,product)+slip.legs.map(fortyRow).join('')
   }else{
   html+='<section class="ticket"><div class="stub row"><div><div class="tag">Obiettivo '+selectedTarget+'</div><h2>'+slip.legs.length+' eventi</h2><small>Scarto '+(Math.round(gap*100)>0?'+':'')+num(Math.round(gap*100)/100)+'</small></div><div class="amount"><small>'+source+'</small><strong>'+num(slip.total)+'</strong></div></div>'
   html+=slip.legs.map(l=>{
     const f=rows[l.i],m=f.picks[l.j]
     const qtime=new Date(m.series.at(-1).time).toLocaleTimeString('it-IT',{...rome,hour:'2-digit',minute:'2-digit'})
     return '<div class="leg"><button class="legmain" data-leg="'+l.i+'" data-index="'+l.j+'"><span><small>'+esc(f.league)+' · '+esc(f.time)+'</small><strong>'+name(f)+'</strong><b>'+esc(m.name)+' · '+pct(m.p)+'</b><small class="reason">'+rationale(f,m)+voteText(m.vote)+'</small></span><span class="amount"><strong>'+legPrice(l.q)+'</strong><small>'+((l.avg?'Media':esc(m.source))+'<br>'+qtime)+'</small></span></button><button class="omit" data-omit="'+l.i+'" data-index="'+l.j+'" aria-label="Escludi '+esc(m.name)+' per '+name(f)+'">×</button></div>'
   }).join('')
   }
   html+='<div class="summary"><div class="row"><b>Probabilità del modello</b><b class="warn">'+num(product*100)+'%</b></div><div class="row"><small>Probabilità implicita nel totale</small><small>'+num(100/slip.total)+'%</small></div>'+alert+'<p>Il modello assume eventi indipendenti. Il prodotto dei prezzi può differire dalla multipla offerta da un singolo operatore. Basta un esito errato per perdere la multipla.</p><small>'+slip.legs.map(l=>legPrice(l.q)).join(' × ')+' = '+num(slip.total)+'</small></div></section>'
   if(selectedTarget!==40)html+='<p>Tocca una partita per analisi e quote. Con × escludi quell’esito da tutte le proposte del giorno.</p>'
 }
 if(discarded.size)html+='<button data-restore="1" class="wide">Ripristina esiti esclusi ('+discarded.size+')</button>'
 html+='<details class="panel"><summary>Controlli sugli Under</summary>'+rows.filter(f=>f.model).map(f=>'<h3>'+name(f)+'</h3>'+f.picks.filter(m=>m.name.startsWith('Under')).map(m=>'<p>'+m.name+' · '+esc(m.reasons.join('. ')||'Nessun veto specifico. Si applicano i criteri generali.')+'</p>').join('')).join('')+'</details><details class="panel"><summary>Criteri di selezione</summary><p>Solo gare future con almeno 8 partite per squadra e 4 in casa o fuori. Richiedo una probabilità del modello di almeno il 50%, frequenza combinata del 45% e almeno il 25% per ciascuna squadra nella sede pertinente.</p><p>Quote da 1,15 a 2,15 consultate nelle ultime 12 ore. La stima può essere al massimo 3,5 punti sotto la probabilità implicita lorda. Negli ultimi 30 minuti servono entrambe le distinte. Tra le fasce 2–20 le prime due disponibili non condividono gare. In queste quattro fasce ogni gara compare al massimo due volte. Escludo pareri contrari prevalenti sul mercato scelto, scarti dal mercato oltre 10 punti, scarti oltre 12 punti fra modello e probabilità implicita e cali di quest’ultima oltre 2,5 punti. Considero andamento delle quote, probabili formazioni, indisponibili e cambi difensivi se disponibili. L’Under 2,5 resta in osservazione. Per le fasce 2–20 cerco da 2 a 6 eventi diversi entro il 5% del totale. Sono criteri sperimentali.</p><p>Quota 40 · almeno 10 partite distinte dello stesso giorno, tra 38 e 42. Richiedo un campione di almeno due operatori o un confronto con copertura multipla dichiarata sul mercato, dati aggiornati nelle ultime 24 ore su dieci gare, xG, xGA e parziali. La ricerca è separata e può condividere partite con le altre fasce. Le ripetizioni dello stesso mercato e i dati incompleti riducono il punteggio. Il numero di operatori del mercato può variare per singola linea. La qualità dei dati descrive la copertura di statistiche, assenze e formazioni.</p><p>Solo medie usa Football-Data. Tutte le fonti include anche Betscanner e le medie editoriali di 1x2.expert quando mancano le medie. Le proiezioni storiche restano fuori dalle schedine.</p></details>'
 return '<div class="ticketWrap">'+html+'</div>'
}
function ticketClick(d){
 if(d.next){
   day=d.next;selectedTarget=+d.goal;syncTab();averageOnly=false;discarded.clear()
   $('league').selectedIndex=$('market').selectedIndex=0;render();scrollTo(0,0)
 }
 if(d.target){selectedTarget=Number(d.target);syncTab();render()}
 if(d.reset40){discarded.clear();averageOnly=false;$('league').selectedIndex=$('market').selectedIndex=0;render()}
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

const legPrice=q=>q.toLocaleString("it-IT",{minimumFractionDigits:2,maximumFractionDigits:3})
const targets=[2,3,10,20]
let selectedTarget=2,manualOnly=false
const discarded=new Set()
const legId=(f,m)=>key(f)+'|'+m.name

// Keep a frontier for each leg count and log-odds bucket. Each match
// expands the previous frontier only, so no slip repeats a match.
function buildSlips(games,filter,onlyManual,skip){
 const groups=[],seen=new Set()
 games.forEach((f,i)=>{
   if(!f.model||!f.time||!openGame(f)||seen.has(key(f)))return
   seen.add(key(f))
   const legs=[]
   for(const [j,m] of f.picks.entries()){
     if((filter!=='Tutti'&&filter!==m.name)||skip.has(legId(f,m)))continue
     if(m.warning||m.p<.28||(m.price&&!m.fresh)||(!m.fresh&&onlyManual))continue
     const q=m.fresh?m.price:m.projection
     if(!(q>=1.12&&q<=4)||m.p*q<.69)continue
     // Cap the benefit of a large disagreement with the projected price.
     const support=Math.min(m.p,1.04/q)
     const score=Math.log(support)+.055*Number(!!m.fresh)-.035*Math.max(0,12-Math.min(f.model.a.n,f.model.b.n))
     legs.push({i,j,q,score,manual:!!m.fresh,p:m.p})
   }
   if(legs.length)groups.push(legs)
 })
 const start={legs:[],total:1,score:0}
 let states=new Map([[0,start]])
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
         const rank=score-6*Math.abs(Math.log(total/target))
         if(!best[target]||rank>best[target].rank)best[target]={...slip,rank}
       }
     }
   }
   states=next
 }
 return {best,count:groups.length}
}

function rationale(f,m){
 const {a,b,rates}=f.model
 const total=num(rates[0]+rates[1])
 if(m.name===combo)return 'Frequenza per tempo · '+a.combo+'/'+a.halves+' e '+b.combo+'/'+b.halves
 if(['Goal','No Goal'].includes(m.name))return 'Gol previsti · '+rates.map(num).join(' – ')
 if(['1','X','2','1X','12','X2'].includes(m.name))return 'Forma ultime 5 · '+a.form+' / '+b.form
 return 'Totale gol previsto · '+total
}
function ticketView(){
 const {best,count}=buildSlips(rows,$('market').value,manualOnly,discarded)
 const slip=best[selectedTarget]
 let html='<div class="row"><div class="tag">Schedine consigliate</div><small>'+fmt(day)+' · '+count+' gare utili</small></div>'
 html+='<div class="targets">'+targets.map(t=>'<button data-target="'+t+'" aria-pressed="'+(t===selectedTarget)+'"><small>Quota</small><strong>'+t+'</strong><span>'+(best[t]?num(best[t].total):'—')+'</span></button>').join('')+'</div>'
 html+='<div class="switches"><button data-mode="auto" aria-pressed="'+!manualOnly+'">Sisal + stime</button><button data-mode="manual" aria-pressed="'+manualOnly+'">Solo Sisal inserite</button></div>'
 if(!slip){
   const next=all.find(f=>f.date>day&&f.time&&($('league').value==='Tutti'||f.league===$('league').value)&&openGame(f))
   html+='<section class="panel"><h2>Quota '+selectedTarget+' non disponibile</h2><p>'+(manualOnly?'Servono quote inserite nelle ultime 6 ore per almeno due gare distinte. ':'')+'Nessuna combinazione trovata entro il 5% dell’obiettivo con questi dati e filtri.</p><div class="row">'+(manualOnly?'<button data-tab="2">Inserisci quote</button>':'<button data-clear="1">Tutti i mercati e campionati</button>')+(next?'<button data-day="'+next.date+'">'+fmt(next.date)+' →</button>':'')+'</div></section>'
 }else{
   const manual=slip.legs.filter(l=>l.manual).length
   const source=manual===slip.legs.length?'Sisal inserite':manual?'Totale misto':'Totale stimato'
   const product=slip.legs.reduce((p,l)=>p*l.p,1)
   const gap=slip.total-selectedTarget
   const divergence=slip.legs.some(l=>Math.abs(l.p-1/l.q)>.1)
   const alert=divergence?'<p class="warn">Stime discordanti. Per almeno un esito la probabilità del modello dista oltre 10 punti da quella implicita nella quota.</p>':'';
   html+='<section class="ticket"><div class="stub row"><div><div class="tag">Obiettivo '+selectedTarget+'</div><h2>'+slip.legs.length+' eventi</h2><small>Scarto '+(Math.round(gap*100)>0?'+':'')+num(Math.round(gap*100)/100)+'</small></div><div class="amount"><small>'+source+'</small><strong>'+num(slip.total)+'</strong></div></div>'
   html+=slip.legs.map(l=>{
     const f=rows[l.i],m=f.picks[l.j]
     const qtime=l.manual?new Date(m.series.at(-1).time).toLocaleTimeString('it-IT',{...rome,hour:'2-digit',minute:'2-digit'}):''
     return '<div class="leg"><button class="legmain" data-leg="'+l.i+'" data-index="'+l.j+'"><span><small>'+esc(f.league)+' · '+esc(f.time)+'</small><strong>'+name(f)+'</strong><b>'+m.name+' · '+pct(m.p)+'</b><small class="reason">'+rationale(f,m)+'</small></span><span class="amount"><strong>'+legPrice(l.q)+'</strong><small>'+(l.manual?'Sisal · '+qtime:'Stima')+'</small></span></button><button class="omit" data-omit="'+l.i+'" data-index="'+l.j+'" aria-label="Escludi '+esc(m.name)+' per '+name(f)+'">×</button></div>'
   }).join('')
   html+='<div class="summary"><div class="row"><b>Probabilità del modello</b><b class="warn">'+num(product*100)+'%</b></div><div class="row"><small>Probabilità implicita nel totale</small><small>'+num(100/slip.total)+'%</small></div>'+alert+'<p>Il modello assume eventi indipendenti. La quota include il margine. Basta un esito errato per perdere la multipla.</p><small>'+slip.legs.map(l=>legPrice(l.q)).join(' × ')+' = '+num(slip.total)+'</small></div></section>'
   html+='<p>Tocca una partita per analisi e quote. Con × escludi quell’esito da tutte le proposte del giorno.</p>'
 }
 if(discarded.size)html+='<button data-restore="1" class="wide">Ripristina esiti esclusi ('+discarded.size+')</button>'
 html+='<details class="panel"><summary>Come scelgo le schedine</summary><p>Da 2 a 6 partite diverse, con orario noto, ancora da iniziare. Cerco un totale entro ±5% e privilegio la vicinanza all’obiettivo, le probabilità del modello, la quantità di dati e le quote inserite di recente. I filtri in alto valgono anche qui.</p><p>Escludo esiti sotto il 28%, quote fuori da 1,12–4,00, probabilità molto inferiori a quelle implicite e movimenti sfavorevoli oltre 2,5 punti. Una quota inserita scaduta va aggiornata o rimossa.</p><p>Le proiezioni usano lo storico di mercato e le statistiche. Le quote Sisal sono quelle che hai registrato nelle ultime 6 ore. I prezzi offerti possono cambiare. Il totale non comprende bonus.</p></details>'
 return '<div class="ticketWrap">'+html+'</div>'
}
function ticketClick(d){
 if(d.target){selectedTarget=Number(d.target);render()}
 if(d.mode){manualOnly=d.mode==='manual';render()}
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

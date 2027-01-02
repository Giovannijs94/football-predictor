// One league season only. A rescheduling replaces the old fixture.
const key=f=>[f.date,f.league,f.home,f.away].join('|')
function normalize(f){
 let time=f.kickoff_time?.slice(0,5)
 if(time&&['Premier League','Primeira Liga'].includes(f.league))time=String((+time.slice(0,2)+1)%24).padStart(2,'0')+time.slice(2)
 return {date:f.date.slice(0,10),time,league:f.league,home:aliases[f.home]||f.home,away:aliases[f.away]||f.away,
  closed:['POSTPONED','CANCELLED','CANCELED','LIVE','IN_PLAY','SUSPENDED'].includes(f.status),
  state:({POSTPONED:'Rinviata',CANCELLED:'Annullata',CANCELED:'Annullata',IN_PLAY:'In corso',LIVE:'In corso',SUSPENDED:'Sospesa'})[f.status],
  goals:!['POSTPONED','CANCELLED','CANCELED','LIVE','IN_PLAY','SUSPENDED','HALFTIME','IN_PROGRESS','PAUSED'].includes(f.status)&&f.goals_home!=null&&f.goals_away!=null?[f.goals_home,f.goals_away]:null}
}
function schedule(base,italy,data,manual){
 const games=new Map()
 function put(f){
   const id=[f.league,f.home,f.away].join('|'),old=games.get(id)
   const done=f.goals?.length===2&&f.goals.every(n=>Number.isInteger(n)&&n>=0)
   if(!done&&old?.done)return
   if(!done&&old?.date===f.date&&old.time&&!f.time&&!f.closed)return
   const time=f.time||(old?.date===f.date?old.time:null)
   if(old?.done&&done&&old.date===f.date&&old.goals.join()===f.goals.join())f={...old,...f}
   if(old?.closed&&!done&&old.date===f.date&&!f.verified&&!f.closed)return
   games.set(id,{...f,time,done:!!done,score:done?f.goals.join(' – '):''})
 }
 for(const f of [...(italy?.fixtures||[]),...base.fixtures])put(normalize(f))
 for(const f of [...(manual.fixtures||[]),...(data?.extra||[]),...Object.values(data?.events||{})])put(f)
 for(const [league,l] of Object.entries(data?.leagues||{})){
   for(const [team,t] of Object.entries(l.details||{})){
     for(const [date,opp,home,gf,ga] of t.results||[]){
       if(home)put({date,league,home:team,away:opp,goals:[gf,ga]})
     }
   }
 }
 return [...games.values()].sort((a,b)=>(a.date+(a.time||'99')).localeCompare(b.date+(b.time||'99')))
}
function combineTips(data,manual){
 const merged={}
 for(const src of [manual.tips,data?.experts]){
   for(const [id,picks] of Object.entries(src||{})){
     const list=merged[id]??=[]
     for(const t of picks){
       const domain={'The Stats Zone':'www.thestatszone.com','Sporting Life':'www.sportinglife.com','Racing Post':'www.racingpost.com'}[t.source]
       if(!domain||!t.url?.startsWith('https://'+domain+'/')||!t.author||!Number.isFinite(Date.parse(t.published))||Date.parse(t.published)>Date.now()||t.published.slice(0,10)>id.slice(0,10))continue
       if(!list.some(x=>x.author===t.author&&x.source===t.source))list.push(t)
     }
   }
 }
 return merged
}
function auditLeg(l,event){
 const [a,b]=event.goals,lines=[],tags=[]
 const add=(tag,line)=>{tags.push(tag);lines.push(line)}
 if(l.market==='1–4 1T + 1–4 2T'||l.market.startsWith('PT/FT')||/^Multigol [12]T/.test(l.market))
   add('Parziale errato','Intervallo '+event.ht.join('–')+', finale '+event.goals.join('–')+'.')
 else if(l.market.includes(' + ')){
   const wrong=l.market.split(' + ').filter(k=>outcome(k,event.goals)===false)
   add('Combo incompleta','Condizioni mancate · '+wrong.join(', ')+'.')
 }else if(l.feature?.player)add('Giocatore','Il tabellino individuale non conferma la giocata.')
 else if(l.market==='Goal')add('Una squadra a secco','Almeno una delle due squadre non ha segnato.')
 else if(l.market==='12'&&a===b)add('Pareggio escluso','Il pareggio ha fatto saltare il segno 12.')
 else if(l.market.startsWith('Over'))add('Gol sotto soglia','Totale di '+(a+b)+' gol, inferiore alla soglia scelta.')
 else if(l.market.startsWith('Under'))add('Gol sopra soglia','Totale di '+(a+b)+' gol, superiore alla soglia scelta.')
 else if(l.market.startsWith('Multigol'))add('Fuori intervallo','Esito fuori fascia con risultato finale '+a+'–'+b+'.')
 else add('Segno errato','Risultato finale incompatibile con '+l.market+'.')
 if(l.rate)lines.push('Gol previsti '+l.rate.map(x=>x.toFixed(2)).join(' / ')+'.')
 if(event.xg){
   lines.push('xG finali '+event.xg.join(' / ')+'.')
   if(Math.abs(a+b-event.xg[0]-event.xg[1])>=2)add('Scarto gol e xG','Scarto di almeno due gol rispetto alle occasioni stimate. Possibile variabilità realizzativa.')
 }
 if(event.red?.some(n=>n>0))add('Espulsioni','Cartellini rossi '+event.red.join(' / ')+'. Non è dimostrato un effetto causale.')
 if(l.form!=null&&l.local!=null&&Math.abs(l.form-l.local)>.25)add('Forma e sede discordanti','Ultime cinque e frequenza in casa o trasferta differivano di oltre 25 punti.')
 if(l.shift<-.01)add('Mercato contrario','Probabilità implicita in calo oltre un punto.')
 if(l.vote?.no)add('Esperti discordanti','Almeno un parere contrario sul mercato.')
 if(l.p!=null&&l.p>=.75)add('Stima ≥ 75%','Esito dato ad alta probabilità. Verificare la calibrazione su più gare.')
 if(l.xi===false)add('Distinte incomplete','Al momento della selezione mancavano le distinte complete.')
 if(l.turnover?.some(n=>n>=5))add('Turnover','Almeno cinque titolari diversi dalla gara precedente.')
 if(l.absent?.some(n=>n>=5))add('Assenze','Almeno cinque indisponibili segnalati in una squadra.')
 if(l.notes?.length)lines.push('Segnali prepartita · '+l.notes.join(' · '))
 lines.push('Il singolo errore non prova un difetto del modello. Tattica, motivazioni e condizioni fisiche non documentate restano indeterminate.')
 return {tags,lines}
}
function ledger(games,archive,tips,variants=[]){
 const byId=new Map(games.map(f=>[key(f),f]))
 const items=[]
 function entry(category,label,legs,r){
   if(!legs?.length)return
   let q=1,won=true,priced=true,waiting=false,live=false,refunded=0
   const details=legs.map(l=>{
     const f=byId.get(l.id),g=f?.done?f.goals:null
     const ok=g?outcome(l.market,g,f.ht,f.players,l.feature?.player):f?.state==='Annullata'?'refund':null
     if(ok==null)waiting=true
     if(['In corso','Intervallo'].includes(f?.state)&&!f.done)live=true
     if(ok===false)won=false
     if(ok==='refund')refunded++
     else if(l.q>1)q*=l.q
     else priced=false
     return {...l,g,ok,stream:f?.stream,ht:f?.ht,state:g&&ok==null?'Da verificare':f?.state,audit:ok===false?auditLeg(l,f):null}
   })
   const status=!won?'Persa':waiting?(live?'In corso':'In attesa'):refunded===legs.length?(details.every(l=>l.state==='Annullata')?'Annullata':'Rimborsata'):'Vinta'
   const original=legs.every(l=>l.q>1)?legs.reduce((s,l)=>s*l.q,1):null
   const projected=legs.some(l=>l.projected)?legs.reduce((s,l)=>s*(l.projected||l.q),1):null
   const first=legs[0]
   items.push({category,label,legs:details,at:first.at||r.at,replay:r.replay,variant:r.variant,
     date:first.id.slice(0,10),version:first.version||r.version||'v1',status,q:original,projected,
     profit:priced&&refunded!==legs.length&&(!won||!waiting)?(won?q-1:-1):null})
 }
 for(const r of [...Object.values(archive),...variants]){
   for(const l of r.singles||[])entry('Singole',l.market,[l],r)
   for(const [target,legs] of Object.entries(r.slips||{}))entry('Schedine','Quota '+target,legs,r)
 }
 for(const [id,list] of Object.entries(tips))for(const t of list){
   if(t.market)entry('Esperti',t.author,[{id,...t}],{at:t.published,version:'Esperti'})
 }
 return items.sort((a,b)=>b.date.localeCompare(a.date)||b.at.localeCompare(a.at))
}
function aggregateArchive(data,manual,study,variants){
 const archive={...data?.archive,...manual.archive}
 const published=study?.matches?.filter(t=>t.date==='2026-12-12'&&!t.pick.startsWith('Nessun')&&/1X|Over 1,5|Under 3,5/.test(t.pick))||[]
 if(published.length)archive['2026-12-12']={version:'Manuale',at:study.updated_at,singles:published.map(t=>({
   id:key({...t,league:t.competition}),market:t.pick.match(/1X|Over 1,5|Under 3,5/)[0],text:t.pick
 }))}
 const seen=new Set(),extra=[]
 const signature=(tag,legs)=>tag+JSON.stringify(legs.map(l=>[l.id,l.market,l.q??l.projected??null]).sort())
 function unique(tag,legs){
   const sig=signature(tag,legs)
   if(seen.has(sig))return false
   seen.add(sig);return true
 }
 for(const r of [...Object.values(archive),...(variants||[]),...(data?.revisions||[])]){
   const singles=(r.singles||[]).filter(l=>unique('S',[l]))
   const slips=Object.fromEntries(Object.entries(r.slips||{}).filter(([t,legs])=>unique(t,legs)))
   if(!Object.values(archive).includes(r)&&(singles.length||Object.keys(slips).length))
     extra.push({...r,singles,slips,variant:true})
 }
 return {archive,extra}
}
function summaryOf(items){
 const played=items.filter(x=>['Vinta','Persa'].includes(x.status))
 const n=played.length,w=played.filter(x=>x.status==='Vinta').length
 const priced=played.filter(x=>x.profit!=null)
 return {n,w,priced:priced.length,roi:priced.length?100*priced.reduce((s,x)=>s+x.profit,0)/priced.length:null}
}
function prepareData(d,manual,games){
 if(!d)return
 d.tips=combineTips(d,manual)
 d.prices??={}
 for(const [id,batch] of Object.entries(manual.observed||{})){
   const time=Date.parse(batch.at)
   if(!Number.isFinite(time)||time>Date.now()||Date.now()-time>=43200000)continue
   const book=d.prices[id]??={}
   for(const [market,price] of Object.entries(batch.values)){
     if(!(price>1)||time<=(book[market]?.at(-1)?.time||0))continue
     book[market]=[...(book[market]||[]),{price,time,source:'1x2.expert',link:batch.link}]
   }
 }
 d.latest={}
 for(const f of games)if(f.done)for(const t of [f.home,f.away])d.latest[f.league+'|'+t]=f.date
}

// Learn only from the first, prospectively archived Quota 40 selections. Monthly windows
// are fixed before ranking. Never train on a rescore, a preview, a void or an unresolved game.
function learnForty(history,asOf){
 const month=asOf.slice(0,7)+'-01'
 const boundary=n=>new Date(Date.parse(month)-n*86400000).toISOString().slice(0,10)
 const valid=boundary(49),test=boundary(21),seen=new Set(),a=[],b=[],c=[]
 for(const r of history){
   if(r.replay||r.variant||r.category!=='Schedine'||r.label!=='Quota 40'||r.date>=month)continue
   for(const l of r.legs){
     const key=l.id+'|'+l.market
     if(typeof l.ok!=='boolean'||!Number.isFinite(l.p)||seen.has(key))continue
     seen.add(key)
     const set=r.date<valid?a:r.date<test?b:c
     set.push({k:l.market,error:Number(l.ok)-l.p})
   }
 }
 const bins=new Map(),trial={}
 for(const {k,error} of a){
   if(!bins.has(k))bins.set(k,{sum:0,n:0})
   const bin=bins.get(k);bin.sum+=error;bin.n++
 }
 for(const [k,v] of bins)if(v.n>=30)trial[k]=Math.max(-.04,Math.min(.04,v.sum/(v.n+60)))
 const loss=(rows,delta={})=>rows.length?rows.reduce((s,v)=>s+(v.error-(delta[v.k]||0))**2,0)/rows.length:null
 const promoted=a.length>=120&&b.length>=50&&loss(b,trial)<loss(b)-.001
 return {month,training:a.length,validation:b.length,test:c.length,promoted,adjustment:promoted?trial:{},
   validationBase:loss(b),validationNew:loss(b,trial),baseline:loss(c),candidate:loss(c,trial)}
}

function sourceHistory(history,asOf){
 const author={}
 for(const r of history){
   if(r.category!=='Esperti'||r.date>=asOf||!['Vinta','Persa'].includes(r.status))continue
   const k=r.legs[0].source+'|'+r.label
   const x=author[k]??={n:0,w:0}
   x.n++;x.w+=Number(r.status==='Vinta')
 }
 return author
}

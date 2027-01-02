// ESPN IDs, competition, home/away and the Rome date are pinned by the scheduled importer.
// Only a verified full-time score may enter the performance ledger.
const liveBase='https://site.api.espn.com/apis/site/v2/sports/soccer/'
const liveCodes={'Premier League':'eng.1','Serie A':'ita.1','Serie B':'ita.2','La Liga':'esp.1',Bundesliga:'ger.1','Ligue 1':'fra.1',Eredivisie:'ned.1','Primeira Liga':'por.1'}
const liveMap=new Map(),pollState=new Map()
let baseGames=[],archiveSource,onlyLive=false,liveBusy=false
const running=f=>!f.done&&['In corso','Intervallo'].includes(f.state)
const liveStale=f=>running(f)&&(!Number.isFinite(f.stream?.at)||Date.now()-f.stream.at>150000)
const stopped={STATUS_POSTPONED:'Rinviata',STATUS_CANCELED:'Annullata',STATUS_CANCELLED:'Annullata',STATUS_DELAYED:'In ritardo',STATUS_SUSPENDED:'Sospesa',STATUS_INTERRUPTED:'Interrotta',STATUS_ABANDONED:'Sospesa'}
const italianDate=s=>new Date(s).toLocaleDateString('sv-SE',{timeZone:'Europe/Rome'})
function parseLive(f,ev,at){
 const ref=f.stream,c=ev?.competitions?.[0],status=ev?.status,type=status?.type
 if(!ref||!type||!c||ref.code!==liveCodes[f.league]||ref.id!==String(ev.id)||ref.id!==String(c.id)||
    italianDate(ev.date)!==f.date||!Number.isFinite(at))return
 const sides=['home','away'].map(side=>c.competitors?.find(r=>r.homeAway===side))
 if(sides.some((r,i)=>!r?.team?.id||String(r.team.id)!==ref.teams?.[i])||ref.teams[0]===ref.teams[1])return
 const time=new Date(ev.date).toLocaleTimeString('it-IT',{timeZone:'Europe/Rome',hour:'2-digit',minute:'2-digit'})
 let phase=stopped[type.name]
 if(!phase){
   if(type.completed===true&&type.state==='post'&&['STATUS_FULL_TIME','STATUS_FINAL'].includes(type.name))phase='Finale'
   else if(['STATUS_HALFTIME','STATUS_HALF_TIME'].includes(type.name))phase='Intervallo'
   else if(type.state==='in')phase='In corso'
   else if(type.name==='STATUS_SCHEDULED'&&time===f.time&&c.timeValid!==false)phase='In programma'
   else phase='Da verificare'
 }
 const stream={id:ref.id,code:ref.code,teams:ref.teams,at,phase}
 const changed={stream,closed:phase!=='In programma',state:phase==='In programma'?undefined:phase}
 if(!['Intervallo','In corso','Finale'].includes(phase))return changed
 if(sides.some(t=>!/^\d{1,2}$/.test(t.score)))return
 stream.score=sides.map(t=>Number(t.score))
 stream.clock=String(status.displayClock||'')
 stream.items=[]
 for(const e of c.details||[]){
   const kind=e.redCard?'red':e.yellowCard?'yellow':e.ownGoal?'own':e.scoringPlay?'goal':''
   if(!kind||e.shootout)continue
   stream.items.push([kind,e.clock?.displayValue||'',ref.teams.indexOf(String(e.team?.id)),e.athletesInvolved?.[0]?.displayName||''])
 }
 if(phase==='Finale')Object.assign(changed,{goals:stream.score,done:true,score:stream.score.join(' – '),closed:false,state:undefined})
 return changed
}
function finalBox(stream,obj){
 const match=obj?.header?.competitions?.[0]
 if(!match?.status?.type?.completed||String(match.id)!==stream.id)return
 const sides=['home','away'].map(s=>match.competitors.find(r=>r.homeAway===s))
 if(sides.some((s,i)=>s?.team?.id!==stream.teams[i]||!/^\d+$/.test(s.score)||+s.score!==stream.score[i]))return
 const fields={}
 if(sides.every((s,i)=>s.linescores?.length===2&&s.linescores.every(v=>/^\d+$/.test(v.displayValue))&&
     s.linescores.reduce((a,v)=>a+Number(v.displayValue),0)===stream.score[i])){
   fields.ht=sides.map(s=>+s.linescores[0].displayValue)
 }
 const players={}
 for(const r of obj.rosters||[])if(stream.teams.includes(r.team?.id))for(const p of r.roster||[]){
   const stat=Object.fromEntries((p.stats||[]).map(s=>[s.name,s.value]))
   const pair=[stat.totalGoals,stat.goalAssists]
   if(p.athlete?.id&&stat.appearances===1&&validScore(pair))players[p.athlete.id]=pair
 }
 if(Object.keys(players).length)fields.players=players
 return fields
}
function applyLive(){
 all=baseGames.map(f=>{
   const update=liveMap.get(key(f))
   if(!update||update.stream.id!==f.stream?.id||f.done||!update.done&&f.stream.at>update.stream.at)return f
   return {...f,...update}
 })
 if(archiveSource)records=ledger(all,archiveSource.archive,tips,archiveSource.extra)
}
async function liveRequest(url){
 const r=await fetch(url,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(10000)})
 if(!r.ok)throw Object.assign(Error('ESPN '+r.status),{status:r.status})
 return r.json()
}
function liveWindow(f){
 if(!f.stream?.id||!/^\d+$/.test(f.stream.id)||liveCodes[f.league]!==f.stream.code||!f.time||f.done)return false
 if(['Rinviata','Annullata','Sospesa'].includes(f.state))return false
 const [hour,min]=timeNow().split(':').map(Number),[h,m]=f.time.split(':').map(Number)
 const age=(Date.parse(today())-Date.parse(f.date))/60000+(hour-h)*60+min-m
 return age>=-4&&age<240
}
async function pollLive(){
 if(liveBusy||document.hidden||!baseGames.length)return
 const days=[today(),shift(today(),-1)]
 if(view<6&&!days.includes(day))return
 const groups=new Map()
 for(const f of all){
   if(!days.includes(f.date)||!liveWindow(f))continue
   const id=f.stream.code+'|'+f.date
   if((pollState.get(id)?.next||0)>Date.now())continue
   if(!groups.has(id))groups.set(id,[])
   groups.get(id).push(f)
 }
 if(!groups.size)return
 liveBusy=true
 try{
   await Promise.all([...groups].map(async([id,fixtures])=>{
     const [code,date]=id.split('|')
     const state=pollState.get(id)||{fail:0}
     const url=liveBase+code
     try{
       const started=Date.now()
       const page=await liveRequest(url+'/scoreboard?dates='+date.replaceAll('-',''))
       if(!Array.isArray(page.events)||page.leagues?.[0]?.slug!==code)throw Error('Competizione non valida')
       let matched=0
       const at=Date.now()
       for(const f of fixtures){
         const ev=page.events.find(x=>String(x.id)===f.stream.id)
         const update=parseLive(f,ev,at)
         if(!update||running(f)&&!update.closed&&!update.done)continue
         matched++
         if(update.done){
           try{Object.assign(update,finalBox(update.stream,await liveRequest(url+'/summary?event='+update.stream.id)))}catch{/* missing stats stay unsettled */}
         }
         liveMap.set(key(f),update)
       }
       if(!matched)throw Error('Partita non confermata')
       state.partial=matched<fixtures.length;state.fail=0;state.at=at
       state.next=started+60000
     }catch(e){
       state.fail++;state.next=Date.now()+(e.status===429?900000:Math.min(600000,60000*2**state.fail))
     }
     pollState.set(id,state)
   }))
   applyLive()
   if($('sheet').open&&active&&all.some(f=>key(f)===key(active)&&!openGame(f)))$('sheet').close()
   refreshView()
 }finally{liveBusy=false}
}
function refreshView(){
 // Preserve expanded match reports, archive records and scroll position across background refreshes.
 const state=new Map([...document.querySelectorAll('#content details')].map(t=>[t.dataset.liveKey||t.querySelector('summary')?.textContent,t.open]))
 const position=scrollY
 render()
 for(const t of document.querySelectorAll('#content details')){
   const id=t.dataset.liveKey||t.querySelector('summary')?.textContent
   if(state.has(id))t.open=state.get(id)
 }
 scrollTo(0,position)
}
function liveLabel(f){
 const s=f.stream
 if(f.done)return 'Finale'
 if(running(f))return (f.state==='Intervallo'?'Intervallo':'LIVE '+(s?.clock||''))+(liveStale(f)?' · in ritardo':'')
 if(f.state)return f.state
 return openGame(f)?'In programma':f.time?'In attesa di conferma':'Ora da definire'
}
function incidentList(f){
 const items=f.stream?.items
 if(!items?.length)return running(f)?'<small>Cronaca non ancora disponibile</small>':''
 const types={goal:'Gol',own:'Autogol',red:'Espulsione',yellow:'Ammonizione'}
 return '<details class="actions" data-live-key="'+esc(key(f))+'"><summary>Marcatori e cartellini · '+items.length+'</summary>'+
 items.map(([kind,clock,side,who])=>'<div class="incident"><time>'+esc(clock||'—')+'</time><i class="icon-'+esc(kind)+'" aria-label="'+esc(types[kind])+'" title="'+esc(types[kind])+'">'+(['goal','own'].includes(kind)?'⚽':'')+'</i><span>'+esc(who||'Nome non disponibile')+'<small>'+esc(types[kind])+(side===0||side===1?' · '+esc(side?f.away:f.home):'')+'</small></span></div>').join('')+
 '<small>ESPN · '+localClock(f.stream.at)+' · la cronaca può essere parziale</small></details>'
}
function liveTeams(f){
 const score=f.done?f.goals:f.stream?.score
 return '<div class="scorebox"><div class="row"><span class="phase '+(running(f)?f.state==='Intervallo'?'pause':'onair':f.done?'ended':'')+'">'+esc(liveLabel(f))+'</span>'+
 (f.ht?'<small>1T '+f.ht.join('–')+'</small>':running(f)&&f.stream?.at?'<small>'+localClock(f.stream.at)+'</small>':'')+'</div>'+
 [f.home,f.away].map((t,i)=>'<div class="teams">'+shield(t)+esc(t)+'<strong>'+(validScore(score)?score[i]:'')+'</strong></div>').join('')+'</div>'+incidentList(f)
}
function liveBanner(matches){
 if(day!==today()||![0,4].includes(view))return ''
 const live=matches.filter(running),last=Math.max(...(live.length?live:matches).map(f=>f.stream?.at||0))
 const failed=matches.some(f=>!f.stream?.id&&!f.done&&!openGame(f))||matches.some(f=>{const s=pollState.get(f.stream?.code+'|'+f.date);return s?.fail||s?.partial||liveStale(f)})
 return '<div class="liveBanner"><div class="row"><b><i class="pulse"></i> Diretta · '+live.length+'</b>'+
 '<button data-live="1" aria-pressed="'+(view===0&&onlyLive)+'">'+(view===0&&onlyLive?'Tutte le gare':'Solo live')+'</button></div>'+
 '<small>ESPN · '+(last>0?'ultima lettura '+localClock(last)+' · ':'')+'controllo ogni 60 secondi circa a pagina attiva. Possibili ritardi.</small>'+
 (failed?'<p class="warn">Dati parziali o in ritardo. Riprovo automaticamente.</p>':'')+'</div>'
}
function legState(l){
 const pending=l.ok==null
 const active=pending&&['Intervallo','In corso'].includes(l.state)
 const label=l.ok===true?'Corretta':l.ok===false?'Errata':l.ok==='refund'?'Rimborso':active?
   liveLabel({state:l.state,stream:l.stream}):l.state||(l.time&&l.id.slice(0,10)===today()&&l.time<=timeNow()?'In verifica':'In programma')
 return '<b class="legState '+(active?'watching':l.ok===true?'good':l.ok===false?'bad':'neutral')+'">'+esc(label)+'</b>'
}
function trackedLeg(l){
 const [date,league,home,away]=l.id.split('|'),score=l.g||l.stream?.score
 return '<div class="trackedLeg"><div class="row"><small>'+esc(league)+' · '+esc(l.time||'—')+'</small>'+legState(l)+'</div>'+
   '<div class="row"><strong>'+esc(home+' – '+away)+'</strong><b>'+(validScore(score)?score.join('–'):'—')+'</b></div>'+
   '<div class="row"><span>'+esc(l.market)+'</span><span>@ '+legPrice(l.q)+'</span></div>'+
   incidentList({date,league,home,away,stream:l.stream,state:l.state,done:!!l.g})+
   (l.audit?'<small>'+esc(l.audit.lines[0])+'</small>':'')+'</div>'
}
let pinned={}
try{const saved=JSON.parse(localStorage.getItem('fpFollow'));if(saved&&typeof saved==='object')pinned=saved}catch{}
function trackedSlip(t){
 const stored=day===today()&&pinned[day+'|'+t]
 if(Array.isArray(stored)&&stored.length&&stored.every(l=>typeof l?.id==='string'&&l.id.slice(0,10)===day&&typeof l.market==='string'&&Number.isFinite(l.q))){
   const item=ledger(all,{local:{slips:{[t]:stored},at:stored[0].at}}, {})[0]
   if(item)return {...item,local:true}
 }
 return records.find(r=>r.category==='Schedine'&&r.date===day&&r.label==='Quota '+t&&!r.variant&&!r.replay)
}
function tracking(t){
 const r=trackedSlip(t)
 if(!r||day!==today())return ''
 const count=r.legs.filter(l=>typeof l.ok==='boolean').length
 const live=r.legs.filter(l=>['In corso','Intervallo'].includes(l.state)).length
 return '<details class="tracker" data-live-key="follow'+t+'" '+(live||count||r.local?'open':'')+'><summary><span class="tag">'+(r.local?'Salvata qui':'Prima pubblicazione')+' · '+stampText(r.at)+'</span>'+
 '<div class="row"><strong>Segui Quota '+t+' · '+num(r.q)+'</strong><b class="'+statusClass(r.status)+'">'+r.status+'</b></div>'+
 '<small>'+count+'/'+r.legs.length+' verificati · '+live+' in corso'+(t===40?' · Alto rischio':'')+'</small></summary>'+
 '<p>Quote originali. Gli esiti restano provvisori fino alla conferma finale.</p>'+r.legs.map(trackedLeg).join('')+
 (r.local?'<button data-unpin="1">Torna alla prima pubblicazione</button>':'<button data-archive="'+day+'" data-goal="'+t+'">Apri archivio →</button>')+'</details>'
}
function followSlip(remove){
 const id=day+'|'+selectedTarget
 if(remove)delete pinned[id]
 else{
   const slip=buildSlips(rows,$('market').value,averageOnly,discarded).best[selectedTarget]
   if(!slip)return
   const at=new Date().toISOString()
   pinned[id]=slip.legs.map(l=>{
     const f=rows[l.i],m=f.picks[l.j]
     return {id:key(f),time:f.time,market:m.name,q:m.price,feature:m.feature,at}
   })
 }
 for(const k of Object.keys(pinned))if(k.slice(0,10)<today())delete pinned[k]
 try{localStorage.setItem('fpFollow',JSON.stringify(pinned))}catch{alert('Schedina disponibile solo in questa sessione.')}
 render()
 document.querySelector('.tracker')?.scrollIntoView({block:'center'})
}

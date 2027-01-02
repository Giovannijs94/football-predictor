const fs=require('node:fs'),vm=require('node:vm')
const data=JSON.parse(fs.readFileSync(0,'utf8'))
const read=p=>JSON.parse(fs.readFileSync('data/'+p+'.json','utf8'))
const zone={timeZone:'Europe/Rome'}
const now=new Date(),day=now.toLocaleDateString('sv-SE',zone)
const clock=now.toLocaleTimeString('it-IT',{...zone,hour:'2-digit',minute:'2-digit'})
const openGame=f=>!f.closed&&!f.done&&!!f.time&&(f.date>day||f.date===day&&f.time>clock)
const code=['markets','model','history','tickets'].map(p=>fs.readFileSync('assets/'+p+'.js','utf8')).join('\n')
const result=vm.runInNewContext(code+`
const games=schedule(read('fixtures'),read('italy-fixtures'),data,manual)
prepareData(data,manual,games)
const archive=data.archive||{},revisions=data.revisions||[],bulletin={}
const at=now.toISOString(),version=release
const previous=ledger(games,{...archive,...manual.archive},data.tips)
const fortyLearning=learnForty(previous,day),tipQuality=sourceHistory(previous,day)
Object.assign(data,{fortyLearning,tipQuality})
for(let offset=0;offset<=3;offset++){
 const date=new Date(Date.parse(day)+offset*86400000).toISOString().slice(0,10)
 const rows=games.filter(f=>f.date===date&&openGame(f)).map(f=>{
   const model=estimate(f,data)
   return {...f,model,...(model?select(model,data.prices?.[key(f)]||{},'Tutti'):{})}
 })
 const {best,count,forty}=buildSlips(rows,'Tutti',false,new Set())
 function leg(f,m,study){
   const v=f.model,t=v.context.teams
   return {study,feature:m.feature,id:key(f),market:m.name,q:m.price,p:m.p,source:m.source,seen:m.series.at(-1).time,
    time:f.time,at,version,base:v.original[m.name],weights:v.weightIndex,form:m.form,local:m.local,
    shift:m.shift,notes:m.notes,rate:v.rates,vote:m.vote,xi:t.every(a=>a.confirmed),
    turnover:t.map(a=>a.changed),absent:t.map(a=>a.out.length)}
 }
 const singles=rows.filter(f=>f.top?.fresh&&!f.top.mismatch).map(f=>leg(f,f.top))
 const slips={}
 for(const [t,b] of Object.entries(best))slips[t]=b.legs.map(l=>leg(rows[l.i],rows[l.i].picks[l.j],l.study))
 const status=Object.fromEntries(targets.map(t=>[t,slips[t]?'ready':t===40?forty.reason:'unavailable']))
 bulletin[date]={at,version,count,games:rows.length,slips,singles,forty,status}
 if(offset||manual.archive?.[date])continue
 const primary=archive[date]??={at,version,singles:[],slips:{}}
 const change={at,version,singles:[],slips:{}}
 const ids=new Set(primary.singles.map(x=>x.id))
 const prior=[primary,...revisions.filter(r=>r.day===date)]
 const sig=legs=>JSON.stringify(legs.map(l=>[l.id,l.market,l.q]).sort())
 for(const l of singles){
   if(!ids.has(l.id))primary.singles.push(l)
   else if(!prior.some(r=>r.singles.some(x=>sig([x])===sig([l]))))change.singles.push(l)
 }
 for(const [target,legs] of Object.entries(slips)){
   if(!primary.slips[target])primary.slips[target]=legs
   else if(!prior.some(r=>r.slips[target]&&sig(r.slips[target])===sig(legs)))change.slips[target]=legs
 }
 if(change.singles.length||Object.keys(change.slips).length)revisions.push({...change,day:date})
}
const merged=aggregateArchive({archive,revisions},manual,read('manual-analysis'),read('replays'))
const history=ledger(games,merged.archive,data.tips,merged.extra).filter(x=>!x.variant&&!x.replay)
const errors={},misses=new Set()
for(const x of history.filter(x=>x.category!=='Esperti'))for(const l of x.legs){
 if(!l.audit||misses.has(l.id+l.market))continue
 misses.add(l.id+l.market)
 for(const tag of l.audit.tags)errors[tag]=(errors[tag]||0)+1
}
const targetsAudit={}
for(const t of targets){
 const selected=history.filter(r=>r.category==='Schedine'&&r.label==='Quota '+t)
 const legs=selected.flatMap(r=>r.legs).filter(l=>typeof l.ok==='boolean')
 const flags={}
 for(const l of legs)for(const tag of l.audit?.tags||[])flags[tag]=(flags[tag]||0)+1
 targetsAudit[t]={...summaryOf(selected),published:selected.length,settledLegs:legs.length,errors:flags}
}
const audit={at,targets:targetsAudit,errors,misses:misses.size,unresolved:history.filter(x=>x.date<day&&['In corso','In attesa'].includes(x.status)).length}
;({archive,revisions,bulletin,audit,fortyLearning,tipQuality})`,{data,manual:read('editorial'),day,read,openGame,now},{timeout:35000})
process.stdout.write(JSON.stringify(result))

// One league season only. A rescheduling replaces the old fixture.
const key=f=>[f.date,f.league,f.home,f.away].join('|')
function normalize(f){
 let time=f.kickoff_time?.slice(0,5)
 if(time&&['Premier League','Primeira Liga'].includes(f.league))time=String((+time.slice(0,2)+1)%24).padStart(2,'0')+time.slice(2)
 return {date:f.date.slice(0,10),time,league:f.league,home:aliases[f.home]||f.home,away:aliases[f.away]||f.away,
  goals:f.goals_home!=null&&f.goals_away!=null?[f.goals_home,f.goals_away]:null}
}
function schedule(base,italy,data,manual){
 const games=new Map()
 function put(f){
   const id=[f.league,f.home,f.away].join('|'),old=games.get(id)
   const done=f.goals?.length===2&&f.goals.every(n=>Number.isInteger(n)&&n>=0)
   if(!done&&old?.done)return
   if(!done&&old?.date===f.date&&old.time&&!f.time&&!f.closed)return
   const time=f.time||(old?.date===f.date?old.time:null)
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
       if(!/^https:\/\//.test(t.url)||!t.author||!t.published||t.published.slice(0,10)>id.slice(0,10))continue
       if(!list.some(x=>x.author===t.author&&x.source===t.source))list.push(t)
     }
   }
 }
 return merged
}
function outcome(m,[a,b]){
 const w=a>b?'1':a<b?'2':'X'
 if(/^(1|2|X|12|1X|X2)$/.test(m))return m.includes(w)
 if(m==='Goal'||m==='No Goal')return (a*b>0)===(m==='Goal')
 if(m==='Multigol 2–4')return a+b>=2&&a+b<=4
 if(m==='1 DNB'||m==='2 DNB')return w==='X'?'refund':w===m[0]
 if(m.includes(' + Under '))return m.split(' + ').every(k=>outcome(k,[a,b])===true)
 if(/^(Over|Under) [123],5$/.test(m))return (a+b>Number(m.split(' ')[1].replace(',','.')))===(m[0]==='O')
 return null
}
function ledger(games,archive,tips){
 const results=new Map(games.filter(f=>f.done).map(f=>[key(f),f.goals]))
 const items=[]
 function entry(category,label,legs,at,replay){
   let q=1,won=true,priced=true,waiting=false,refunded=0
   const details=legs.map(l=>{
     const g=results.get(l.id),ok=g?outcome(l.market,g):null
     if(ok==null)waiting=true
     if(ok===false)won=false
     if(ok==='refund')refunded++
     else if(l.q>1)q*=l.q
     else priced=false
     return {...l,g,ok}
   })
   const status=!won?'Persa':waiting?'In attesa':refunded===legs.length?'Rimborsata':'Vinta'
   items.push({category,label,legs:details,at,replay,status,q:priced&&refunded!==legs.length?q:null,
     profit:priced&&!waiting&&refunded!==legs.length?(won?q-1:-1):null})
 }
 for(const [day,r] of Object.entries(archive)){
   for(const l of r.singles||[])entry('Singole',l.market,[l],r.at,r.replay)
   for(const [target,legs] of Object.entries(r.slips||{}))entry('Schedine','Quota '+target,legs,r.at,r.replay)
 }
 for(const [id,list] of Object.entries(tips))for(const t of list){
   if(t.market)entry('Esperti',t.author,[{id,...t}],t.published)
 }
 return items.sort((a,b)=>b.legs[0].id.localeCompare(a.legs[0].id))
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
